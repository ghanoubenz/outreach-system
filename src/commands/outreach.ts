import chalk from 'chalk';
import { ExcelManager, Contact } from '../data/excelManager';
import { generateEmail } from '../email/generator';
import { sendEmail, verifyAuth } from '../email/sender';
import { checkReplies } from '../email/replyChecker';
import { attachmentSummary } from '../email/attachments';
import { buildQueue } from '../logic/scheduler';
import { buildSendUpdate, markExpiredContacts } from '../logic/sequencer';
import { RateLimiter, sleep } from '../utils/rateLimiter';
import { settings } from '../config/settings';
import { logger } from '../utils/logger';

const today = () => new Date().toISOString().split('T')[0];

function randomDelay(minMs: number, maxMs: number): number {
  return Math.floor(minMs + Math.random() * (maxMs - minMs));
}

// ─── Test send ─────────────────────────────────────────────────────────────────

async function runTestSend(targetEmail: string, excel: ExcelManager, isDryRun: boolean): Promise<void> {
  console.log(chalk.white(`Test send to: ${targetEmail}\n`));

  const mockContact: Contact = {
    id: 'test',
    email: targetEmail,
    firstName: 'Test',
    lastName: 'Contact',
    fullName: 'Test Contact',
    company: 'Test Company',
    title: 'Operations Manager',
    role: 'technical',
    industry: 'Oil & Gas',
    country: 'UAE',
    city: 'Dubai',
    timezone: 'Asia/Dubai',
    phone: '',
    linkedin: '',
    tier: 2,
    status: 'New',
    stepSent: 0,
    lastContactDate: '',
    nextActionDate: '',
    replyDate: '',
    notes: 'test send',
    source: 'test',
    dateAdded: today(),
  };

  const email = generateEmail(mockContact, 1, excel);

  console.log(chalk.yellow('─'.repeat(60)));
  console.log(chalk.blue(`Subject: ${email.subject}`));
  console.log(chalk.gray('\nBody:'));
  console.log(email.body);
  const attSummary = attachmentSummary(email.attachments);
  console.log(chalk.magenta(`\nAttachments: ${attSummary}`));

  if (isDryRun) {
    console.log(chalk.cyan('\n[DRY RUN] Not sent.'));
    return;
  }

  await sendEmail(email);
  console.log(chalk.green('\n✓ Test email sent! Check your inbox.'));
}

// ─── Main outreach runner ──────────────────────────────────────────────────────

export async function runOutreach(options: {
  dryRun?: boolean;
  testSend?: string;
  limit?: string;
}): Promise<void> {
  const isDryRun = options.dryRun || settings.dryRun;
  const limit = Math.min(parseInt(options.limit || '50'), settings.limits.maxDailySends);

  console.log(chalk.cyan(`\n=== Layer 3: Outreach Engine ${isDryRun ? chalk.yellow('[DRY RUN]') : ''} ===\n`));

  const excel = new ExcelManager();
  await excel.load();

  // Handle test send mode
  if (options.testSend) {
    if (!isDryRun) {
      await verifyAuth();
    }
    await runTestSend(options.testSend, excel, isDryRun);
    return;
  }

  // ── Step 1: Auth check ────────────────────────────────────────────────────
  if (!isDryRun) {
    console.log(chalk.gray('Verifying Microsoft Graph authentication...'));
    try {
      await verifyAuth();
      console.log(chalk.green('✓ Auth OK\n'));
    } catch (err: any) {
      console.log(chalk.red(`✗ Auth failed: ${err.message}`));
      console.log(chalk.yellow('Check your AZURE_CLIENT_ID, AZURE_TENANT_ID, AZURE_CLIENT_SECRET in .env'));
      return;
    }
  }

  // ── Step 2: Check replies ────────────────────────────────────────────────
  const contacts = excel.getContacts();
  const activeContacts = contacts.filter(c =>
    ['Contacted', 'Follow-up 1', 'Follow-up 2'].includes(c.status)
  );

  if (!isDryRun && activeContacts.length > 0) {
    console.log(chalk.gray(`Checking replies for ${activeContacts.length} active contacts...`));
    try {
      const replies = await checkReplies(activeContacts.map(c => c.email));
      let replyCount = 0;

      for (const reply of replies) {
        if (reply.isAutoReply) {
          excel.updateContact(reply.email, {
            notes: `Auto-reply: ${reply.snippet.substring(0, 100)}`,
          });
        } else {
          excel.updateContact(reply.email, {
            status: reply.newStatus,
            replyDate: today(),
            notes: reply.snippet.substring(0, 150),
          });
          console.log(chalk.green(`  Reply from ${reply.email} → ${reply.newStatus}`));
          replyCount++;
        }
      }

      if (replyCount > 0) {
        await excel.save();
        console.log(chalk.green(`✓ Updated ${replyCount} replies\n`));
      } else {
        console.log(chalk.gray('No new replies found.\n'));
      }
    } catch (err: any) {
      console.log(chalk.yellow(`Reply check failed (continuing): ${err.message}\n`));
    }
  }

  // ── Step 3: Mark expired sequences ──────────────────────────────────────
  const freshContacts = excel.getContacts();
  const expired = markExpiredContacts(freshContacts);
  for (const { email } of expired) {
    excel.updateContact(email, { status: 'Completed' });
  }
  if (expired.length > 0) {
    console.log(chalk.gray(`Marked ${expired.length} contacts as Completed (no response after sequence).\n`));
    await excel.save();
  }

  // ── Step 4: Build send queue ────────────────────────────────────────────
  const updatedContacts = excel.getContacts();
  const queue = buildQueue(updatedContacts, limit);

  if (queue.length === 0) {
    console.log(chalk.yellow('No contacts ready to contact right now.'));
    const allEligible = updatedContacts.filter(c =>
      ['New', 'Contacted', 'Follow-up 1'].includes(c.status)
    ).length;
    console.log(chalk.gray(`Eligible contacts: ${allEligible} — none currently in business hours.`));
    return;
  }

  const readyNow = queue.filter(e => e.isReady).length;
  const waiting = queue.filter(e => !e.isReady).length;

  if (isDryRun) {
    console.log(chalk.cyan(`=== DRY RUN — Nothing will be sent ===\n`));
  } else {
    console.log(`Queue: ${queue.length} contacts (${readyNow} ready now, ${waiting} waiting for timezone window)\n`);
  }

  // ── Step 5: Process queue ────────────────────────────────────────────────
  const rateLimiter = new RateLimiter(
    settings.limits.emailsPerHour,
    settings.limits.minDelayMinutes * 60_000,
    settings.limits.maxDelayMinutes * 60_000
  );

  let sent = 0;
  let failed = 0;
  let skippedNotReady = 0;

  for (const entry of queue) {
    const { contact, step, localHour, isReady } = entry;

    if (!isDryRun && !isReady) {
      // In real mode, skip contacts not yet in business hours
      skippedNotReady++;
      continue;
    }

    const email = generateEmail(contact, step, excel);
    const attSummary = attachmentSummary(email.attachments);

    if (isDryRun) {
      // Print dry run preview
      const utcTime = new Date().toTimeString().split(' ')[0];
      console.log(chalk.yellow('─'.repeat(65)));
      console.log(
        chalk.white(`${utcTime} UTC`) +
        chalk.gray(` | ${contact.fullName || contact.email} (${contact.company})`) +
        ` | ${contact.role} | Step ${step}` +
        chalk.gray(` | ${contact.country} (${localHour}:00 local)`)
      );
      const intelRecord = excel.getIntel(contact.company);
      const intelNote = (intelRecord?.recentNews && !intelRecord.recentNews.includes('No recent'))
        ? intelRecord.recentNews.substring(0, 80)
        : `[fallback] ${intelRecord?.keyChallenge || 'pipeline integrity challenges'}`;
      console.log(chalk.gray(`  Intel: "${intelNote}"`));
      console.log(chalk.blue(`  Subject: ${email.subject}`));
      console.log(chalk.gray('  Body preview:'));
      console.log('  ' + email.body.split('\n').slice(0, 5).join('\n  '));
      console.log(chalk.magenta(`  Attachment: ${attSummary}`));
      console.log('');
      sent++;
    } else {
      // Real send
      if (!rateLimiter.canProceed()) {
        console.log(chalk.yellow('Hourly rate limit reached. Stopping for now.'));
        break;
      }

      try {
        await rateLimiter.waitForDelay();
        await sendEmail(email);
        rateLimiter.recordCall();

        const update = buildSendUpdate(step);
        excel.updateContact(contact.email, update);
        excel.logSend({
          timestamp: new Date().toISOString(),
          email: contact.email,
          company: contact.company,
          role: contact.role,
          step,
          subject: email.subject,
          status: 'sent',
          error: '',
          messageId: '',
        });

        // Save after EVERY send (crash safety)
        await excel.save();

        console.log(chalk.green(`✓ Step ${step} → ${contact.email} (${contact.company}) | ${contact.role}`));
        sent++;

      } catch (err: any) {
        const errMsg = err.message || String(err);

        // Mark bounced if 4xx error
        if (errMsg.includes('400') || errMsg.includes('404')) {
          excel.updateContact(contact.email, { status: 'Invalid' });
          console.log(chalk.red(`✗ Bounced: ${contact.email}`));
        } else {
          console.log(chalk.red(`✗ Failed: ${contact.email} — ${errMsg.substring(0, 80)}`));
        }

        excel.logSend({
          timestamp: new Date().toISOString(),
          email: contact.email,
          company: contact.company,
          role: contact.role,
          step,
          subject: email.subject,
          status: 'failed',
          error: errMsg.substring(0, 200),
          messageId: '',
        });

        await excel.save();
        failed++;

        // If rate limited, wait and retry once
        if (errMsg === 'RATE_LIMITED') {
          console.log(chalk.yellow('Rate limited — waiting 60s...'));
          await sleep(60_000);
        }
      }
    }
  }

  // ── Summary ──────────────────────────────────────────────────────────────
  console.log('');
  if (isDryRun) {
    console.log(chalk.cyan(`[DRY RUN COMPLETE] Would send ${sent} emails. Nothing was sent or saved.`));
  } else {
    console.log(chalk.green(`Done. Sent: ${sent} | Failed: ${failed} | Skipped (tz): ${skippedNotReady}`));
    logger.info(`Outreach run: sent=${sent}, failed=${failed}`);
  }
  console.log('');
}

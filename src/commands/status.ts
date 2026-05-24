import chalk from 'chalk';
import * as fs from 'fs';
import * as path from 'path';
import { ExcelManager } from '../data/excelManager';
import { settings } from '../config/settings';

function lastRunTime(): string {
  const logPath = path.join(settings.paths.logs, 'combined.log');
  if (!fs.existsSync(logPath)) return 'Never';
  const stat = fs.statSync(logPath);
  return stat.mtime.toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export async function runStatus(options: { detailed?: boolean } = {}): Promise<void> {
  console.log(chalk.cyan('\n=== Campaign Status ===\n'));

  const excel = new ExcelManager();
  await excel.load();
  const contacts = excel.getContacts();

  if (contacts.length === 0) {
    console.log(chalk.yellow('No contacts yet. Run: npx ts-node src/index.ts import'));
    return;
  }

  const total = contacts.length;
  const byStatus = (s: string) => contacts.filter(c => c.status === s).length;
  const byRole = (r: string) => contacts.filter(c => c.role === r).length;
  const byTier = (t: number) => contacts.filter(c => c.tier === t);

  const newCount = byStatus('New');
  const contacted = byStatus('Contacted');
  const followup1 = byStatus('Follow-up 1');
  const followup2 = byStatus('Follow-up 2');
  const replied = byStatus('Replied');
  const meeting = byStatus('Meeting');
  const completed = byStatus('Completed');
  const bounced = byStatus('Bounced');
  const optedOut = byStatus('Opted Out');
  const invalid = byStatus('Invalid');

  const active = contacted + followup1 + followup2;
  const sent = contacts.filter(c => c.stepSent > 0).length;
  const replyRate = sent > 0 ? (((replied + meeting) / sent) * 100).toFixed(1) : '0.0';
  const meetingRate = sent > 0 ? ((meeting / sent) * 100).toFixed(1) : '0.0';

  // Stale intel
  const intelRecords = excel.getAllIntel();
  const staleIntel = intelRecords.filter(i => {
    if (!i.lastUpdated) return true;
    const ageDays = (Date.now() - new Date(i.lastUpdated).getTime()) / 86400000;
    return ageDays > settings.intel.maxAgeDays;
  }).length;

  // Contacts needing action tomorrow
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowStr = tomorrow.toISOString().split('T')[0];
  const actionTomorrow = contacts.filter(c => c.nextActionDate && c.nextActionDate <= tomorrowStr &&
    !['Replied', 'Meeting', 'Bounced', 'Opted Out', 'Completed', 'Invalid'].includes(c.status));

  const step1Due = actionTomorrow.filter(c => c.status === 'New').length;
  const step2Due = actionTomorrow.filter(c => c.status === 'Contacted').length;
  const step3Due = actionTomorrow.filter(c => c.status === 'Follow-up 1').length;

  // Tier reply rates
  const tierStats = [1, 2, 3].map(t => {
    const tc = byTier(t);
    const tSent = tc.filter(c => c.stepSent > 0).length;
    const tReplied = tc.filter(c => ['Replied', 'Meeting'].includes(c.status)).length;
    const rate = tSent > 0 ? ((tReplied / tSent) * 100).toFixed(1) : '0.0';
    return { tier: t, count: tc.length, sent: tSent, replied: tReplied, rate };
  });

  console.log(chalk.gray(`Last outreach run:  ${lastRunTime()}`));
  console.log('');

  console.log(chalk.white.bold('CONTACTS'));
  console.log(`  Total:              ${chalk.bold(total)}`);
  console.log(`  New (not started):  ${chalk.yellow(newCount)}`);
  console.log(`  Active in sequence: ${chalk.blue(active)}`);
  console.log(`    Step 1 sent:      ${contacted}`);
  console.log(`    Step 2 sent:      ${followup1}`);
  console.log(`    Step 3 sent:      ${followup2}`);
  console.log(`  Replied:            ${chalk.green(replied)}`);
  console.log(`  Meeting booked:     ${chalk.green.bold(meeting)}`);
  console.log(`  Completed:          ${chalk.gray(completed)}`);
  console.log(`  Bounced:            ${chalk.red(bounced)}`);
  console.log(`  Opted out:          ${optedOut}`);

  console.log('');
  console.log(chalk.white.bold('PERFORMANCE'));
  console.log(`  Reply rate:         ${chalk.cyan(replyRate + '%')}`);
  console.log(`  Meeting rate:       ${chalk.cyan(meetingRate + '%')}`);

  console.log('');
  console.log(chalk.white.bold('BY TIER'));
  for (const ts of tierStats) {
    console.log(`  Tier ${ts.tier} (${ts.count} contacts):  ${ts.rate}% reply rate (${ts.replied}/${ts.sent} sent)`);
  }

  console.log('');
  console.log(chalk.white.bold('BY ROLE'));
  console.log(`  Technical:    ${byRole('technical')}`);
  console.log(`  Procurement:  ${byRole('procurement')}`);
  console.log(`  Executive:    ${byRole('executive')}`);
  console.log(`  Unknown:      ${byRole('unknown')}`);

  console.log('');
  console.log(chalk.white.bold('ACTION NEEDED TOMORROW'));
  console.log(`  Total: ${actionTomorrow.length}`);
  console.log(`    Step 1 due: ${step1Due}`);
  console.log(`    Step 2 due: ${step2Due}`);
  console.log(`    Step 3 due: ${step3Due}`);

  if (staleIntel > 0) {
    console.log('');
    console.log(chalk.yellow(`⚠  Companies with stale intel (>${settings.intel.maxAgeDays} days): ${staleIntel}`));
    console.log(chalk.gray('   Run: npx ts-node src/index.ts intel'));
  }

  // Detailed per-contact breakdown
  if (options.detailed) {
    console.log(chalk.white.bold('\nCONTACT DETAILS'));
    const sorted = [...contacts]
      .filter(c => !['Completed', 'Bounced', 'Opted Out', 'Invalid'].includes(c.status))
      .sort((a, b) => a.tier - b.tier || a.company.localeCompare(b.company));

    for (const c of sorted) {
      const next = c.nextActionDate ? ` → next: ${c.nextActionDate}` : '';
      console.log(
        chalk.gray(`  ${c.tier}`) +
        ` ${c.fullName || c.email} (${c.company}) | ${c.role} | ${chalk.blue(c.status)} | step ${c.stepSent}${next}`
      );
    }
  }

  console.log('');
}

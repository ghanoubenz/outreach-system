import chalk from 'chalk';
import { ExcelManager } from '../data/excelManager';
import { collectCompanyNews } from '../intel/newsCollector';
import { isIntelFresh, buildIntelRecord } from '../intel/intelStore';
import { getFallbackChallenge } from '../intel/fallbacks';
import { logger } from '../utils/logger';
import { settings } from '../config/settings';

export async function runIntel(options: { company?: string; force?: boolean }): Promise<void> {
  console.log(chalk.cyan('\n=== Layer 2: Intel Collector ===\n'));
  console.log(chalk.gray(`Method: ${settings.intel.searchMethod}  |  Max age: ${settings.intel.maxAgeDays} days\n`));

  const excel = new ExcelManager();
  await excel.load();
  const contacts = excel.getContacts();

  if (contacts.length === 0) {
    console.log(chalk.yellow('No contacts found. Run: npx ts-node src/index.ts import'));
    return;
  }

  // Get unique companies from contact list
  const companies = options.company
    ? [options.company]
    : [...new Set(contacts.map(c => c.company).filter(Boolean))];

  // Get industry mapping from contacts
  const industryMap: Record<string, string> = {};
  for (const c of contacts) {
    if (c.company && c.industry) industryMap[c.company] = c.industry;
  }

  console.log(`Companies to process: ${companies.length}\n`);

  let fresh = 0;
  let searched = 0;
  let foundNews = 0;
  let noNews = 0;
  let apiCalls = 0;

  for (const company of companies) {
    // Freshness check
    if (!options.force) {
      const existing = excel.getIntel(company);
      if (existing && isIntelFresh(existing)) {
        const updated = existing.lastUpdated;
        const daysAgo = Math.floor((Date.now() - new Date(updated).getTime()) / 86400000);
        console.log(chalk.gray(`  ${company.padEnd(35)} — fresh (${daysAgo}d old, skip)`));
        fresh++;
        continue;
      }
    }

    process.stdout.write(chalk.white(`  ${company.padEnd(35)} — searching...`));

    const news = await collectCompanyNews(company);
    const fallback = getFallbackChallenge(company);
    const industry = industryMap[company] || '';
    const intel = buildIntelRecord(company, industry, news, fallback);

    excel.upsertIntel(intel);

    if (news.found) {
      console.log(chalk.green(`found`) + chalk.gray(` — "${intel.recentNews.substring(0, 60)}..."`));
      foundNews++;
    } else {
      console.log(chalk.yellow('no news') + chalk.gray(` — fallback: "${fallback.substring(0, 50)}..."`));
      noNews++;
    }

    searched++;
    apiCalls += 5; // up to 5 queries per company
    await new Promise(r => setTimeout(r, 400)); // rate limiting
  }

  await excel.save();

  const nextRun = new Date();
  nextRun.setDate(nextRun.getDate() + 7);
  const nextRunStr = nextRun.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

  console.log(chalk.green(`\n=== Intel Collection Complete ===`));
  console.log(`Companies in system:    ${companies.length}`);
  console.log(`Already fresh (skip):   ${fresh}`);
  console.log(`Searched:               ${searched}`);
  console.log(`  Found relevant news:  ${foundNews}`);
  console.log(`  No relevant news:     ${noNews}`);
  if (settings.intel.searchMethod !== 'manual') {
    console.log(`API calls used:         ~${apiCalls}`);
  }
  console.log(`Next recommended run:   ${nextRunStr}\n`);

  logger.info(`Intel collection: searched=${searched}, found=${foundNews}`);
}

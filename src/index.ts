import { Command } from 'commander';
import 'dotenv/config';

const program = new Command();

program
  .name('outbound')
  .description('B2B outbound email system — pipeline inspection outreach')
  .version('2.0.0');

program
  .command('import')
  .description('Layer 1: Import contacts from Apollo/Salesforce exports')
  .option('-f, --file <path>', 'specific file to import')
  .option('--source <type>', 'force source type: apollo or salesforce')
  .action(async (opts) => {
    const { runImport } = await import('./commands/import');
    await runImport(opts);
  });

program
  .command('intel')
  .description('Layer 2: Collect company intelligence (weekly)')
  .option('-c, --company <name>', 'collect intel for one company only')
  .option('--force', 'refresh all, ignore freshness check')
  .action(async (opts) => {
    const { runIntel } = await import('./commands/intel');
    await runIntel(opts);
  });

program
  .command('outreach')
  .description('Layer 3: Run daily email outreach')
  .option('--dry-run', 'simulate everything, send nothing')
  .option('--test-send <email>', 'send a test email to this address')
  .option('--limit <n>', 'max emails this run (default: 50)')
  .action(async (opts) => {
    const { runOutreach } = await import('./commands/outreach');
    await runOutreach(opts);
  });

program
  .command('status')
  .description('Layer 4: Show campaign dashboard')
  .option('--detailed', 'show per-contact breakdown')
  .action(async (opts) => {
    const { runStatus } = await import('./commands/status');
    await runStatus(opts);
  });

program.parse(process.argv);

if (!process.argv.slice(2).length) {
  program.outputHelp();
}

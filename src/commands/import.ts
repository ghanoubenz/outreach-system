import chalk from 'chalk';
import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import * as readline from 'readline';
import { createReadStream } from 'fs';
import * as ExcelJS from 'exceljs';
import { settings } from '../config/settings';
import { ExcelManager, Contact } from '../data/excelManager';
import { classifyRole, assignTier, getTimezone } from '../data/normalizer';
import { validateEmail, normalizeEmail } from '../data/validator';
import { mergeContacts } from '../data/deduplicator';
import { logger } from '../utils/logger';

// ─── Column detection ─────────────────────────────────────────────────────────

type ColMap = Record<string, string>;  // canonical → original header

const COLUMN_ALIASES: Record<string, string[]> = {
  email:     ['email', 'email address', 'work email', 'business email'],
  firstName: ['first name', 'firstname', 'first'],
  lastName:  ['last name', 'lastname', 'last', 'surname'],
  fullName:  ['full name', 'fullname', 'name', 'contact name'],
  company:   ['company', 'company name', 'organization', 'organisation', 'account name', 'account'],
  title:     ['title', 'job title', 'position', 'role', 'designation'],
  country:   ['country', 'country name', 'mailing country', 'location', 'geography'],
  city:      ['city', 'mailing city', 'town'],
  phone:     ['phone', 'phone number', 'mobile', 'telephone'],
  linkedin:  ['linkedin', 'linkedin url', 'person linkedin url', 'linkedin profile'],
  industry:  ['industry', 'sector', 'vertical'],
};

function detectColumns(headers: string[]): ColMap {
  const result: ColMap = {};
  for (const header of headers) {
    const norm = header.toLowerCase().trim();
    for (const [canonical, aliases] of Object.entries(COLUMN_ALIASES)) {
      if (result[canonical]) continue;
      if (aliases.some(alias => norm === alias || norm.includes(alias.split(' ')[0]))) {
        result[canonical] = header;
        break;
      }
    }
  }
  return result;
}

function detectSource(headers: string[]): 'Apollo' | 'Salesforce' | 'Generic' {
  const h = headers.map(s => s.toLowerCase());
  if (h.some(s => s.includes('apollo') || s.includes('person linkedin url') || s.includes('# employees'))) return 'Apollo';
  if (h.some(s => s.includes('salesforce') || s.includes('lead source') || s.includes('account id') || s.includes('mailing'))) return 'Salesforce';
  return 'Generic';
}

// ─── File hash tracking ───────────────────────────────────────────────────────

function getFileHash(filePath: string): string {
  const content = fs.readFileSync(filePath);
  return crypto.createHash('md5').update(content).digest('hex');
}

function loadHashes(): Record<string, string> {
  try {
    if (fs.existsSync(settings.paths.importHashes)) {
      return JSON.parse(fs.readFileSync(settings.paths.importHashes, 'utf-8'));
    }
  } catch {}
  return {};
}

function saveHashes(hashes: Record<string, string>): void {
  fs.writeFileSync(settings.paths.importHashes, JSON.stringify(hashes, null, 2));
}

// ─── File readers ─────────────────────────────────────────────────────────────

async function readCsv(filePath: string): Promise<{ headers: string[]; rows: Record<string, any>[] }> {
  return new Promise((resolve, reject) => {
    // Use readline for CSV to avoid needing csv-parser stream complexity
    const lines: string[] = [];
    const rl = readline.createInterface({ input: createReadStream(filePath, 'utf-8') });
    rl.on('line', line => lines.push(line));
    rl.on('close', () => {
      if (lines.length === 0) { resolve({ headers: [], rows: [] }); return; }

      const parse = (line: string): string[] => {
        const result: string[] = [];
        let current = '';
        let inQuotes = false;
        for (let i = 0; i < line.length; i++) {
          const ch = line[i];
          if (ch === '"') { inQuotes = !inQuotes; }
          else if (ch === ',' && !inQuotes) { result.push(current.trim()); current = ''; }
          else { current += ch; }
        }
        result.push(current.trim());
        return result;
      };

      const headers = parse(lines[0]).map(h => h.replace(/^"|"$/g, ''));
      const rows: Record<string, any>[] = [];
      for (let i = 1; i < lines.length; i++) {
        if (!lines[i].trim()) continue;
        const vals = parse(lines[i]);
        const row: Record<string, any> = {};
        headers.forEach((h, j) => { row[h] = vals[j] || ''; });
        rows.push(row);
      }
      resolve({ headers, rows });
    });
    rl.on('error', reject);
  });
}

async function readExcel(filePath: string): Promise<{ headers: string[]; rows: Record<string, any>[] }> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(filePath);
  const sheet = wb.worksheets[0];
  const headers: string[] = [];
  sheet.getRow(1).eachCell(cell => headers.push(String(cell.value || '')));
  const rows: Record<string, any>[] = [];
  sheet.eachRow((row, num) => {
    if (num === 1) return;
    const obj: Record<string, any> = {};
    headers.forEach((h, i) => { obj[h] = row.getCell(i + 1).value; });
    if (Object.values(obj).some(v => v)) rows.push(obj);
  });
  return { headers, rows };
}

// ─── Row → Contact builder ─────────────────────────────────────────────────────

function buildContact(row: Record<string, any>, colMap: ColMap, source: string): Partial<Contact> | null {
  const get = (f: string) => String((colMap[f] ? row[colMap[f]] : '') ?? '').trim();

  const email = normalizeEmail(get('email'));
  const company = get('company');
  if (!email || !validateEmail(email).valid || !company) return null;

  let fullName = get('fullName');
  let firstName = get('firstName');
  let lastName = get('lastName');
  if (!fullName) fullName = `${firstName} ${lastName}`.trim();
  if (fullName && !firstName) {
    const parts = fullName.split(' ');
    firstName = parts[0] || '';
    lastName = parts.slice(1).join(' ') || '';
  }

  const title = get('title');
  const country = get('country');
  const role = classifyRole(title);

  return {
    email,
    firstName,
    lastName,
    fullName,
    company,
    title,
    role,
    industry: get('industry'),
    country,
    city: get('city'),
    timezone: getTimezone(country),
    phone: get('phone'),
    linkedin: get('linkedin'),
    tier: assignTier(role),
    status: 'New',
    source,
  };
}

// ─── Main import runner ────────────────────────────────────────────────────────

export async function runImport(options: { file?: string; source?: string }): Promise<void> {
  console.log(chalk.cyan('\n=== Layer 1: Contact Importer ===\n'));

  if (!fs.existsSync(settings.paths.imports)) {
    fs.mkdirSync(settings.paths.imports, { recursive: true });
  }

  const allFiles = fs.readdirSync(settings.paths.imports)
    .filter(f => ['.csv', '.xlsx', '.xls'].includes(path.extname(f).toLowerCase()))
    .map(f => path.join(settings.paths.imports, f));

  const filesToProcess = options.file
    ? [options.file]
    : allFiles;

  if (filesToProcess.length === 0) {
    console.log(chalk.yellow('No import files found in data/imports/'));
    console.log('Drop your Apollo or Salesforce export (.csv or .xlsx) there and run again.');
    return;
  }

  const hashes = loadHashes();
  const excel = new ExcelManager();
  await excel.load();
  const existingContacts = excel.getContacts();

  let grandTotalAdded = 0;
  let grandTotalSkipped = 0;
  let grandTotalUpdated = 0;

  for (const filePath of filesToProcess) {
    const fileName = path.basename(filePath);
    const hash = getFileHash(filePath);

    if (hashes[fileName] === hash) {
      console.log(chalk.gray(`Skipped: ${fileName} — no changes since last import`));
      continue;
    }

    console.log(chalk.white(`Processing: ${fileName}`));

    let headers: string[];
    let rows: Record<string, any>[];

    try {
      const ext = path.extname(filePath).toLowerCase();
      if (ext === '.csv') {
        ({ headers, rows } = await readCsv(filePath));
      } else {
        ({ headers, rows } = await readExcel(filePath));
      }
    } catch (err: any) {
      console.log(chalk.red(`  ERROR reading file: ${err.message}`));
      continue;
    }

    const source = options.source
      ? (options.source.charAt(0).toUpperCase() + options.source.slice(1))
      : detectSource(headers);
    const colMap = detectColumns(headers);

    console.log(chalk.gray(`  Source: ${source}`));
    console.log(chalk.gray(`  Rows in file: ${rows.length}`));
    console.log(chalk.gray('  Column mapping:'));
    for (const [field, col] of Object.entries(colMap)) {
      console.log(chalk.gray(`    ${field.padEnd(12)} → "${col}"`));
    }

    if (!colMap.email) {
      console.log(chalk.red(`  ERROR: Cannot find email column. Available: ${headers.slice(0, 8).join(', ')}`));
      continue;
    }

    let skippedInvalid = 0;
    const incoming: Partial<Contact>[] = [];

    for (const row of rows) {
      const contact = buildContact(row, colMap, source);
      if (!contact) { skippedInvalid++; continue; }
      incoming.push(contact);
    }

    const { toAdd, toUpdate, skipped, duplicatesWithinFile } = mergeContacts(incoming, existingContacts);

    // Add new contacts
    for (const c of toAdd) {
      excel.addContact(c);
      existingContacts.push(c as Contact); // keep dedup set current
    }

    // Update enrichment for "New" contacts
    for (const { email, updates } of toUpdate) {
      excel.updateContact(email, updates);
    }

    // Role breakdown for new adds
    const roles = { technical: 0, procurement: 0, executive: 0, unknown: 0 };
    for (const c of toAdd) { roles[c.role || 'unknown']++; }

    // Timezone breakdown
    const tzGroups: Record<string, number> = {};
    for (const c of toAdd) {
      const tz = c.timezone || 'UTC';
      tzGroups[tz] = (tzGroups[tz] || 0) + 1;
    }

    console.log(chalk.green(`  ✓ Added: ${toAdd.length} new contacts`));
    if (toUpdate.length > 0) console.log(chalk.blue(`  ↻ Updated: ${toUpdate.length} existing (New status)`));
    if (skipped > 0) console.log(chalk.gray(`  Skipped (active): ${skipped}`));
    if (skippedInvalid > 0) console.log(chalk.yellow(`  Invalid emails: ${skippedInvalid}`));
    if (duplicatesWithinFile > 0) console.log(chalk.gray(`  Duplicates in file: ${duplicatesWithinFile}`));
    console.log(chalk.gray(`  Roles → technical:${roles.technical} procurement:${roles.procurement} executive:${roles.executive}`));
    console.log('');

    hashes[fileName] = hash;
    grandTotalAdded += toAdd.length;
    grandTotalSkipped += skipped;
    grandTotalUpdated += toUpdate.length;
  }

  await excel.save();
  saveHashes(hashes);

  console.log(chalk.green(`=== Import Complete ===`));
  console.log(`Added: ${grandTotalAdded}  |  Updated: ${grandTotalUpdated}  |  Skipped (active): ${grandTotalSkipped}`);
  console.log(chalk.gray(`Saved to: data/contacts.xlsx\n`));
  logger.info(`Import complete: +${grandTotalAdded} contacts`);
}

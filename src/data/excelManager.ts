import * as ExcelJS from 'exceljs';
import * as fs from 'fs';
import * as path from 'path';
import { settings } from '../config/settings';
import { logger } from '../utils/logger';

// ─── Types ───────────────────────────────────────────────────────────────────

export const CONTACT_STATUSES = [
  'New', 'Contacted', 'Follow-up 1', 'Follow-up 2',
  'Replied', 'Meeting', 'Bounced', 'Opted Out', 'Completed', 'Invalid',
] as const;
export type ContactStatus = typeof CONTACT_STATUSES[number];

export const CONTACT_ROLES = ['technical', 'procurement', 'executive', 'unknown'] as const;
export type ContactRole = typeof CONTACT_ROLES[number];

export interface Contact {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  fullName: string;
  company: string;
  title: string;
  role: ContactRole;
  industry: string;
  country: string;
  city: string;
  timezone: string;
  phone: string;
  linkedin: string;
  tier: 1 | 2 | 3;
  status: ContactStatus;
  stepSent: number;
  lastContactDate: string;
  nextActionDate: string;
  replyDate: string;
  notes: string;
  source: string;
  dateAdded: string;
}

export interface CompanyIntel {
  company: string;
  industry: string;
  recentNews: string;
  summary: string;
  keyChallenge: string;
  sourceUrl: string;
  lastUpdated: string;
}

export interface SendLogEntry {
  timestamp: string;
  email: string;
  company: string;
  role: string;
  step: number;
  subject: string;
  status: 'sent' | 'failed' | 'dry-run';
  error: string;
  messageId: string;
}

// ─── Sheet + Column definitions ──────────────────────────────────────────────

const CONTACTS_SHEET = 'Contacts';
const INTEL_SHEET = 'Company Intel';
const LOG_SHEET = 'Send Log';

const CONTACT_HEADERS = [
  'ID', 'Email', 'First Name', 'Last Name', 'Full Name',
  'Company', 'Title', 'Role', 'Industry', 'Country', 'City',
  'Timezone', 'Phone', 'LinkedIn', 'Tier', 'Status', 'Step Sent',
  'Last Contact Date', 'Next Action Date', 'Reply Date', 'Notes',
  'Source', 'Date Added',
];

const INTEL_HEADERS = [
  'Company', 'Industry', 'Recent News', 'Summary', 'Key Challenge',
  'Source URL', 'Last Updated',
];

const LOG_HEADERS = [
  'Timestamp', 'Email', 'Company', 'Role', 'Step', 'Subject',
  'Status', 'Error', 'Message ID',
];

// ─── ExcelManager class ───────────────────────────────────────────────────────

export class ExcelManager {
  private wb!: ExcelJS.Workbook;
  private loaded = false;

  async load(): Promise<void> {
    this.wb = new ExcelJS.Workbook();
    if (fs.existsSync(settings.paths.contacts)) {
      await this.wb.xlsx.readFile(settings.paths.contacts);
    }
    this.ensureSheets();
    this.loaded = true;
  }

  private ensureSheets(): void {
    this.ensureSheet(CONTACTS_SHEET, CONTACT_HEADERS);
    this.ensureSheet(INTEL_SHEET, INTEL_HEADERS);
    this.ensureSheet(LOG_SHEET, LOG_HEADERS);
  }

  private ensureSheet(name: string, headers: string[]): void {
    let sheet = this.wb.getWorksheet(name);
    if (!sheet) {
      sheet = this.wb.addWorksheet(name);
      sheet.addRow(headers);
      // Bold header row
      sheet.getRow(1).font = { bold: true };
    } else {
      // Add missing columns if schema was extended
      const existingHeaders = this.getHeaders(sheet);
      for (const h of headers) {
        if (!existingHeaders.includes(h)) {
          const col = sheet.getRow(1).cellCount + 1;
          sheet.getRow(1).getCell(col).value = h;
        }
      }
    }
  }

  private getHeaders(sheet: ExcelJS.Worksheet): string[] {
    const headers: string[] = [];
    sheet.getRow(1).eachCell(cell => headers.push(String(cell.value || '')));
    return headers;
  }

  private buildIndexMap(sheet: ExcelJS.Worksheet): Record<string, number> {
    const map: Record<string, number> = {};
    sheet.getRow(1).eachCell((cell, colNum) => {
      map[String(cell.value || '')] = colNum;
    });
    return map;
  }

  // ─── Contacts ──────────────────────────────────────────────────────────────

  getContacts(): Contact[] {
    const sheet = this.wb.getWorksheet(CONTACTS_SHEET)!;
    const idx = this.buildIndexMap(sheet);
    const contacts: Contact[] = [];

    sheet.eachRow((row, rowNum) => {
      if (rowNum === 1) return;
      const g = (col: string) => {
        const i = idx[col];
        return i ? String(row.getCell(i).value ?? '') : '';
      };
      const email = g('Email').toLowerCase().trim();
      if (!email) return;

      contacts.push({
        id: g('ID'),
        email,
        firstName: g('First Name'),
        lastName: g('Last Name'),
        fullName: g('Full Name'),
        company: g('Company'),
        title: g('Title'),
        role: (g('Role') as ContactRole) || 'unknown',
        industry: g('Industry'),
        country: g('Country'),
        city: g('City'),
        timezone: g('Timezone') || 'UTC',
        phone: g('Phone'),
        linkedin: g('LinkedIn'),
        tier: (parseInt(g('Tier')) || 2) as 1 | 2 | 3,
        status: (g('Status') as ContactStatus) || 'New',
        stepSent: parseInt(g('Step Sent')) || 0,
        lastContactDate: g('Last Contact Date'),
        nextActionDate: g('Next Action Date'),
        replyDate: g('Reply Date'),
        notes: g('Notes'),
        source: g('Source'),
        dateAdded: g('Date Added'),
      });
    });

    return contacts;
  }

  addContact(contact: Partial<Contact>): void {
    const sheet = this.wb.getWorksheet(CONTACTS_SHEET)!;
    const row = [
      contact.id || generateId(),
      (contact.email || '').toLowerCase(),
      contact.firstName || '',
      contact.lastName || '',
      contact.fullName || '',
      contact.company || '',
      contact.title || '',
      contact.role || 'unknown',
      contact.industry || '',
      contact.country || '',
      contact.city || '',
      contact.timezone || 'UTC',
      contact.phone || '',
      contact.linkedin || '',
      contact.tier || 2,
      contact.status || 'New',
      contact.stepSent || 0,
      contact.lastContactDate || '',
      contact.nextActionDate || '',
      contact.replyDate || '',
      contact.notes || '',
      contact.source || '',
      contact.dateAdded || today(),
    ];
    sheet.addRow(row);
  }

  updateContact(email: string, updates: Partial<Contact>): boolean {
    const sheet = this.wb.getWorksheet(CONTACTS_SHEET)!;
    const idx = this.buildIndexMap(sheet);
    const emailIdx = idx['Email'];
    let found = false;

    sheet.eachRow((row, rowNum) => {
      if (rowNum === 1) return;
      if (String(row.getCell(emailIdx).value || '').toLowerCase() === email.toLowerCase()) {
        found = true;
        const set = (col: string, val: any) => {
          if (idx[col] && val !== undefined) row.getCell(idx[col]).value = val;
        };
        if (updates.status !== undefined) set('Status', updates.status);
        if (updates.stepSent !== undefined) set('Step Sent', updates.stepSent);
        if (updates.lastContactDate !== undefined) set('Last Contact Date', updates.lastContactDate);
        if (updates.nextActionDate !== undefined) set('Next Action Date', updates.nextActionDate);
        if (updates.replyDate !== undefined) set('Reply Date', updates.replyDate);
        if (updates.notes !== undefined) set('Notes', updates.notes);
        if (updates.role !== undefined) set('Role', updates.role);
        if (updates.timezone !== undefined) set('Timezone', updates.timezone);
        if (updates.tier !== undefined) set('Tier', updates.tier);
        if (updates.company !== undefined) set('Company', updates.company);
        if (updates.title !== undefined) set('Title', updates.title);
        if (updates.country !== undefined) set('Country', updates.country);
        if (updates.city !== undefined) set('City', updates.city);
        if (updates.industry !== undefined) set('Industry', updates.industry);
        if (updates.phone !== undefined) set('Phone', updates.phone);
        if (updates.linkedin !== undefined) set('LinkedIn', updates.linkedin);
      }
    });

    return found;
  }

  // ─── Company Intel ─────────────────────────────────────────────────────────

  getIntel(company: string): CompanyIntel | null {
    const sheet = this.wb.getWorksheet(INTEL_SHEET)!;
    const idx = this.buildIndexMap(sheet);
    let result: CompanyIntel | null = null;

    sheet.eachRow((row, rowNum) => {
      if (rowNum === 1 || result) return;
      const c = String(row.getCell(idx['Company']).value || '');
      if (c.toLowerCase() === company.toLowerCase()) {
        result = {
          company: c,
          industry: String(row.getCell(idx['Industry']).value || ''),
          recentNews: String(row.getCell(idx['Recent News']).value || ''),
          summary: String(row.getCell(idx['Summary']).value || ''),
          keyChallenge: String(row.getCell(idx['Key Challenge']).value || ''),
          sourceUrl: String(row.getCell(idx['Source URL']).value || ''),
          lastUpdated: String(row.getCell(idx['Last Updated']).value || ''),
        };
      }
    });

    return result;
  }

  upsertIntel(intel: CompanyIntel): void {
    const sheet = this.wb.getWorksheet(INTEL_SHEET)!;
    const idx = this.buildIndexMap(sheet);
    let found = false;

    sheet.eachRow((row, rowNum) => {
      if (rowNum === 1 || found) return;
      if (String(row.getCell(idx['Company']).value || '').toLowerCase() === intel.company.toLowerCase()) {
        found = true;
        row.getCell(idx['Industry']).value = intel.industry;
        row.getCell(idx['Recent News']).value = intel.recentNews;
        row.getCell(idx['Summary']).value = intel.summary;
        row.getCell(idx['Key Challenge']).value = intel.keyChallenge;
        row.getCell(idx['Source URL']).value = intel.sourceUrl;
        row.getCell(idx['Last Updated']).value = intel.lastUpdated;
      }
    });

    if (!found) {
      sheet.addRow([
        intel.company, intel.industry, intel.recentNews, intel.summary,
        intel.keyChallenge, intel.sourceUrl, intel.lastUpdated,
      ]);
    }
  }

  getAllIntel(): CompanyIntel[] {
    const sheet = this.wb.getWorksheet(INTEL_SHEET)!;
    const idx = this.buildIndexMap(sheet);
    const results: CompanyIntel[] = [];

    sheet.eachRow((row, rowNum) => {
      if (rowNum === 1) return;
      const company = String(row.getCell(idx['Company']).value || '');
      if (company) {
        results.push({
          company,
          industry: String(row.getCell(idx['Industry']).value || ''),
          recentNews: String(row.getCell(idx['Recent News']).value || ''),
          summary: String(row.getCell(idx['Summary']).value || ''),
          keyChallenge: String(row.getCell(idx['Key Challenge']).value || ''),
          sourceUrl: String(row.getCell(idx['Source URL']).value || ''),
          lastUpdated: String(row.getCell(idx['Last Updated']).value || ''),
        });
      }
    });

    return results;
  }

  // ─── Send Log ──────────────────────────────────────────────────────────────

  logSend(entry: SendLogEntry): void {
    const sheet = this.wb.getWorksheet(LOG_SHEET)!;
    sheet.addRow([
      entry.timestamp,
      entry.email,
      entry.company,
      entry.role,
      entry.step,
      entry.subject,
      entry.status,
      entry.error || '',
      entry.messageId || '',
    ]);
  }

  // ─── Persistence ───────────────────────────────────────────────────────────

  async save(): Promise<void> {
    if (!fs.existsSync(settings.paths.data)) {
      fs.mkdirSync(settings.paths.data, { recursive: true });
    }
    await this.wb.xlsx.writeFile(settings.paths.contacts);
    logger.info('contacts.xlsx saved');
  }
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
}

function today(): string {
  return new Date().toISOString().split('T')[0];
}

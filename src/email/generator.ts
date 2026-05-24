import * as fs from 'fs';
import * as path from 'path';
import { Contact } from '../data/excelManager';
import { ExcelManager } from '../data/excelManager';
import { settings } from '../config/settings';
import { getFallbackChallenge } from '../intel/fallbacks';
import { resolveChallenge } from '../intel/intelStore';
import { resolveAttachments, ResolvedAttachment } from './attachments';

export interface EmailPayload {
  to: string;
  subject: string;
  body: string;
  attachments: ResolvedAttachment[];
  step: number;
  role: string;
}

function loadTemplate(role: string, step: number): string {
  const templatePath = path.join(settings.paths.templates, role, `step${step}.txt`);
  if (fs.existsSync(templatePath)) {
    return fs.readFileSync(templatePath, 'utf-8');
  }
  // Fallback to executive template (shortest)
  const fallback = path.join(settings.paths.templates, 'executive', `step${step}.txt`);
  if (fs.existsSync(fallback)) return fs.readFileSync(fallback, 'utf-8');
  return `Hi {{firstName}},\n\nI wanted to reach out about pipeline inspection services.\n\n{{senderName}}\n{{senderTitle}}, {{senderCompany}}`;
}

function extractSubject(template: string): { subject: string; body: string } {
  const lines = template.split('\n');
  const subjectIdx = lines.findIndex(l => l.toLowerCase().startsWith('subject:'));
  if (subjectIdx !== -1) {
    const subject = lines[subjectIdx].replace(/^subject:\s*/i, '').trim();
    const body = lines.filter((_, i) => i !== subjectIdx).join('\n').trim();
    return { subject, body };
  }
  return { subject: 'Following up — pipeline integrity services', body: template.trim() };
}

function fillVars(template: string, vars: Record<string, string>): string {
  let result = template;
  for (const [key, value] of Object.entries(vars)) {
    result = result.replace(new RegExp(`\\{\\{${key}\\}\\}`, 'g'), value || '');
  }
  return result;
}

const UNSUBSCRIBE_LINE = 'If you\'d prefer not to receive these emails, reply with "unsubscribe".';

const FOOTER = (s: typeof settings.sender) =>
  `${s.name}\n${s.title}\n${s.company}${s.address ? '\n' + s.address : ''}${s.companyUrl ? '\n' + s.companyUrl : ''}`;

export function generateEmail(
  contact: Contact,
  step: 1 | 2 | 3,
  excel: ExcelManager
): EmailPayload {
  const role = contact.role === 'unknown' ? 'executive' : contact.role;
  const template = loadTemplate(role, step);

  const fallback = getFallbackChallenge(contact.company);
  const companyInsight = resolveChallenge(excel, contact.company, fallback);
  const intel = excel.getIntel(contact.company);
  const newsHeadline = (intel?.recentNews && intel.recentNews !== 'No recent pipeline-related news found')
    ? intel.recentNews
    : '';

  const firstName = contact.firstName || contact.fullName?.split(' ')[0] || 'there';
  const vars: Record<string, string> = {
    firstName,
    fullName: contact.fullName || `${contact.firstName} ${contact.lastName}`.trim() || 'there',
    company: contact.company,
    title: contact.title || '',
    country: contact.country || '',
    companyInsight,
    newsHeadline,
    senderName: settings.sender.name,
    senderTitle: settings.sender.title,
    senderCompany: settings.sender.company,
    senderAddress: settings.sender.address,
    companyUrl: settings.sender.companyUrl,
  };

  const filled = fillVars(template, vars);
  const { subject, body } = extractSubject(filled);

  const footer = FOOTER(settings.sender);
  const fullBody = `${body}\n\n--\n${footer}\n\n${UNSUBSCRIBE_LINE}`;

  const attachments = resolveAttachments(contact.role, step);

  return {
    to: contact.email,
    subject,
    body: fullBody,
    attachments,
    step,
    role,
  };
}

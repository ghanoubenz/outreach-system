import * as dotenv from 'dotenv';
import * as path from 'path';
import { z } from 'zod';

dotenv.config({ path: path.join(__dirname, '..', '..', '.env') });

const schema = z.object({
  // Azure / Graph API
  AZURE_CLIENT_ID: z.string().optional().default(''),
  AZURE_CLIENT_SECRET: z.string().optional().default(''),
  AZURE_TENANT_ID: z.string().optional().default(''),
  OUTLOOK_SENDER_EMAIL: z.string().optional().default(''),

  // Sender identity
  SENDER_NAME: z.string().optional().default('Mohamed'),
  SENDER_TITLE: z.string().optional().default('Pipeline Inspection Specialist'),
  SENDER_COMPANY: z.string().optional().default('ACME Integrity'),
  SENDER_ADDRESS: z.string().optional().default(''),
  COMPANY_URL: z.string().optional().default('https://acme-integrity.example'),

  // Materials
  PPT_LINK: z.string().optional().default(''),
  USE_PPT_AS_LINK: z.string().optional().default('false'),
  MAX_ATTACHMENT_SIZE_MB: z.string().optional().default('3'),

  // Sending limits
  MAX_DAILY_SENDS: z.string().optional().default('50'),
  MIN_DELAY_MINUTES: z.string().optional().default('2'),
  MAX_DELAY_MINUTES: z.string().optional().default('5'),
  EMAILS_PER_HOUR: z.string().optional().default('10'),

  // Timezone
  DEFAULT_TIMEZONE: z.string().optional().default('UTC'),
  SEND_WINDOW_START: z.string().optional().default('8'),
  SEND_WINDOW_END: z.string().optional().default('18'),

  // Intel
  NEWS_SEARCH_METHOD: z.enum(['bing', 'google_rss', 'manual']).optional().default('google_rss'),
  BING_NEWS_API_KEY: z.string().optional().default(''),
  INTEL_MAX_AGE_DAYS: z.string().optional().default('7'),

  // Mode
  DRY_RUN: z.string().optional().default('false'),
  LOG_LEVEL: z.enum(['error', 'warn', 'info', 'debug']).optional().default('info'),
});

const parsed = schema.parse(process.env);

export const settings = {
  azure: {
    clientId: parsed.AZURE_CLIENT_ID,
    clientSecret: parsed.AZURE_CLIENT_SECRET,
    tenantId: parsed.AZURE_TENANT_ID,
    senderEmail: parsed.OUTLOOK_SENDER_EMAIL,
  },
  sender: {
    name: parsed.SENDER_NAME,
    title: parsed.SENDER_TITLE,
    company: parsed.SENDER_COMPANY,
    address: parsed.SENDER_ADDRESS,
    companyUrl: parsed.COMPANY_URL,
  },
  materials: {
    pptLink: parsed.PPT_LINK,
    usePptAsLink: parsed.USE_PPT_AS_LINK === 'true',
    maxAttachmentSizeMb: parseInt(parsed.MAX_ATTACHMENT_SIZE_MB),
  },
  limits: {
    maxDailySends: parseInt(parsed.MAX_DAILY_SENDS),
    minDelayMinutes: parseInt(parsed.MIN_DELAY_MINUTES),
    maxDelayMinutes: parseInt(parsed.MAX_DELAY_MINUTES),
    emailsPerHour: parseInt(parsed.EMAILS_PER_HOUR),
  },
  schedule: {
    defaultTimezone: parsed.DEFAULT_TIMEZONE,
    sendWindowStart: parseInt(parsed.SEND_WINDOW_START),
    sendWindowEnd: parseInt(parsed.SEND_WINDOW_END),
  },
  intel: {
    searchMethod: parsed.NEWS_SEARCH_METHOD,
    bingApiKey: parsed.BING_NEWS_API_KEY,
    maxAgeDays: parseInt(parsed.INTEL_MAX_AGE_DAYS),
  },
  dryRun: parsed.DRY_RUN === 'true',
  logLevel: parsed.LOG_LEVEL,

  // Paths
  paths: {
    data: path.join(__dirname, '..', '..', 'data'),
    imports: path.join(__dirname, '..', '..', 'data', 'imports'),
    contacts: path.join(__dirname, '..', '..', 'data', 'contacts.xlsx'),
    importHashes: path.join(__dirname, '..', '..', 'data', '.import-hashes.json'),
    materials: path.join(__dirname, '..', '..', 'materials'),
    templates: path.join(__dirname, '..', '..', 'templates'),
    logs: path.join(__dirname, '..', '..', 'logs'),
  },
};

import fetch from 'node-fetch';
import { getAccessToken } from './sender';
import { settings } from '../config/settings';
import { logger } from '../utils/logger';
import { ContactStatus } from '../data/excelManager';

export interface ReplyInfo {
  email: string;
  newStatus: ContactStatus;
  snippet: string;
  isAutoReply: boolean;
}

const AUTO_REPLY_KEYWORDS = [
  'out of office', 'ooo', 'automatic reply', 'auto reply', 'autoreply',
  'on vacation', 'on holiday', 'will be back', 'away from', 'currently away',
  'annual leave', 'maternity leave', 'on leave', 'not in office',
];

const UNSUBSCRIBE_KEYWORDS = [
  'unsubscribe', 'remove me', 'stop emailing', 'opt out', 'do not contact',
  'take me off', 'please stop',
];

function classifyReply(subject: string, body: string): { status: ContactStatus; isAutoReply: boolean } {
  const text = `${subject} ${body}`.toLowerCase();

  if (UNSUBSCRIBE_KEYWORDS.some(kw => text.includes(kw))) {
    return { status: 'Opted Out', isAutoReply: false };
  }

  if (AUTO_REPLY_KEYWORDS.some(kw => text.includes(kw))) {
    return { status: 'Contacted', isAutoReply: true }; // Keep in sequence
  }

  return { status: 'Replied', isAutoReply: false };
}

/** Scan inbox for replies from active contacts */
export async function checkReplies(activeEmails: string[]): Promise<ReplyInfo[]> {
  if (activeEmails.length === 0) return [];

  const senderEmail = settings.azure.senderEmail;
  if (!senderEmail) return [];

  try {
    const token = await getAccessToken();

    // Search inbox for messages from active contacts (last 30 days)
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const filter = `receivedDateTime ge ${thirtyDaysAgo}`;
    const url = `https://graph.microsoft.com/v1.0/users/${senderEmail}/messages?$filter=${encodeURIComponent(filter)}&$select=from,subject,bodyPreview,receivedDateTime&$top=50`;

    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!res.ok) {
      logger.warn(`Reply check failed: ${res.status}`);
      return [];
    }

    const data = await res.json() as any;
    const messages: any[] = data.value || [];
    const activeSet = new Set(activeEmails.map(e => e.toLowerCase()));
    const replies: ReplyInfo[] = [];

    for (const msg of messages) {
      const fromEmail = (msg.from?.emailAddress?.address || '').toLowerCase();
      if (!activeSet.has(fromEmail)) continue;

      const { status, isAutoReply } = classifyReply(msg.subject || '', msg.bodyPreview || '');

      replies.push({
        email: fromEmail,
        newStatus: status,
        snippet: (msg.bodyPreview || '').substring(0, 150),
        isAutoReply,
      });
    }

    logger.info(`Reply check complete: found ${replies.length} replies from active contacts`);
    return replies;
  } catch (err) {
    logger.error(`Reply check error: ${err}`);
    return [];
  }
}

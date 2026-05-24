import { Contact } from '../data/excelManager';
import { settings } from '../config/settings';

export interface QueueEntry {
  contact: Contact;
  step: 1 | 2 | 3;
  localHour: number;
  isReady: boolean;       // in business hours right now
  isPostponed: boolean;   // after 18:00 local — skip today
}

/** Get the current local hour for a contact based on their timezone */
function getLocalHour(timezone: string): number {
  try {
    const fmt = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      hour: 'numeric',
      hour12: false,
    });
    const parts = fmt.formatToParts(new Date());
    const hourPart = parts.find(p => p.type === 'hour');
    return parseInt(hourPart?.value || '12');
  } catch {
    return 12; // fallback to noon if timezone invalid
  }
}

function isWeekday(timezone: string): boolean {
  try {
    const fmt = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      weekday: 'short',
    });
    const day = fmt.format(new Date());
    return !['Sat', 'Sun'].includes(day);
  } catch {
    return true;
  }
}

function getNextStep(contact: Contact): 1 | 2 | 3 | null {
  const daysSinceContact = contact.lastContactDate
    ? Math.floor((Date.now() - new Date(contact.lastContactDate).getTime()) / (1000 * 60 * 60 * 24))
    : Infinity;

  switch (contact.status) {
    case 'New':
      return 1;
    case 'Contacted':
      return daysSinceContact >= 3 ? 2 : null;
    case 'Follow-up 1':
      return daysSinceContact >= 4 ? 3 : null;
    case 'Follow-up 2':
      return null; // Will be marked Completed by sequencer
    default:
      return null;
  }
}

function contactedToday(contact: Contact): boolean {
  if (!contact.lastContactDate) return false;
  const today = new Date().toISOString().split('T')[0];
  return contact.lastContactDate === today;
}

export function buildQueue(contacts: Contact[], limit: number): QueueEntry[] {
  const start = settings.schedule.sendWindowStart;
  const end = settings.schedule.sendWindowEnd;

  const entries: QueueEntry[] = [];

  for (const contact of contacts) {
    // Skip ineligible statuses
    const ineligibleStatuses = ['Replied', 'Meeting', 'Bounced', 'Opted Out', 'Completed', 'Invalid'];
    if (ineligibleStatuses.includes(contact.status)) continue;

    // Idempotency: skip if already contacted today
    if (contactedToday(contact)) continue;

    const step = getNextStep(contact);
    if (!step) continue;

    const tz = contact.timezone || settings.schedule.defaultTimezone;
    if (!isWeekday(tz)) continue;

    const localHour = getLocalHour(tz);
    const isReady = localHour >= start && localHour < end;
    const isPostponed = localHour >= end;

    if (!isPostponed) {
      entries.push({ contact, step, localHour, isReady, isPostponed: false });
    }
  }

  // Sort: Tier 1 first, then by ready status, then by local hour (earliest first)
  entries.sort((a, b) => {
    if (a.contact.tier !== b.contact.tier) return a.contact.tier - b.contact.tier;
    if (a.isReady !== b.isReady) return a.isReady ? -1 : 1;
    return a.localHour - b.localHour;
  });

  return entries.slice(0, limit);
}

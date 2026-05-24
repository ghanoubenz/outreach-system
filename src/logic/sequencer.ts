import { Contact, ContactStatus } from '../data/excelManager';

const today = () => new Date().toISOString().split('T')[0];

function addDays(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
}

/** Return the status and next action date after a step is sent */
export function afterSend(step: 1 | 2 | 3): { status: ContactStatus; nextActionDate: string } {
  switch (step) {
    case 1:
      return { status: 'Contacted', nextActionDate: addDays(3) };
    case 2:
      return { status: 'Follow-up 1', nextActionDate: addDays(4) };
    case 3:
      return { status: 'Follow-up 2', nextActionDate: addDays(5) };
  }
}

/** Mark contacts that have been in Follow-up 2 long enough as Completed */
export function markExpiredContacts(contacts: Contact[]): Array<{ email: string }> {
  const expired: Array<{ email: string }> = [];

  for (const c of contacts) {
    if (c.status !== 'Follow-up 2') continue;
    if (!c.lastContactDate) continue;
    const daysSince = Math.floor(
      (Date.now() - new Date(c.lastContactDate).getTime()) / (1000 * 60 * 60 * 24)
    );
    if (daysSince >= 5) {
      expired.push({ email: c.email });
    }
  }

  return expired;
}

/** Build the update payload to apply after a successful send */
export function buildSendUpdate(step: 1 | 2 | 3): Partial<Contact> {
  const { status, nextActionDate } = afterSend(step);
  return {
    status,
    stepSent: step,
    lastContactDate: today(),
    nextActionDate,
  };
}

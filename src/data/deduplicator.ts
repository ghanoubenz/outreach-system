import { Contact, ContactStatus } from './excelManager';

export interface MergeResult {
  added: Contact[];
  skipped: number;
  updated: number;
  duplicatesWithinFile: number;
}

/**
 * Merge incoming contacts against existing ones.
 * Rules:
 *   - Email match + Status != "New" → SKIP (never overwrite active contacts)
 *   - Email match + Status = "New" → UPDATE company/role/location from import
 *   - No match → ADD
 *   - Duplicates within the file → keep first occurrence
 */
export function mergeContacts(
  incoming: Partial<Contact>[],
  existing: Contact[]
): { toAdd: Partial<Contact>[]; toUpdate: Array<{ email: string; updates: Partial<Contact> }>; skipped: number; duplicatesWithinFile: number } {
  const existingByEmail = new Map(existing.map(c => [c.email.toLowerCase(), c]));
  const seenInFile = new Set<string>();

  const toAdd: Partial<Contact>[] = [];
  const toUpdate: Array<{ email: string; updates: Partial<Contact> }> = [];
  let skipped = 0;
  let duplicatesWithinFile = 0;

  for (const contact of incoming) {
    const email = (contact.email || '').toLowerCase();
    if (!email) continue;

    // Dedup within the file
    if (seenInFile.has(email)) {
      duplicatesWithinFile++;
      continue;
    }
    seenInFile.add(email);

    const existing_contact = existingByEmail.get(email);

    if (!existing_contact) {
      toAdd.push(contact);
    } else if (existing_contact.status === 'New') {
      // Safe to update enrichment fields
      toUpdate.push({
        email: existing_contact.email,
        updates: {
          company: contact.company || existing_contact.company,
          title: contact.title || existing_contact.title,
          role: contact.role || existing_contact.role,
          country: contact.country || existing_contact.country,
          city: contact.city || existing_contact.city,
          timezone: contact.timezone || existing_contact.timezone,
          industry: contact.industry || existing_contact.industry,
          phone: contact.phone || existing_contact.phone,
          linkedin: contact.linkedin || existing_contact.linkedin,
        },
      });
    } else {
      skipped++;
    }
  }

  return { toAdd, toUpdate, skipped, duplicatesWithinFile };
}

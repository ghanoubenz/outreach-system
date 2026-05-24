import * as fs from 'fs';
import * as path from 'path';
import { settings } from '../config/settings';
import { ContactRole } from '../data/excelManager';

// Attachment rules: role → step → file names
const RULES: Record<ContactRole, Record<number, string[]>> = {
  technical: {
    1: [],
    2: ['flyer-technical.pdf'],
    3: ['brochure.pdf'],
  },
  procurement: {
    1: [],
    2: ['flyer-general.pdf'],
    3: ['brochure.pdf'],
  },
  executive: {
    1: [],
    2: [],
    3: ['flyer-general.pdf'],
  },
  unknown: {
    1: [],
    2: ['flyer-general.pdf'],
    3: ['brochure.pdf'],
  },
};

export interface ResolvedAttachment {
  filePath: string;
  fileName: string;
  sizeBytes: number;
  useLink: boolean;    // true if file is too large — use PPT link instead
  linkUrl?: string;
}

export function resolveAttachments(role: ContactRole, step: number): ResolvedAttachment[] {
  const fileNames = (RULES[role] || RULES['unknown'])[step] || [];
  const maxBytes = settings.materials.maxAttachmentSizeMb * 1024 * 1024;

  return fileNames
    .map(name => {
      const filePath = path.join(settings.paths.materials, name);
      if (!fs.existsSync(filePath)) return null;
      const sizeBytes = fs.statSync(filePath).size;
      if (sizeBytes > maxBytes) {
        // Too large: use link only if it's the PPT
        return {
          filePath,
          fileName: name,
          sizeBytes,
          useLink: true,
          linkUrl: settings.materials.pptLink || undefined,
        };
      }
      return { filePath, fileName: name, sizeBytes, useLink: false };
    })
    .filter(Boolean) as ResolvedAttachment[];
}

export function attachmentSummary(attachments: ResolvedAttachment[]): string {
  if (attachments.length === 0) return 'none';
  return attachments.map(a => {
    const kb = Math.round(a.sizeBytes / 1024);
    return a.useLink ? `${a.fileName} (link)` : `${a.fileName} (${kb} KB)`;
  }).join(', ');
}

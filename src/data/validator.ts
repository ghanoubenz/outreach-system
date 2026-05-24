const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// Disposable/free email domains to flag (optional — not blocked, just noted)
const FREE_DOMAINS = new Set([
  'gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com',
  'live.com', 'icloud.com', 'protonmail.com',
]);

export interface ValidationResult {
  valid: boolean;
  reason?: string;
  isFreeEmail?: boolean;
}

export function validateEmail(email: string): ValidationResult {
  if (!email || typeof email !== 'string') {
    return { valid: false, reason: 'missing' };
  }
  const cleaned = email.trim().toLowerCase();
  if (!EMAIL_REGEX.test(cleaned)) {
    return { valid: false, reason: 'invalid_format' };
  }
  const domain = cleaned.split('@')[1];
  return {
    valid: true,
    isFreeEmail: FREE_DOMAINS.has(domain),
  };
}

export function normalizeEmail(email: string): string {
  return (email || '').trim().toLowerCase();
}

export function validateRow(row: Record<string, any>, colMap: Record<string, string>): {
  valid: boolean;
  email: string;
  reason?: string;
} {
  const emailCol = colMap['email'];
  const raw = emailCol ? String(row[emailCol] || '').trim() : '';
  const result = validateEmail(raw);
  return {
    valid: result.valid,
    email: normalizeEmail(raw),
    reason: result.reason,
  };
}

/**
 * Maps country names to IANA timezones and local business hour windows.
 */

interface TimezoneInfo {
  iana: string;
  sendWindowStart: number; // local hour (24h)
  sendWindowEnd: number;
}

const COUNTRY_TIMEZONE_MAP: Record<string, TimezoneInfo> = {
  // Middle East
  'saudi arabia': { iana: 'Asia/Riyadh', sendWindowStart: 9, sendWindowEnd: 17 },
  'ksa': { iana: 'Asia/Riyadh', sendWindowStart: 9, sendWindowEnd: 17 },
  'uae': { iana: 'Asia/Dubai', sendWindowStart: 9, sendWindowEnd: 17 },
  'united arab emirates': { iana: 'Asia/Dubai', sendWindowStart: 9, sendWindowEnd: 17 },
  'dubai': { iana: 'Asia/Dubai', sendWindowStart: 9, sendWindowEnd: 17 },
  'abu dhabi': { iana: 'Asia/Dubai', sendWindowStart: 9, sendWindowEnd: 17 },
  'qatar': { iana: 'Asia/Qatar', sendWindowStart: 9, sendWindowEnd: 17 },
  'kuwait': { iana: 'Asia/Kuwait', sendWindowStart: 9, sendWindowEnd: 17 },
  'bahrain': { iana: 'Asia/Bahrain', sendWindowStart: 9, sendWindowEnd: 17 },
  'oman': { iana: 'Asia/Muscat', sendWindowStart: 9, sendWindowEnd: 17 },
  'iraq': { iana: 'Asia/Baghdad', sendWindowStart: 9, sendWindowEnd: 17 },
  'jordan': { iana: 'Asia/Amman', sendWindowStart: 9, sendWindowEnd: 17 },
  'egypt': { iana: 'Africa/Cairo', sendWindowStart: 9, sendWindowEnd: 17 },
  'turkey': { iana: 'Europe/Istanbul', sendWindowStart: 9, sendWindowEnd: 17 },
  'israel': { iana: 'Asia/Jerusalem', sendWindowStart: 9, sendWindowEnd: 17 },

  // Europe
  'uk': { iana: 'Europe/London', sendWindowStart: 9, sendWindowEnd: 17 },
  'united kingdom': { iana: 'Europe/London', sendWindowStart: 9, sendWindowEnd: 17 },
  'germany': { iana: 'Europe/Berlin', sendWindowStart: 9, sendWindowEnd: 17 },
  'france': { iana: 'Europe/Paris', sendWindowStart: 9, sendWindowEnd: 17 },
  'netherlands': { iana: 'Europe/Amsterdam', sendWindowStart: 9, sendWindowEnd: 17 },
  'norway': { iana: 'Europe/Oslo', sendWindowStart: 9, sendWindowEnd: 17 },
  'italy': { iana: 'Europe/Rome', sendWindowStart: 9, sendWindowEnd: 17 },
  'spain': { iana: 'Europe/Madrid', sendWindowStart: 9, sendWindowEnd: 17 },
  'russia': { iana: 'Europe/Moscow', sendWindowStart: 9, sendWindowEnd: 17 },

  // Americas
  'usa': { iana: 'America/New_York', sendWindowStart: 9, sendWindowEnd: 17 },
  'united states': { iana: 'America/New_York', sendWindowStart: 9, sendWindowEnd: 17 },
  'us': { iana: 'America/New_York', sendWindowStart: 9, sendWindowEnd: 17 },
  'canada': { iana: 'America/Toronto', sendWindowStart: 9, sendWindowEnd: 17 },
  'brazil': { iana: 'America/Sao_Paulo', sendWindowStart: 9, sendWindowEnd: 17 },

  // Asia Pacific
  'india': { iana: 'Asia/Kolkata', sendWindowStart: 9, sendWindowEnd: 17 },
  'china': { iana: 'Asia/Shanghai', sendWindowStart: 9, sendWindowEnd: 17 },
  'singapore': { iana: 'Asia/Singapore', sendWindowStart: 9, sendWindowEnd: 17 },
  'malaysia': { iana: 'Asia/Kuala_Lumpur', sendWindowStart: 9, sendWindowEnd: 17 },
  'indonesia': { iana: 'Asia/Jakarta', sendWindowStart: 9, sendWindowEnd: 17 },
  'australia': { iana: 'Australia/Sydney', sendWindowStart: 9, sendWindowEnd: 17 },
  'japan': { iana: 'Asia/Tokyo', sendWindowStart: 9, sendWindowEnd: 17 },
  'south korea': { iana: 'Asia/Seoul', sendWindowStart: 9, sendWindowEnd: 17 },

  // Africa
  'nigeria': { iana: 'Africa/Lagos', sendWindowStart: 9, sendWindowEnd: 17 },
  'south africa': { iana: 'Africa/Johannesburg', sendWindowStart: 9, sendWindowEnd: 17 },
  'angola': { iana: 'Africa/Luanda', sendWindowStart: 9, sendWindowEnd: 17 },
  'ghana': { iana: 'Africa/Accra', sendWindowStart: 9, sendWindowEnd: 17 },
  'kenya': { iana: 'Africa/Nairobi', sendWindowStart: 9, sendWindowEnd: 17 },
  'tanzania': { iana: 'Africa/Dar_es_Salaam', sendWindowStart: 9, sendWindowEnd: 17 },
  'mozambique': { iana: 'Africa/Maputo', sendWindowStart: 9, sendWindowEnd: 17 },
  'algeria': { iana: 'Africa/Algiers', sendWindowStart: 9, sendWindowEnd: 17 },
  'libya': { iana: 'Africa/Tripoli', sendWindowStart: 9, sendWindowEnd: 17 },
};

const DEFAULT_TZ: TimezoneInfo = { iana: 'UTC', sendWindowStart: 9, sendWindowEnd: 17 };

export function getTimezoneInfo(country: string): TimezoneInfo {
  if (!country) return DEFAULT_TZ;
  const key = country.toLowerCase().trim();
  return COUNTRY_TIMEZONE_MAP[key] || DEFAULT_TZ;
}

export function getIANA(country: string): string {
  return getTimezoneInfo(country).iana;
}

/**
 * Returns true if the current UTC time falls within business hours for the given country.
 */
export function isInBusinessHours(country: string): boolean {
  const info = getTimezoneInfo(country);
  const now = new Date();
  const localTime = new Date(now.toLocaleString('en-US', { timeZone: info.iana }));
  const hour = localTime.getHours();
  const dayOfWeek = localTime.getDay(); // 0=Sun, 6=Sat
  if (dayOfWeek === 0 || dayOfWeek === 6) return false;
  return hour >= info.sendWindowStart && hour < info.sendWindowEnd;
}

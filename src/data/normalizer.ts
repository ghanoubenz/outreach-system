export type ContactRole = 'technical' | 'procurement' | 'executive' | 'unknown';

// Keywords for role classification
const ROLE_MAP: Array<{ role: ContactRole; keywords: string[] }> = [
  {
    role: 'executive',
    keywords: [
      'ceo', 'chief executive', 'president', 'founder', 'co-founder', 'owner',
      'managing director', 'general manager', 'chairman', 'director general',
      'coo', 'cfo', 'cto', 'chief operating', 'chief financial', 'chief technology',
      'vice president', 'svp', 'evp', 'executive vice', 'head of',
    ],
  },
  {
    role: 'procurement',
    keywords: [
      'procurement', 'purchasing', 'supply chain', 'contracts', 'commercial',
      'vendor', 'sourcing', 'category manager', 'buyer', 'supply', 'logistics',
      'materials', 'subcontracts', 'tendering', 'bid', 'acquisition',
    ],
  },
  {
    role: 'technical',
    keywords: [
      'engineer', 'engineering', 'technical', 'technician', 'specialist',
      'inspector', 'inspection', 'analyst', 'consultant', 'advisor',
      'pipeline', 'mechanical', 'civil', 'structural', 'process', 'instrumentation',
      'corrosion', 'ndt', 'piping', 'offshore', 'integrity', 'operations',
      'maintenance', 'facility', 'asset', 'hse', 'safety', 'quality', 'project manager',
      'plant manager', 'site manager', 'field',
    ],
  },
];

export function classifyRole(title: string): ContactRole {
  if (!title) return 'unknown';
  const t = title.toLowerCase();
  for (const { role, keywords } of ROLE_MAP) {
    if (keywords.some(kw => t.includes(kw))) return role;
  }
  return 'unknown';
}

export function assignTier(role: ContactRole): 1 | 2 | 3 {
  switch (role) {
    case 'executive': return 1;
    case 'procurement': return 2;
    case 'technical': return 3;
    default: return 2;
  }
}

// ─── Timezone mapping ────────────────────────────────────────────────────────

interface TzInfo {
  iana: string;
}

const COUNTRY_TZ: Record<string, string> = {
  // Middle East
  'saudi arabia': 'Asia/Riyadh', 'ksa': 'Asia/Riyadh',
  'united arab emirates': 'Asia/Dubai', 'uae': 'Asia/Dubai',
  'dubai': 'Asia/Dubai', 'abu dhabi': 'Asia/Dubai',
  'qatar': 'Asia/Qatar', 'kuwait': 'Asia/Kuwait',
  'bahrain': 'Asia/Bahrain', 'oman': 'Asia/Muscat',
  'iraq': 'Asia/Baghdad', 'jordan': 'Asia/Amman',
  'egypt': 'Africa/Cairo', 'turkey': 'Europe/Istanbul',
  'israel': 'Asia/Jerusalem', 'iran': 'Asia/Tehran',
  'yemen': 'Asia/Aden', 'lebanon': 'Asia/Beirut',
  'syria': 'Asia/Damascus',
  // Europe
  'uk': 'Europe/London', 'united kingdom': 'Europe/London',
  'england': 'Europe/London', 'scotland': 'Europe/London',
  'germany': 'Europe/Berlin', 'france': 'Europe/Paris',
  'netherlands': 'Europe/Amsterdam', 'norway': 'Europe/Oslo',
  'italy': 'Europe/Rome', 'spain': 'Europe/Madrid',
  'russia': 'Europe/Moscow', 'poland': 'Europe/Warsaw',
  'belgium': 'Europe/Brussels', 'sweden': 'Europe/Stockholm',
  'denmark': 'Europe/Copenhagen', 'finland': 'Europe/Helsinki',
  'austria': 'Europe/Vienna', 'switzerland': 'Europe/Zurich',
  'portugal': 'Europe/Lisbon', 'greece': 'Europe/Athens',
  'romania': 'Europe/Bucharest', 'ukraine': 'Europe/Kiev',
  'czech republic': 'Europe/Prague', 'hungary': 'Europe/Budapest',
  // Americas
  'usa': 'America/New_York', 'united states': 'America/New_York',
  'us': 'America/New_York', 'canada': 'America/Toronto',
  'mexico': 'America/Mexico_City', 'brazil': 'America/Sao_Paulo',
  'argentina': 'America/Argentina/Buenos_Aires', 'colombia': 'America/Bogota',
  'venezuela': 'America/Caracas', 'chile': 'America/Santiago',
  'peru': 'America/Lima', 'ecuador': 'America/Guayaquil',
  // Asia Pacific
  'india': 'Asia/Kolkata', 'china': 'Asia/Shanghai',
  'singapore': 'Asia/Singapore', 'malaysia': 'Asia/Kuala_Lumpur',
  'indonesia': 'Asia/Jakarta', 'australia': 'Australia/Sydney',
  'japan': 'Asia/Tokyo', 'south korea': 'Asia/Seoul',
  'korea': 'Asia/Seoul', 'thailand': 'Asia/Bangkok',
  'vietnam': 'Asia/Ho_Chi_Minh', 'philippines': 'Asia/Manila',
  'pakistan': 'Asia/Karachi', 'bangladesh': 'Asia/Dhaka',
  'myanmar': 'Asia/Rangoon', 'cambodia': 'Asia/Phnom_Penh',
  'new zealand': 'Pacific/Auckland',
  // Africa
  'nigeria': 'Africa/Lagos', 'south africa': 'Africa/Johannesburg',
  'angola': 'Africa/Luanda', 'ghana': 'Africa/Accra',
  'kenya': 'Africa/Nairobi', 'tanzania': 'Africa/Dar_es_Salaam',
  'mozambique': 'Africa/Maputo', 'algeria': 'Africa/Algiers',
  'libya': 'Africa/Tripoli', 'morocco': 'Africa/Casablanca',
  'ethiopia': 'Africa/Addis_Ababa', 'cameroon': 'Africa/Douala',
  'senegal': 'Africa/Dakar', 'ivory coast': 'Africa/Abidjan',
  'sudan': 'Africa/Khartoum', 'congo': 'Africa/Kinshasa',
  'gabon': 'Africa/Libreville', 'equatorial guinea': 'Africa/Malabo',
  'chad': 'Africa/Ndjamena',
};

export function getTimezone(country: string): string {
  if (!country) return 'UTC';
  const key = country.toLowerCase().trim();
  return COUNTRY_TZ[key] || 'UTC';
}

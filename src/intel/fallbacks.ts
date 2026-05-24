const FALLBACKS = [
  'managing the integrity of aging pipeline assets',
  'increasing regulatory requirements around inspection documentation',
  'scaling inspection operations across distributed infrastructure',
  'reducing unplanned downtime while maintaining pipeline safety standards',
  'transitioning from periodic to condition-based pipeline inspection',
  'ensuring data reliability across multi-vendor inspection campaigns',
  'demonstrating compliance with local pipeline safety regulations',
  'managing corrosion risk in older pipeline networks',
  'integrating inspection data with existing asset management systems',
  'reducing the cost-per-kilometre of integrity assessments',
];

/**
 * Returns a rotating fallback pain point based on the company name.
 * Same company always gets the same fallback (consistent across runs).
 */
export function getFallbackChallenge(company: string): string {
  let hash = 0;
  for (let i = 0; i < company.length; i++) {
    hash = (hash * 31 + company.charCodeAt(i)) >>> 0;
  }
  return FALLBACKS[hash % FALLBACKS.length];
}

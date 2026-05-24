import { ExcelManager, CompanyIntel } from '../data/excelManager';
import { settings } from '../config/settings';

const today = () => new Date().toISOString().split('T')[0];

export function isIntelFresh(intel: CompanyIntel): boolean {
  if (!intel.lastUpdated) return false;
  const updated = new Date(intel.lastUpdated);
  const ageMs = Date.now() - updated.getTime();
  const ageDays = ageMs / (1000 * 60 * 60 * 24);
  return ageDays < settings.intel.maxAgeDays;
}

export function buildIntelRecord(
  company: string,
  industry: string,
  news: { headline: string; summary: string; sourceUrl: string; found: boolean },
  fallbackChallenge: string
): CompanyIntel {
  return {
    company,
    industry: industry || '',
    recentNews: news.found ? news.headline : 'No recent pipeline-related news found',
    summary: news.summary || '',
    keyChallenge: fallbackChallenge,
    sourceUrl: news.sourceUrl || '',
    lastUpdated: today(),
  };
}

export function resolveChallenge(excel: ExcelManager, company: string, fallback: string): string {
  const intel = excel.getIntel(company);
  if (!intel) return fallback;
  return intel.keyChallenge || intel.recentNews || fallback;
}

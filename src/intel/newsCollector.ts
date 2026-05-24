import fetch from 'node-fetch';
import { settings } from '../config/settings';
import { logger } from '../utils/logger';

export interface NewsResult {
  headline: string;
  summary: string;
  sourceUrl: string;
  found: boolean;
}

const SEARCH_QUERIES = (company: string) => [
  `"${company}" pipeline project 2025 2026`,
  `"${company}" inspection contract`,
  `"${company}" infrastructure expansion`,
  `"${company}" oil gas news`,
  `"${company}" energy project award`,
];

const RELEVANT_KEYWORDS = [
  'pipeline', 'inspection', 'infrastructure', 'expansion', 'contract',
  'project', 'award', 'integrity', 'oil', 'gas', 'energy', 'offshore',
  'onshore', 'refinery', 'facility', 'maintenance',
];

function isRelevant(text: string): boolean {
  const t = text.toLowerCase();
  return RELEVANT_KEYWORDS.some(kw => t.includes(kw));
}

// ─── Bing News API ────────────────────────────────────────────────────────────

async function searchBing(query: string): Promise<NewsResult | null> {
  if (!settings.intel.bingApiKey) return null;

  const url = `https://api.bing.microsoft.com/v7.0/news/search?q=${encodeURIComponent(query)}&count=5&freshness=Month&mkt=en-US`;

  try {
    const res = await fetch(url, {
      headers: { 'Ocp-Apim-Subscription-Key': settings.intel.bingApiKey },
    });
    if (!res.ok) return null;

    const data = await res.json() as any;
    const articles: any[] = data.value || [];

    for (const article of articles) {
      const text = `${article.name || ''} ${article.description || ''}`;
      if (isRelevant(text)) {
        return {
          headline: article.name || '',
          summary: article.description || '',
          sourceUrl: article.url || '',
          found: true,
        };
      }
    }
  } catch (err) {
    logger.warn(`Bing search failed for "${query}": ${err}`);
  }

  return null;
}

// ─── Google RSS ───────────────────────────────────────────────────────────────

async function searchGoogleRss(query: string): Promise<NewsResult | null> {
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=en-US&gl=US&ceid=US:en`;

  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; NewsBot/1.0)' },
    });
    if (!res.ok) return null;

    const xml = await res.text();

    // Extract items from RSS XML using regex (avoids xml parser dependency)
    const itemRegex = /<item>([\s\S]*?)<\/item>/g;
    let match: RegExpExecArray | null;

    while ((match = itemRegex.exec(xml)) !== null) {
      const item = match[1];
      const title = (/<title><!\[CDATA\[(.*?)\]\]><\/title>/.exec(item) || /<title>(.*?)<\/title>/.exec(item))?.[1] || '';
      const desc = (/<description><!\[CDATA\[(.*?)\]\]><\/description>/.exec(item) || /<description>(.*?)<\/description>/.exec(item))?.[1] || '';
      const link = (/<link>(.*?)<\/link>/.exec(item) || [])[1] || '';
      const pubDate = (/<pubDate>(.*?)<\/pubDate>/.exec(item) || [])[1] || '';

      // Check date freshness (within 6 months)
      if (pubDate) {
        const pub = new Date(pubDate);
        const sixMonthsAgo = new Date();
        sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
        if (pub < sixMonthsAgo) continue;
      }

      const text = `${title} ${desc}`;
      if (isRelevant(text)) {
        // Strip any HTML from description
        const cleanDesc = desc.replace(/<[^>]+>/g, '').trim().substring(0, 200);
        return {
          headline: title.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>'),
          summary: cleanDesc,
          sourceUrl: link,
          found: true,
        };
      }
    }
  } catch (err) {
    logger.warn(`Google RSS search failed for "${query}": ${err}`);
  }

  return null;
}

// ─── Main collector ───────────────────────────────────────────────────────────

export async function collectCompanyNews(company: string): Promise<NewsResult> {
  const method = settings.intel.searchMethod;
  if (method === 'manual') {
    return { headline: '', summary: '', sourceUrl: '', found: false };
  }

  const searchFn = method === 'bing' ? searchBing : searchGoogleRss;
  const queries = SEARCH_QUERIES(company);

  for (const query of queries) {
    const result = await searchFn(query);
    if (result) return result;
    await new Promise(r => setTimeout(r, 300)); // small delay between retries
  }

  return { headline: '', summary: '', sourceUrl: '', found: false };
}

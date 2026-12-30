import { describe, expect, it, vi } from 'vitest';
import type { SearchFilters } from '@/types/artifact';

vi.mock('@/lib/api/cleveland', () => ({
  searchCleveland: vi.fn(async () => ({ data: [], info: { total: totals.shift() ?? 0 } })),
}));
const totals: number[] = [];

import { combineResults, prepareSearch, searchSource } from '@/lib/api/search';
import { looksLikeResultsPage, scrapableMuseumFor, SCRAPABLE_MUSEUMS } from '@/lib/constants';
import { normalizeScrapeResult } from '@/lib/normalizers/scrape';
import { normalizePrincetonObject } from '@/lib/normalizers/princeton';

const filters = (over: Partial<SearchFilters>): SearchFilters => ({
  query: 'sword', sources: ['cleveland'], timePeriod: null, category: null, region: null, hasImage: true, sort: 'relevance', literal: false, ...over,
} as SearchFilters);

describe('search', () => {
  it('sets region page counts by the place with the most results', async () => {
    totals.push(36, 3, 2);
    const out = await searchSource(prepareSearch(filters({ region: 'german-lands' })), 'cleveland', 1, 15);
    expect(out.error).toBeUndefined();
    expect(out.result!.totalResults).toBe(108);
  });

  it('keeps exclusions in a spelling suggestion, and waits for every museum', () => {
    const prep = prepareSearch(filters({ query: '15th century salet -replica' }));
    expect(combineResults(prep, [], [], ['cleveland']).didYouMean).toBeNull();
    const done = combineResults(prep, [], []);
    expect(done.didYouMean).toBe('sallet -replica');
    expect(done.interpretation.dateRange?.startYear).toBe(1401);
  });
});

describe('scraping', () => {
  it('takes object pages, not results pages or other sites', () => {
    for (const m of SCRAPABLE_MUSEUMS) {
      expect(scrapableMuseumFor(m.example)?.name).toBe(m.name);
      expect(looksLikeResultsPage(m.example)).toBe(false);
      expect(looksLikeResultsPage(`${m.searchUrl}sword`)).toBe(true);
    }
    expect(scrapableMuseumFor('https://example.org/x')).toBeNull();
  });

  it('dates the piece and gives one page one id', () => {
    const md = '**Date**: 1480-1500\n';
    const meta = { title: 'Sallet', description: '' };
    const a = normalizeScrapeResult(md, 'https://www.britishmuseum.org/collection/object/H_1', meta);
    expect([a.dateEarliest, a.dateLatest]).toEqual([1480, 1500]);
    expect(normalizeScrapeResult(md, 'https://www.britishmuseum.org/collection/object/H_1#x', meta).id).toBe(a.id);
  });
});

describe('Princeton records', () => {
  const raw = {
    objectid: 5, objectnumber: 'y1', title: 'Helmet', displaydate: '16th century', datebegin: 0, dateend: 0,
    culture: null, period: null, classification: null, department: null, medium: null, dimensions: null,
    maker: null, creditline: null, places: [], images: ['https://media/x'], label: null,
  };
  it('reads the date text when the years are blank', () => {
    const a = normalizePrincetonObject(raw);
    expect([a.dateEarliest, a.dateLatest]).toEqual([1501, 1600]);
    expect(a.primaryImageSmall).toBe('https://media/x/full/!400,400/0/default.jpg');
  });
});

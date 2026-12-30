import { describe, expect, it } from 'vitest';
import type { NormalizedArtifact } from '@/types/artifact';
import type { Impression, SavedArtifact } from '@/types/collection';
import { guessKitSlot } from '@/lib/search/categories';
import { buildCitation, evidenceOf, impressionToMarkdown, kitGaps } from '@/lib/citation';
import { csvCell, migrate } from '@/lib/storage';
import { periodSearchHref } from '@/lib/kitSearch';
import { paramsToSearch } from '@/lib/search/url';

function artifact(over: Partial<NormalizedArtifact> = {}): NormalizedArtifact {
  return {
    id: 'cleveland-1', sourceId: '1', source: 'cleveland', title: 'Object', date: '',
    dateEarliest: null, dateLatest: null, period: null, culture: null, classification: null,
    objectType: null, medium: null, dimensions: null, artist: null, artistBio: null,
    description: null, primaryImage: null, primaryImageSmall: null, additionalImages: [],
    department: null, gallery: null, country: null, region: null, creditLine: null,
    sourceUrl: 'https://example.org/1', isPublicDomain: true, ...over,
  };
}

const impression = (over: Partial<Impression> = {}): Impression => ({
  id: 'imp-1', name: 'Yorkist billman, 1471', description: '', startYear: 1471, endYear: 1471,
  region: null, artifactIds: [], createdAt: '', updatedAt: '', ...over,
});

describe('guessKitSlot', () => {
  const cleveland = { objectType: 'Arms and Armor', classification: 'Arms and Armor' };

  it('ignores Cleveland’s department-wide "Arms and Armor" type', () => {
    expect(guessKitSlot(artifact({ ...cleveland, title: 'Sword' }))).toBe('Weapons');
    expect(guessKitSlot(artifact({ ...cleveland, title: 'Helmet (Armet)' }))).toBe('Headwear & helmets');
  });

  it('falls back to the broad label when nothing else matches', () => {
    expect(guessKitSlot(artifact({ ...cleveland, title: 'Object 12' }))).toBe('Body armour');
  });

  it('still prefers a specific type over the title', () => {
    expect(guessKitSlot(artifact({ objectType: 'Painting', title: 'Man with a sword' }))).toBe('Pictorial evidence');
  });
});

describe('csvCell', () => {
  it('keeps negative (BCE) years numeric', () => {
    expect(csvCell(-500)).toBe('"-500"');
    expect(csvCell('-12.5')).toBe('"-12.5"');
  });
  it('still neutralises formulas', () => {
    expect(csvCell('-1+cmd')).toBe(`"'-1+cmd"`);
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
  });
});

describe('migrate (import validation)', () => {
  it('coerces malformed impressions and artifacts', () => {
    const out = migrate({
      artifacts: [{ ...artifact(), notes: 42, tags: 'x', dateEarliest: '1480', dateLatest: 1490 }],
      impressions: [{ id: 'i', startYear: '1471', endYear: 1471.5, artifactIds: ['a', 3, null], region: 'nowhere' }],
    })!;
    expect(out.artifacts[0]).toMatchObject({ notes: '42', tags: [], dateEarliest: null, dateLatest: 1490 });
    expect(out.impressions[0]).toMatchObject({
      name: 'Untitled impression', description: '', startYear: null, endYear: null,
      artifactIds: ['a'], region: null,
    });
    // Used to throw on the missing description.
    expect(() => impressionToMarkdown(out.impressions[0], out.artifacts as SavedArtifact[])).not.toThrow();
  });

  it('keeps a known region', () => {
    expect(migrate({ artifacts: [], impressions: [{ id: 'i', region: 'france' }] })!.impressions[0].region).toBe('france');
  });
});

describe('buildCitation', () => {
  it('keeps abbreviation stops and capitalises each part', () => {
    const c = buildCitation(
      artifact({ title: 'Sallet', date: '18th c.', culture: 'Italian', medium: 'steel', holder: 'The Cleveland Museum of Art', accessionNumber: '1916.1' }),
      new Date(2026, 11, 1)
    );
    expect(c).toBe(
      'Sallet, 18th c. Italian. Steel. The Cleveland Museum of Art, acc. no. 1916.1. https://example.org/1 (accessed 1 December 2026).'
    );
  });

  it('does not capitalise a date', () => {
    expect(buildCitation(artifact({ title: 'Bill', date: 'c. 1480' }))).toMatch(/^Bill, c\. 1480\. /);
  });
});

describe('periodSearchHref', () => {
  it('widens the years by the 25-year date-check tolerance', () => {
    const href = periodSearchHref(impression(), '');
    const { filters } = paramsToSearch(new URLSearchParams(href.slice(2)));
    expect(filters.timePeriod).toMatchObject({ startYear: 1446, endYear: 1496 });
  });

  it('sets the slot’s category and the impression’s region', () => {
    const href = periodSearchHref(impression({ region: 'british-isles' }), 'shoe', 'Footwear & legwear');
    const { filters } = paramsToSearch(new URLSearchParams(href.slice(2)));
    expect(filters).toMatchObject({ query: 'shoe', category: 'textiles', region: 'british-isles' });
  });
});

describe('evidence type and kit gaps', () => {
  const saved = (over: Partial<SavedArtifact> = {}): SavedArtifact => ({
    ...artifact(), savedAt: '', notes: '', tags: [], ...over,
  });

  it('guesses from the slot and keeps the user’s choice', () => {
    expect(evidenceOf(saved({ title: 'Sword' }))).toBe('original');
    expect(evidenceOf(saved({ objectType: 'Painting', title: 'Portrait' }))).toBe('picture');
    expect(evidenceOf(saved({ title: 'Sword', evidenceType: 'reconstruction' }))).toBe('reconstruction');
  });

  it('drops unknown evidence types on import', () => {
    const data = migrate({ artifacts: [saved({ evidenceType: 'rumour' as never })], impressions: [] });
    expect(data?.artifacts[0].evidenceType).toBeUndefined();
  });

  it('lists every empty kit area except other references', () => {
    const gaps = kitGaps([saved({ title: 'Sword' })]);
    expect(gaps).not.toContain('Weapons');
    expect(gaps).not.toContain('Other references');
    expect(gaps).toContain('Camp & domestic');
    expect(gaps).toHaveLength(8);
  });

  it('prints the evidence type and the gaps on the sheet', () => {
    const md = impressionToMarkdown(impression(), [saved({ title: 'Sword', evidenceType: 'reconstruction' })]);
    expect(md).toContain('Evidence: Later reconstruction or copy');
    expect(md).toContain('Not yet evidenced: Headwear & helmets');
  });
});

describe('opt-in museums', () => {
  it('leaves the Library of Congress out unless asked or searching pictures', async () => {
    const { sourcesForSlot } = await import('@/lib/kitSearch');
    expect(paramsToSearch(new URLSearchParams('q=sword')).filters.sources).not.toContain('loc');
    expect(paramsToSearch(new URLSearchParams('q=sword&src=loc')).filters.sources).toEqual(['loc']);
    expect(sourcesForSlot('Clothing')).not.toContain('loc');
    expect(sourcesForSlot('Pictorial evidence')).toContain('loc');
  });
});

describe('kit gap searches', () => {
  it('give every kit area a query, so each link runs a search', async () => {
    const { SLOT_QUERY } = await import('@/lib/kitSearch');
    const { KIT_SLOTS } = await import('@/lib/search/categories');
    for (const slot of KIT_SLOTS) {
      const href = periodSearchHref(impression(), SLOT_QUERY[slot], slot);
      expect(paramsToSearch(new URLSearchParams(href.split('?')[1])).filters.query.trim()).not.toBe('');
    }
  });
});

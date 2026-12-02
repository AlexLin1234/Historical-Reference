import type { NormalizedArtifact } from '@/types/artifact';
import type { WellcomeWork } from '@/lib/api/wellcome';
import { parseYearRange } from '@/lib/dates';
import { stripHtml } from '@/lib/utils';

const unbracket = (s: string) => s.replace(/[[\]<>]/g, '').trim();

/** Wellcome dates are catalogue text: "[between 1608 and 1612]", "1785?". */
export function wellcomeYears(label: string): { earliest: number; latest: number } | null {
  const between = /between\s+(\d{3,4})\s+and\s+(\d{3,4})/i.exec(label);
  if (between) {
    const [a, b] = [parseInt(between[1], 10), parseInt(between[2], 10)];
    return { earliest: Math.min(a, b), latest: Math.max(a, b) };
  }
  return parseYearRange(unbracket(label));
}

export function normalizeWellcomeWork(raw: WellcomeWork): NormalizedArtifact {
  const production = raw.production?.find((p) => p.dates?.length) ?? raw.production?.[0];
  const dateLabel = production?.dates?.[0]?.label ? unbracket(production.dates[0].label) : '';
  const years = dateLabel ? wellcomeYears(dateLabel) : null;
  const place = production?.places?.map((p) => unbracket(p.label)).filter(Boolean).join(', ') || null;
  const artist =
    raw.contributors?.find((c) => c.primary)?.agent.label ?? raw.contributors?.[0]?.agent.label ?? null;
  const genre = raw.genres?.[0]?.label ?? null;
  const thumb = raw.thumbnail?.url ?? null;
  const license = raw.thumbnail?.license?.id;

  return {
    id: `wellcome-${raw.id}`,
    sourceId: raw.id,
    source: 'wellcome',
    title: raw.title || 'Untitled',
    date: dateLabel,
    dateEarliest: years?.earliest ?? null,
    dateLatest: years?.latest ?? null,
    period: null,
    culture: null,
    classification: raw.workType?.label ?? null,
    objectType: genre,
    medium: raw.physicalDescription || null,
    dimensions: null,
    artist,
    artistBio: null,
    description: raw.description ? stripHtml(raw.description).trim() : null,
    // IIIF: the search thumbnail is 300px wide; ask the same image at 1200.
    primaryImage: thumb ? thumb.replace('/full/300,/', '/full/!1200,1200/') : null,
    primaryImageSmall: thumb,
    additionalImages: [],
    department: null,
    gallery: null,
    country: place,
    region: null,
    creditLine: null,
    sourceUrl: `https://wellcomecollection.org/works/${raw.id}`,
    isPublicDomain: license === 'pdm' || license === 'cc-0',
    accessionNumber: raw.referenceNumber || null,
  };
}

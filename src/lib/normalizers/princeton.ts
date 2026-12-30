import type { NormalizedArtifact } from '@/types/artifact';
import type { PrincetonObject } from '@/lib/api/princeton';
import { parseYearRange } from '@/lib/dates';

const iiif = (base: string, size: number) => `${base}/full/!${size},${size}/0/default.jpg`;

export function normalizePrincetonObject(raw: PrincetonObject): NormalizedArtifact {
  // datebegin/dateend are 0 when the museum has no date.
  const known = raw.datebegin !== null && raw.dateend !== null && !(raw.datebegin === 0 && raw.dateend === 0);
  const parsed = known ? null : parseYearRange(raw.displaydate);
  const images = raw.images ?? [];
  const place = raw.places?.[0] ?? null;
  return {
    id: `princeton-${raw.objectid}`,
    sourceId: String(raw.objectid),
    source: 'princeton',
    title: raw.title || 'Untitled',
    date: raw.displaydate || '',
    dateEarliest: known ? raw.datebegin : parsed?.earliest ?? null,
    dateLatest: known ? raw.dateend : parsed?.latest ?? null,
    period: raw.period,
    culture: raw.culture,
    classification: raw.classification,
    objectType: raw.classification,
    medium: raw.medium,
    dimensions: raw.dimensions,
    artist: raw.maker,
    artistBio: null,
    description: raw.label,
    primaryImage: images[0] ? iiif(images[0], 1600) : null,
    primaryImageSmall: images[0] ? iiif(images[0], 400) : null,
    additionalImages: images.slice(1).map((b) => iiif(b, 1600)),
    department: raw.department,
    gallery: null,
    country: place,
    region: raw.places?.slice(1).join('; ') || null,
    creditLine: raw.creditline,
    sourceUrl: `https://artmuseum.princeton.edu/art/collections/objects/${raw.objectid}`,
    isPublicDomain: false,
    accessionNumber: raw.objectnumber,
  };
}

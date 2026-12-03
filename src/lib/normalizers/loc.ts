import type { NormalizedArtifact } from '@/types/artifact';
import type { LocItem } from '@/lib/api/loc';
import { wellcomeYears } from '@/lib/normalizers/wellcome';

const first = (v: string | string[] | undefined): string | null =>
  (Array.isArray(v) ? v[0] : v)?.trim() || null;

/** The item id from a loc.gov URL: "http://www.loc.gov/item/2011647954/" → "2011647954". */
export function locItemId(raw: LocItem): string | null {
  const url = raw.id ?? raw.url ?? '';
  return /(?:\/item\/|lccn\.loc\.gov\/)([\w.-]{1,60})\/?$/.exec(url)?.[1] ?? null;
}

/**
 * loc.gov image lists run small to large; IIIF thumbnails are sized by a
 * percentage ("pct:12.5"), which is raised for the full view.
 */
function images(urls: string[] | undefined): { small: string | null; large: string | null } {
  const list = (urls ?? [])
    .map((u) => u.split('#')[0].replace(/^\/\//, 'https://').replace(/^http:/, 'https:'))
    .filter((u) => /^https:\/\//.test(u) && !u.endsWith('.gif'));
  if (list.length === 0) return { small: null, large: null };
  const small = list[0];
  const iiif = /\/full\/pct:[\d.]+\//.test(small) ? small.replace(/\/full\/pct:[\d.]+\//, '/full/pct:50/') : null;
  return { small, large: iiif ?? list[list.length - 1] };
}

export function normalizeLocItem(raw: LocItem): NormalizedArtifact {
  const id = locItemId(raw) ?? '';
  // "[Wheeling, W. Va.] : [Partridge's Gallery], [between 1861 and 1865]" is
  // more exact than the sortable `date` (often just the first year).
  const published = first(raw.created_published) ?? first(raw.item?.created_published);
  const years =
    (published && wellcomeYears(published.split(':').pop()!.replace(/[[\]]/g, ''))) ||
    (raw.date ? wellcomeYears(raw.date.slice(0, 4)) : null);
  const { small, large } = images(raw.image_url);
  const rights = first(raw.rights_advisory) ?? first(raw.item?.rights_advisory);
  const artist = first(raw.contributor_names) ?? raw.item?.contributors?.[0] ?? first(raw.contributor);

  return {
    id: `loc-${id}`,
    sourceId: id,
    source: 'loc',
    title: raw.title?.trim() || 'Untitled',
    date: years ? (years.earliest === years.latest ? String(years.earliest) : `${years.earliest}–${years.latest}`) : '',
    dateEarliest: years?.earliest ?? null,
    dateLatest: years?.latest ?? null,
    period: null,
    culture: null,
    classification: first(raw.original_format),
    objectType: first(raw.original_format),
    medium: first(raw.medium) ?? first(raw.item?.medium),
    dimensions: null,
    artist: artist ? artist.replace(/,\s*(photographer|artist|engraver|lithographer)\.?$/i, '') : null,
    artistBio: null,
    description: first(raw.summary) ?? first(raw.description),
    primaryImage: large,
    primaryImageSmall: small,
    additionalImages: [],
    department: null,
    gallery: null,
    country: first(raw.location),
    region: null,
    creditLine: rights,
    sourceUrl: `https://www.loc.gov/item/${id}/`,
    isPublicDomain: !!rights && /no known restrictions/i.test(rights),
    accessionNumber: first(raw.call_number) ?? first(raw.item?.call_number),
  };
}

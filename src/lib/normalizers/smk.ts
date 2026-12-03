import type { NormalizedArtifact } from '@/types/artifact';
import type { SmkItem } from '@/lib/api/smk';
import { englishObjectName } from '@/lib/search/translate';

/** Year from an ISO timestamp, BCE included ("-000500-01-01T…" → -500). */
function isoYear(iso: string | undefined): number | null {
  const m = iso ? /^(-?)0*(\d+)-/.exec(iso) : null;
  return m ? (m[1] ? -1 : 1) * parseInt(m[2], 10) : null;
}

function dimensions(item: SmkItem): string | null {
  const parts = (item.dimensions ?? [])
    .filter((d) => d.value && d.type)
    .map((d) => `${d.type} ${d.value}${d.unit ? ` ${d.unit}` : ''}`);
  return parts.length ? [...new Set(parts)].join(', ') : item.dimensions?.[0]?.notes ?? null;
}

export function normalizeSmkItem(raw: SmkItem): NormalizedArtifact {
  // SMK lists a Danish title and usually an English one without a language.
  const titles = raw.titles ?? [];
  const title = (titles.find((t) => !t.language || /engelsk|english/i.test(t.language)) ?? titles[0])?.title;
  const date = raw.production_date?.[0];
  const creator = raw.production?.[0];
  const born = isoYear(creator?.creator_date_of_birth);
  const died = isoYear(creator?.creator_date_of_death);
  const objectName = raw.object_names?.[0]?.name ?? null;

  return {
    id: `smk-${raw.object_number}`,
    sourceId: raw.object_number,
    source: 'smk',
    title: title || objectName || 'Untitled',
    date: date?.period || '',
    dateEarliest: isoYear(date?.start),
    dateLatest: isoYear(date?.end),
    period: null,
    culture: creator?.creator_nationality || null,
    classification: objectName,
    objectType: englishObjectName(objectName) ?? objectName,
    medium: [...(raw.techniques ?? []), ...(raw.materials ?? [])].join(', ') || null,
    dimensions: dimensions(raw),
    artist: raw.artist?.[0] || creator?.creator || null,
    artistBio: born !== null ? `${born}–${died ?? ''}` : null,
    description: raw.content_description?.join(' ') || null,
    primaryImage: raw.image_native || raw.image_thumbnail || null,
    primaryImageSmall: raw.image_thumbnail || raw.image_native || null,
    additionalImages: [],
    department: raw.responsible_department || null,
    gallery: null,
    country: null,
    region: null,
    creditLine: raw.credit_line?.join(' ') || null,
    sourceUrl: raw.frontend_url || `https://open.smk.dk/artwork/image/${encodeURIComponent(raw.object_number)}`,
    isPublicDomain: raw.public_domain === true,
    accessionNumber: raw.object_number,
  };
}

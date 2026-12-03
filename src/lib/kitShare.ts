import type { Impression, SavedArtifact } from '@/types/collection';
import { migrate } from '@/lib/storage';
import { getShortKitLink } from '@/lib/api/kitLinks';

/**
 * Shareable kit links.
 *
 * The whole kit (the impression, a compact copy of each piece and the
 * sharer's notes) is compressed into the link's #fragment. Browsers never
 * send the fragment to the server, so a kit needs no account or database,
 * nothing is stored anywhere, and the link keeps working as long as the
 * site does. The recipient sees a read-only sheet and can save a copy.
 */

export const SHARE_PATH = '/kits/shared';
const VERSION = 1;

/** Fields a documentation sheet needs; the rest is fetched on the detail page. */
const KEEP = [
  'id', 'sourceId', 'source', 'title', 'date', 'dateEarliest', 'dateLatest', 'culture',
  'classification', 'objectType', 'medium', 'dimensions', 'artist', 'primaryImageSmall',
  'country', 'sourceUrl', 'isPublicDomain', 'accessionNumber', 'holder', 'notes', 'kitSlot', 'evidenceType',
] as const;

export interface SharedKit {
  impression: Impression;
  artifacts: SavedArtifact[];
}

function compact(a: SavedArtifact): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const k of KEEP) {
    const v = a[k as keyof SavedArtifact];
    if (v !== null && v !== undefined && v !== '' && v !== false) out[k] = v;
  }
  return out;
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(text: string): Uint8Array {
  const b64 = text.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

/**
 * Run bytes through a (de)compression stream, stopping as soon as the output
 * passes `limit`: a small crafted link could otherwise expand to hundreds of
 * megabytes before any size check ran, and freeze the tab. Null when over.
 */
async function pipe(
  bytes: Uint8Array,
  stream: CompressionStream | DecompressionStream,
  limit = Infinity
): Promise<Uint8Array | null> {
  const reader = new Blob([bytes as BlobPart]).stream().pipeThrough(stream).getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > limit) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
}

/** The #fragment payload for a kit (without the leading "#"). */
export async function encodeKit(impression: Impression, artifacts: SavedArtifact[]): Promise<string> {
  const payload = {
    v: VERSION,
    i: {
      name: impression.name,
      description: impression.description,
      startYear: impression.startYear,
      endYear: impression.endYear,
      region: impression.region ?? null,
    },
    a: artifacts.map(compact),
  };
  const json = new TextEncoder().encode(JSON.stringify(payload));
  return `k=${toBase64Url((await pipe(json, new CompressionStream('deflate-raw')))!)}`;
}

/** Fields left out of links, so shared records still have the full shape. */
const EMPTY_FIELDS: Omit<SavedArtifact, 'id' | 'sourceId' | 'source' | 'title' | 'sourceUrl'> = {
  date: '', dateEarliest: null, dateLatest: null, period: null, culture: null,
  classification: null, objectType: null, medium: null, dimensions: null, artist: null,
  artistBio: null, description: null, primaryImage: null, primaryImageSmall: null,
  additionalImages: [], department: null, gallery: null, country: null, region: null,
  creditLine: null, isPublicDomain: false, accessionNumber: null, holder: null,
  savedAt: '', notes: '', tags: [],
};

/** Largest payload accepted when opening a link, compressed and expanded. */
const MAX_ENCODED = 200_000;
const MAX_JSON = 2_000_000;

/** Read a kit from a link's #fragment; null when it is missing or damaged. */
export async function decodeKit(fragment: string): Promise<SharedKit | null> {
  const data = new URLSearchParams(fragment.replace(/^#/, '')).get('k');
  if (!data || data.length > MAX_ENCODED || !/^[\w-]+$/.test(data)) return null;
  try {
    const bytes = await pipe(fromBase64Url(data), new DecompressionStream('deflate-raw'), MAX_JSON);
    if (!bytes) return null;
    const payload = JSON.parse(new TextDecoder().decode(bytes));
    if (!payload || payload.v !== VERSION || !Array.isArray(payload.a)) return null;

    // Same clean-up as an imported file: strings, whole-number years and
    // web-only links, whatever the link was made to contain.
    const artifacts = (payload.a as Partial<SavedArtifact>[]).slice(0, 500).map((a) => ({
      ...EMPTY_FIELDS,
      ...a,
      primaryImage: a?.primaryImageSmall ?? null,
    }));
    const cleaned = migrate({
      artifacts,
      impressions: [{ ...payload.i, id: 'shared', artifactIds: artifacts.map((a) => a?.id) }],
    });
    const impression = cleaned?.impressions[0];
    if (!cleaned || !impression) return null;
    const usable = cleaned.artifacts.filter((a) => a.sourceUrl !== '' && typeof a.source === 'string');
    return {
      impression: { ...impression, artifactIds: usable.map((a) => a.id) },
      artifacts: usable,
    };
  } catch {
    return null;
  }
}

/** Above this many characters some chat apps and email clients cut links off. */
export const LONG_LINK = 8000;

/**
 * Read a kit from either kind of link: `#k=…` carries the kit itself,
 * `#s=…` is a short link whose kit is fetched from the server.
 */
export async function loadKitLink(fragment: string): Promise<SharedKit | null> {
  const id = new URLSearchParams(fragment.replace(/^#/, '')).get('s');
  if (id === null) return decodeKit(fragment);
  if (!/^[A-Za-z0-9]{12}$/.test(id)) return null;
  try {
    return await decodeKit(`k=${await getShortKitLink(id)}`);
  } catch {
    return null;
  }
}

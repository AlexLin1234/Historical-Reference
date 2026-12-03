import type { NormalizedArtifact } from '@/types/artifact';
import { EVIDENCE_TYPES, type EvidenceType, type Impression, type SavedArtifact, type SessionCollection } from '@/types/collection';
import { getRegion } from '@/lib/search/regions';
import { MUSEUM_LABELS } from '@/lib/constants';

export const STORAGE_KEY = 'reenactors-reference-collection';
const SCHEMA_VERSION = 2;

function createEmptyCollection(): SessionCollection {
  const now = new Date().toISOString();
  return { version: SCHEMA_VERSION, artifacts: [], impressions: [], createdAt: now, updatedAt: now };
}

/** Stable empty value for server rendering and first paint. */
export const EMPTY_COLLECTION: SessionCollection = Object.freeze({
  version: SCHEMA_VERSION,
  artifacts: [],
  impressions: [],
  createdAt: '',
  updatedAt: '',
}) as SessionCollection;

const str = (v: unknown): string => (typeof v === 'string' ? v : v == null ? '' : String(v));
const year = (v: unknown): number | null => (Number.isInteger(v) ? (v as number) : null);
const strings = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];

/** Only web links survive an import or a shared link (no `javascript:` URLs). */
const webUrl = (v: unknown): string | null =>
  typeof v === 'string' && /^https?:\/\//i.test(v.trim()) ? v.trim() : null;

/** Optional text: strings kept, numbers stringified, anything else dropped. */
const optText = (v: unknown): string | null =>
  typeof v === 'string' ? v || null : typeof v === 'number' && Number.isFinite(v) ? String(v) : null;

const TEXT_FIELDS = [
  'period', 'culture', 'classification', 'objectType', 'medium', 'dimensions', 'artist',
  'artistBio', 'description', 'department', 'gallery', 'country', 'region', 'creditLine',
  'accessionNumber', 'holder',
] as const;

/** Records must name a source the app knows and an id within it. */
function isUsableArtifact(a: unknown): a is SavedArtifact {
  if (!a || typeof a !== 'object') return false;
  const r = a as Record<string, unknown>;
  return (
    typeof r.id === 'string' && r.id !== '' &&
    typeof r.source === 'string' && Object.hasOwn(MUSEUM_LABELS, r.source) &&
    (typeof r.sourceId === 'string' || typeof r.sourceId === 'number') && String(r.sourceId) !== ''
  );
}

function cleanArtifact(a: SavedArtifact): SavedArtifact {
  const text = Object.fromEntries(TEXT_FIELDS.map((k) => [k, optText(a[k as keyof SavedArtifact])]));
  return {
    ...a,
    ...text,
    sourceId: String(a.sourceId),
    title: str(a.title) || 'Untitled',
    date: str(a.date),
    sourceUrl: webUrl(a.sourceUrl) ?? '',
    primaryImage: webUrl(a.primaryImage),
    primaryImageSmall: webUrl(a.primaryImageSmall),
    additionalImages: strings(a.additionalImages).filter((u) => webUrl(u) !== null),
    notes: str(a.notes),
    tags: strings(a.tags),
    dateEarliest: year(a.dateEarliest),
    dateLatest: year(a.dateLatest),
    isPublicDomain: a.isPublicDomain === true,
    savedAt: str(a.savedAt),
    kitSlot: typeof a.kitSlot === 'string' ? a.kitSlot : undefined,
    evidenceType: EVIDENCE_TYPES.includes(a.evidenceType as EvidenceType) ? a.evidenceType : undefined,
  } as SavedArtifact;
}

function cleanImpression(i: Impression): Impression {
  const now = new Date().toISOString();
  return {
    id: i.id,
    name: str(i.name) || 'Untitled impression',
    description: str(i.description),
    startYear: year(i.startYear),
    endYear: year(i.endYear),
    region: typeof i.region === 'string' && getRegion(i.region) ? i.region : null,
    artifactIds: strings(i.artifactIds),
    createdAt: str(i.createdAt) || now,
    updatedAt: str(i.updatedAt) || now,
  };
}

/**
 * Bring older saved data forward instead of discarding the user's collection,
 * and coerce imported files into shape so a hand-edited or foreign export
 * cannot crash the kit pages.
 */
export function migrate(parsed: unknown): SessionCollection | null {
  if (!parsed || typeof parsed !== 'object') return null;
  const data = parsed as Partial<SessionCollection>;
  if (!Array.isArray(data.artifacts)) return null;
  const now = new Date().toISOString();
  return {
    version: SCHEMA_VERSION,
    artifacts: (data.artifacts as unknown[]).filter(isUsableArtifact).map(cleanArtifact),
    impressions: Array.isArray(data.impressions)
      ? data.impressions
          .filter((i) => i && typeof i === 'object' && typeof i.id === 'string')
          .map(cleanImpression)
      : [],
    createdAt: str(data.createdAt) || now,
    updatedAt: str(data.updatedAt) || now,
  };
}

// ── In-memory store (single source of truth for every component) ─────────────

let cache: SessionCollection | null = null;
const listeners = new Set<() => void>();

function read(): SessionCollection {
  if (typeof window === 'undefined') return EMPTY_COLLECTION;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyCollection();
    return migrate(JSON.parse(raw)) ?? createEmptyCollection();
  } catch {
    return createEmptyCollection();
  }
}

export function getCollection(): SessionCollection {
  if (typeof window === 'undefined') return EMPTY_COLLECTION;
  if (!cache) cache = read();
  return cache;
}

function emit() {
  for (const listener of listeners) listener();
}

/** Subscribe to collection changes (this tab and other tabs). */
export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === STORAGE_KEY) {
      cache = null;
      listener();
    }
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

/** Apply an immutable update, persist it and notify subscribers. */
function update(fn: (c: SessionCollection) => SessionCollection): void {
  const next = { ...fn(getCollection()), updatedAt: new Date().toISOString() };
  cache = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Quota exceeded or storage disabled: keep working from memory.
  }
  emit();
}

function newId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

// ── Artifacts ────────────────────────────────────────────────────────────────

export function saveArtifact(artifact: NormalizedArtifact, notes = '', tags: string[] = []): void {
  update((c) => {
    if (c.artifacts.some((a) => a.id === artifact.id)) return c;
    const saved: SavedArtifact = { ...artifact, savedAt: new Date().toISOString(), notes, tags };
    return { ...c, artifacts: [...c.artifacts, saved] };
  });
}

export function removeArtifact(artifactId: string): void {
  update((c) => ({
    ...c,
    artifacts: c.artifacts.filter((a) => a.id !== artifactId),
    impressions: c.impressions.map((i) =>
      i.artifactIds.includes(artifactId)
        ? { ...i, artifactIds: i.artifactIds.filter((id) => id !== artifactId) }
        : i
    ),
  }));
}

export function updateSavedArtifact(
  artifactId: string,
  patch: Partial<Pick<SavedArtifact, 'notes' | 'tags' | 'kitSlot' | 'evidenceType'>>
): void {
  update((c) => ({
    ...c,
    artifacts: c.artifacts.map((a) => (a.id === artifactId ? { ...a, ...patch } : a)),
  }));
}

/** Refresh a saved copy with a fuller record (e.g. after opening its detail page). */
export function refreshSavedArtifact(artifact: NormalizedArtifact): void {
  const existing = getCollection().artifacts.find((a) => a.id === artifact.id);
  if (!existing) return;
  const merged: SavedArtifact = { ...existing };
  let changed = false;
  for (const [key, value] of Object.entries(artifact) as [keyof NormalizedArtifact, unknown][]) {
    const empty = value === null || value === '' || (Array.isArray(value) && value.length === 0);
    if (empty) continue;
    if (JSON.stringify(existing[key]) !== JSON.stringify(value)) {
      (merged as unknown as Record<string, unknown>)[key] = value;
      changed = true;
    }
  }
  if (changed) {
    update((c) => ({
      ...c,
      artifacts: c.artifacts.map((a) => (a.id === artifact.id ? merged : a)),
    }));
  }
}

export function isArtifactSaved(artifactId: string): boolean {
  return getCollection().artifacts.some((a) => a.id === artifactId);
}

export function clearCollection(): void {
  update(() => createEmptyCollection());
}

// ── Impressions ──────────────────────────────────────────────────────────────

export function createImpression(
  input: Pick<Impression, 'name' | 'description' | 'startYear' | 'endYear'> & { region?: string | null }
): Impression {
  const now = new Date().toISOString();
  const impression: Impression = {
    ...input,
    region: input.region ?? null,
    id: newId('imp'),
    artifactIds: [],
    createdAt: now,
    updatedAt: now,
  };
  update((c) => ({ ...c, impressions: [...c.impressions, impression] }));
  return impression;
}

export function updateImpression(
  id: string,
  patch: Partial<Pick<Impression, 'name' | 'description' | 'startYear' | 'endYear' | 'region'>>
): void {
  update((c) => ({
    ...c,
    impressions: c.impressions.map((i) =>
      i.id === id ? { ...i, ...patch, updatedAt: new Date().toISOString() } : i
    ),
  }));
}

export function deleteImpression(id: string): void {
  update((c) => ({ ...c, impressions: c.impressions.filter((i) => i.id !== id) }));
}

export function setArtifactInImpression(
  impressionId: string,
  artifactId: string,
  included: boolean
): void {
  update((c) => ({
    ...c,
    impressions: c.impressions.map((i) => {
      if (i.id !== impressionId) return i;
      const has = i.artifactIds.includes(artifactId);
      if (included === has) return i;
      return {
        ...i,
        artifactIds: included
          ? [...i.artifactIds, artifactId]
          : i.artifactIds.filter((x) => x !== artifactId),
        updatedAt: new Date().toISOString(),
      };
    }),
  }));
}

// ── Import / export ──────────────────────────────────────────────────────────

export function exportCollectionAsJSON(): string {
  const { artifacts, impressions } = getCollection();
  return JSON.stringify({ version: SCHEMA_VERSION, artifacts, impressions }, null, 2);
}

/**
 * Merge a previously exported JSON file into the collection. Accepts both the
 * current format and the older bare array of artifacts. Returns counts added.
 */
export function importCollectionFromJSON(json: string): { artifacts: number; impressions: number } {
  const parsed: unknown = JSON.parse(json);
  const incoming = migrate(Array.isArray(parsed) ? { artifacts: parsed } : parsed);
  if (!incoming) throw new Error('This file is not a Reenactor’s Reference export.');

  let addedArtifacts = 0;
  let addedImpressions = 0;
  update((c) => {
    const haveArtifacts = new Set(c.artifacts.map((a) => a.id));
    const haveImpressions = new Set(c.impressions.map((i) => i.id));
    const artifacts = incoming.artifacts.filter(
      (a) => a.sourceUrl !== '' && !haveArtifacts.has(a.id)
    );
    const impressions = incoming.impressions.filter(
      (i) => !haveImpressions.has(i.id)
    );
    addedArtifacts = artifacts.length;
    addedImpressions = impressions.length;
    return {
      ...c,
      artifacts: [...c.artifacts, ...artifacts],
      impressions: [...c.impressions, ...impressions],
    };
  });
  return { artifacts: addedArtifacts, impressions: addedImpressions };
}

/**
 * Save a kit someone shared as a new impression of your own. Pieces you have
 * already saved keep your copy and notes; new ones are added with the
 * sharer's notes. Returns the new impression's id.
 */
export function saveSharedKit(kit: { impression: Impression; artifacts: SavedArtifact[] }): string {
  const now = new Date().toISOString();
  const id = newId('imp');
  update((c) => {
    const have = new Set(c.artifacts.map((a) => a.id));
    const added = kit.artifacts
      .filter((a) => a.sourceUrl !== '' && !have.has(a.id))
      .map((a) => ({ ...a, savedAt: now }));
    const impression: Impression = {
      ...kit.impression,
      id,
      artifactIds: kit.artifacts.map((a) => a.id).filter((x) => have.has(x) || added.some((a) => a.id === x)),
      createdAt: now,
      updatedAt: now,
    };
    return { ...c, artifacts: [...c.artifacts, ...added], impressions: [...c.impressions, impression] };
  });
  return id;
}

export function csvCell(value: unknown): string {
  let text = value == null ? '' : Array.isArray(value) ? value.join('; ') : String(value);
  // Neutralise spreadsheet formula injection from scraped / third-party text,
  // but leave plain numbers alone so BCE years (-500) stay numeric.
  if (/^[=+\-@\t\r]/.test(text) && !/^-?\d+(\.\d+)?$/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export function exportCollectionAsCSV(): string {
  const { artifacts } = getCollection();
  if (artifacts.length === 0) return '';

  const headers: (keyof SavedArtifact)[] = [
    'title', 'date', 'dateEarliest', 'dateLatest', 'artist', 'culture', 'classification',
    'medium', 'dimensions', 'accessionNumber', 'source', 'sourceUrl', 'notes', 'tags',
  ];
  const rows = artifacts.map((a) => headers.map((h) => csvCell(a[h])).join(','));
  // BOM so Excel opens the UTF-8 file with accents intact.
  return '﻿' + [headers.join(','), ...rows].join('\r\n');
}

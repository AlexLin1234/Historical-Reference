import type { NormalizedArtifact } from './artifact';

/**
 * What kind of evidence a piece is for a kit: a surviving original, a
 * picture made at the time, or a later reconstruction or copy.
 */
export const EVIDENCE_TYPES = ['original', 'picture', 'reconstruction'] as const;
export type EvidenceType = (typeof EVIDENCE_TYPES)[number];

export const EVIDENCE_LABELS: Record<EvidenceType, string> = {
  original: 'Surviving original',
  picture: 'Contemporary picture',
  reconstruction: 'Later reconstruction or copy',
};

export interface SavedArtifact extends NormalizedArtifact {
  savedAt: string;
  notes: string;
  tags: string[];
  /** Manual override of the kit category used on documentation sheets. */
  kitSlot?: string;
  /** Set by the user; when absent it is guessed from the kit slot. */
  evidenceType?: EvidenceType;
}

/**
 * An "impression" is a reenactment persona / kit: a named portrayal with a
 * target date range, backed by the museum pieces that document it.
 */
/** Per-kit details of a piece: the same sword can serve two kits differently. */
export type KitPiece = Partial<Pick<SavedArtifact, 'notes' | 'kitSlot' | 'evidenceType'>>;

export interface Impression {
  id: string;
  name: string;
  description: string;
  startYear: number | null;
  endYear: number | null;
  /** Region id from `src/lib/search/regions.ts`, used to narrow kit searches. */
  region?: string | null;
  artifactIds: string[];
  /**
   * What this kit says about each piece, by artifact id. Anything not set
   * here falls back to the saved piece's own value.
   */
  pieces?: Record<string, KitPiece>;
  createdAt: string;
  updatedAt: string;
}

export interface SessionCollection {
  version: number;
  artifacts: SavedArtifact[];
  impressions: Impression[];
  createdAt: string;
  updatedAt: string;
}

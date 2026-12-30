import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { NormalizedArtifact } from '@/types/artifact';

const piece = { id: 'met-1', sourceId: '1', source: 'met', title: 'Sword', date: '', sourceUrl: 'https://x.org/1' } as NormalizedArtifact;
let full = false;

/** A fresh store on a fake localStorage. */
async function load() {
  vi.resetModules();
  const data = new Map<string, string>();
  vi.stubGlobal('window', {
    localStorage: {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => {
        if (full) throw new Error('QuotaExceededError');
        data.set(k, v);
      },
    },
  });
  return import('@/lib/storage');
}

const kit = (name: string) => ({ name, description: '', startYear: null, endYear: null });

describe('collection storage', () => {
  beforeEach(() => {
    full = false;
  });

  it('keeps notes, area and evidence type separate for each kit', async () => {
    const s = await load();
    s.saveArtifact(piece, 'general');
    const a = s.createImpression(kit('A'));
    const b = s.createImpression(kit('B'));
    s.updateKitPiece(a.id, piece.id, { notes: 'for A', kitSlot: 'Weapons', evidenceType: 'reconstruction' });
    const c = s.migrate(JSON.parse(s.exportCollectionAsJSON()))!;
    const [inA] = s.withKitDetails(c.impressions.find((i) => i.id === a.id)!, c.artifacts);
    const [inB] = s.withKitDetails(c.impressions.find((i) => i.id === b.id)!, c.artifacts);
    expect(inA).toMatchObject({ notes: 'for A', kitSlot: 'Weapons', evidenceType: 'reconstruction' });
    expect(inB.notes).toBe('general');
    expect(inB.evidenceType).toBeUndefined();
  });

  it('undoes a removal with notes, kit place and kit details', async () => {
    const s = await load();
    s.saveArtifact(piece, 'general');
    const a = s.createImpression(kit('A'));
    s.setArtifactInImpression(a.id, piece.id, true);
    s.updateKitPiece(a.id, piece.id, { notes: 'for A' });
    s.removeArtifact(piece.id);
    expect(s.getCollection().artifacts).toHaveLength(0);
    s.undoRemove();
    const c = s.getCollection();
    expect(c.artifacts[0].notes).toBe('general');
    expect(c.impressions[0].artifactIds).toEqual([piece.id]);
    expect(c.impressions[0].pieces?.[piece.id].notes).toBe('for A');
  });

  it('reports a save the browser refused, and clears it once one works', async () => {
    const s = await load();
    full = true;
    s.saveArtifact(piece);
    expect(s.getStatus().saveFailed).toBe(true);
    full = false;
    s.updateSavedArtifact(piece.id, { notes: 'x' });
    expect(s.getStatus().saveFailed).toBe(false);
  });
});

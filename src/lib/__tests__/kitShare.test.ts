import { describe, expect, it } from 'vitest';
import type { Impression, SavedArtifact } from '@/types/collection';
import { decodeKit, encodeKit } from '@/lib/kitShare';

const impression: Impression = {
  id: 'imp-1', name: 'Yorkist billman, 1471', description: 'Retained man, Warwick’s affinity',
  startYear: 1471, endYear: 1471, region: 'british-isles', artifactIds: [], createdAt: '', updatedAt: '',
};

function piece(n: number, over: Partial<SavedArtifact> = {}): SavedArtifact {
  return {
    id: `cma-${n}`, sourceId: String(n), source: 'cleveland', title: `Sallet ${n}`, date: 'c. 1470',
    dateEarliest: 1465, dateLatest: 1475, period: null, culture: 'England', classification: 'Arms and Armor',
    objectType: 'Arms and Armor', medium: 'steel', dimensions: 'H. 25 cm', artist: null, artistBio: null,
    description: 'A long description that is not needed on the sheet. '.repeat(10),
    primaryImage: `https://images.example.org/${n}/large.jpg`, primaryImageSmall: `https://images.example.org/${n}/small.jpg`,
    additionalImages: [], department: 'Arms and Armor', gallery: null, country: null, region: null, creditLine: null,
    sourceUrl: `https://www.clevelandart.org/art/1916.${n}`, isPublicDomain: true, accessionNumber: `1916.${n}`,
    savedAt: '2026-11-01', notes: 'Copy the skull shape, not the visor.', tags: ['helmet'], kitSlot: 'Headwear & helmets',
    ...over,
  };
}

describe('kit links', () => {
  it('round-trips a kit', async () => {
    const pieces = [piece(1), piece(2, { notes: 'Ünïcödé ✓', evidenceType: 'reconstruction' })];
    const kit = await decodeKit(`#${await encodeKit(impression, pieces)}`);
    expect(kit!.impression).toMatchObject({
      name: impression.name, description: impression.description, startYear: 1471, endYear: 1471,
      region: 'british-isles', artifactIds: ['cma-1', 'cma-2'],
    });
    expect(kit!.artifacts[1]).toMatchObject({
      id: 'cma-2', title: 'Sallet 2', accessionNumber: '1916.2', notes: 'Ünïcödé ✓',
      kitSlot: 'Headwear & helmets', evidenceType: 'reconstruction', primaryImageSmall: 'https://images.example.org/2/small.jpg',
      // Left out of links:
      description: null, tags: [],
    });
  });

  it('keeps a 25-piece kit short enough to paste', async () => {
    const fragment = await encodeKit(impression, Array.from({ length: 25 }, (_, i) => piece(i)));
    expect(fragment.length).toBeLessThan(6000);
  });

  it('rejects damaged links', async () => {
    expect(await decodeKit('')).toBeNull();
    expect(await decodeKit('#k=not-really-deflate')).toBeNull();
    expect(await decodeKit('#k=<script>')).toBeNull();
  });

  it('stops expanding a crafted link at the size cap', async () => {
    // ~3 MB of JSON that compresses to a few KB.
    const bomb = JSON.stringify({ v: 1, i: { name: 'x' }, a: [{ id: 'a', notes: ' '.repeat(3_000_000) }] });
    const stream = new Blob([bomb]).stream().pipeThrough(new CompressionStream('deflate-raw'));
    const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
    const b64 = btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    expect(b64.length).toBeLessThan(20_000);
    expect(await decodeKit(`#k=${b64}`)).toBeNull();
  });

  it('drops pieces with an unknown source and coerces text fields', async () => {
    const kit = await decodeKit(
      `#${await encodeKit(impression, [
        piece(1, { source: 'nowhere' as never }),
        piece(2, { culture: { evil: 1 } as never, artist: 42 as never }),
      ])}`
    );
    expect(kit!.artifacts.map((a) => a.id)).toEqual(['cma-2']);
    expect(kit!.artifacts[0]).toMatchObject({ culture: null, artist: '42', sourceId: '2' });
  });

  it('drops pieces whose links are not web links', async () => {
    const evil = piece(3, { sourceUrl: 'javascript:alert(1)', primaryImageSmall: 'javascript:alert(2)' });
    const kit = await decodeKit(`#${await encodeKit(impression, [piece(1, { primaryImageSmall: 'data:x' }), evil])}`);
    expect(kit!.artifacts.map((a) => a.id)).toEqual(['cma-1']);
    expect(kit!.artifacts[0].primaryImageSmall).toBeNull();
    expect(kit!.impression.artifactIds).toEqual(['cma-1']);
  });
});

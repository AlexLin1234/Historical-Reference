import { describe, expect, it, vi } from 'vitest';

const rows = vi.hoisted(() => ({ value: [] as unknown[] }));
vi.mock('@/lib/api/smithsonian', () => ({
  searchSmithsonian: async () => ({ rows: rows.value, rowCount: rows.value.length }),
}));

import { searchOneSource } from '@/lib/api/search';

const row = (id: string, media: boolean) => ({
  id,
  title: `Sword ${id}`,
  content: {
    descriptiveNonRepeating: {
      record_ID: id,
      title: { content: `Sword ${id}` },
      data_source: 'National Museum of American History',
      ...(media
        ? { online_media: { media: [{ type: 'Images', content: `https://ids.si.edu/ids/deliveryService?id=${id}`, thumbnail: `https://ids.si.edu/ids/deliveryService?id=${id}&max=150` }] } }
        : {}),
    },
    indexedStructured: { online_media_type: ['Images'] },
    freetext: {},
  },
});

describe('Smithsonian image filter', () => {
  it('drops imageless records when others on the page have pictures', async () => {
    rows.value = [row('a', true), row('b', false)];
    const res = await searchOneSource('smithsonian', 'sword');
    expect(res.artifacts.map((a) => a.sourceId)).toEqual(['a']);
    expect(res.note).toBeUndefined();
  });

  it('keeps the records with a note when the API sends no pictures at all', async () => {
    rows.value = [row('a', false), row('b', false)];
    const res = await searchOneSource('smithsonian', 'sword');
    expect(res.artifacts).toHaveLength(2);
    expect(res.note).toMatch(/not sending pictures/);
  });
});

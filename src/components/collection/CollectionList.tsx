'use client';

import { useState } from 'react';
import type { SavedArtifact } from '@/types/collection';
import { MUSEUM_LABELS } from '@/lib/constants';
import { CollectionItem } from './CollectionItem';

interface CollectionListProps {
  artifacts: SavedArtifact[];
}

type Order = 'saved-desc' | 'saved-asc' | 'date-asc' | 'date-desc' | 'title';
type Grouping = 'classification' | 'museum' | 'none';

const fieldClass =
  'rounded border border-black/20 bg-white px-3 py-2 text-sm outline-none focus:border-brass focus:ring-2 focus:ring-brass/20 dark:border-white/20 dark:bg-ink';

/** Every text a saved piece can be found by, lower-cased. */
function haystack(a: SavedArtifact): string {
  return [a.title, a.date, a.culture, a.artist, a.medium, a.classification, a.objectType, a.notes, ...(a.tags ?? []), MUSEUM_LABELS[a.source]]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}

const year = (a: SavedArtifact, end: 'start' | 'end') =>
  (end === 'start' ? a.dateEarliest ?? a.dateLatest : a.dateLatest ?? a.dateEarliest) ?? null;

function sorted(items: SavedArtifact[], order: Order): SavedArtifact[] {
  const list = [...items];
  const undatedLast = (x: number | null, y: number | null, dir: 1 | -1) =>
    x === null ? (y === null ? 0 : 1) : y === null ? -1 : (x - y) * dir;
  switch (order) {
    case 'saved-asc':
      return list.sort((a, b) => a.savedAt.localeCompare(b.savedAt));
    case 'saved-desc':
      return list.sort((a, b) => b.savedAt.localeCompare(a.savedAt));
    case 'date-asc':
      return list.sort((a, b) => undatedLast(year(a, 'start'), year(b, 'start'), 1));
    case 'date-desc':
      return list.sort((a, b) => undatedLast(year(a, 'end'), year(b, 'end'), -1));
    case 'title':
      return list.sort((a, b) => a.title.localeCompare(b.title));
  }
}

export function CollectionList({ artifacts }: CollectionListProps) {
  const [query, setQuery] = useState('');
  const [order, setOrder] = useState<Order>('saved-desc');
  const [grouping, setGrouping] = useState<Grouping>('classification');

  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = words.length === 0 ? artifacts : artifacts.filter((a) => {
    const text = haystack(a);
    return words.every((w) => text.includes(w));
  });
  const list = sorted(matches, order);

  const groups: [string, SavedArtifact[]][] =
    grouping === 'none'
      ? [['', list]]
      : Object.entries(
          list.reduce((acc, a) => {
            const key = grouping === 'museum' ? MUSEUM_LABELS[a.source] ?? a.source : a.classification || 'Uncategorized';
            (acc[key] ??= []).push(a);
            return acc;
          }, {} as Record<string, SavedArtifact[]>)
        ).sort((a, b) => a[0].localeCompare(b[0]));

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-48 flex-1">
          <label htmlFor="collection-search" className="mb-1 block text-sm font-medium">
            Find in my collection
          </label>
          <input
            id="collection-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Title, maker, material, notes, tags…"
            className={`${fieldClass} w-full`}
          />
        </div>
        <div>
          <label htmlFor="collection-order" className="mb-1 block text-sm font-medium">
            Sort by
          </label>
          <select id="collection-order" value={order} onChange={(e) => setOrder(e.target.value as Order)} className={fieldClass}>
            <option value="saved-desc">Recently saved</option>
            <option value="saved-asc">First saved</option>
            <option value="date-asc">Date: oldest first</option>
            <option value="date-desc">Date: newest first</option>
            <option value="title">Title A–Z</option>
          </select>
        </div>
        <div>
          <label htmlFor="collection-group" className="mb-1 block text-sm font-medium">
            Group by
          </label>
          <select id="collection-group" value={grouping} onChange={(e) => setGrouping(e.target.value as Grouping)} className={fieldClass}>
            <option value="classification">Type</option>
            <option value="museum">Museum</option>
            <option value="none">No grouping</option>
          </select>
        </div>
      </div>

      <p className="text-sm text-steel dark:text-steel-light" role="status">
        {words.length > 0 ? `${matches.length} of ${artifacts.length} match “${query.trim()}”` : `${artifacts.length} saved`}
      </p>

      {groups.map(([group, items]) => (
        <div key={group || 'all'}>
          {group && (
            <h2 className="mb-4 text-xl font-semibold">
              {group} ({items.length})
            </h2>
          )}
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {items.map((artifact) => (
              <CollectionItem key={artifact.id} artifact={artifact} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

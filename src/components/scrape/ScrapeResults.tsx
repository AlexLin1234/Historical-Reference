'use client';

import { useState } from 'react';
import { ArtifactImage } from '@/components/artifact/ArtifactImage';
import { Check } from 'lucide-react';
import type { NormalizedArtifact } from '@/types/artifact';
import { useCollection } from '@/hooks/useCollection';
import { editSavedArtifact } from '@/lib/storage';
import { scrapedYears } from '@/lib/normalizers/scrape';

interface ScrapeResultsProps {
  artifact: Partial<NormalizedArtifact>;
}

const FIELDS: { key: keyof NormalizedArtifact; label: string; long?: boolean }[] = [
  { key: 'title', label: 'Title' },
  { key: 'date', label: 'Date' },
  { key: 'artist', label: 'Maker' },
  { key: 'culture', label: 'Culture' },
  { key: 'medium', label: 'Materials' },
  { key: 'classification', label: 'Classification' },
  { key: 'dimensions', label: 'Dimensions' },
  { key: 'description', label: 'Description', long: true },
];

const inputClass =
  'w-full rounded border border-black/20 bg-white px-3 py-2 text-sm outline-none focus:border-brass focus:ring-2 focus:ring-brass/20 dark:border-white/20 dark:bg-ink';

export function ScrapeResults({ artifact: initialArtifact }: ScrapeResultsProps) {
  const [artifact, setArtifact] = useState(initialArtifact);
  const { save, isSaved } = useCollection();
  const saved = !!artifact.id && isSaved(artifact.id);
  const complete = !!(artifact.id && artifact.title && artifact.source && artifact.sourceId && artifact.sourceUrl);

  const handleSave = () => {
    if (complete && !saved) save(artifact as NormalizedArtifact);
  };

  const updateField = (field: keyof NormalizedArtifact, value: string) => {
    const patch: Partial<NormalizedArtifact> = { [field]: value };
    // The year range follows the date text, so date checks and sorting work.
    if (field === 'date') Object.assign(patch, scrapedYears(value));
    setArtifact((prev) => ({ ...prev, ...patch }));
    // Once saved, edits go to the saved copy too.
    if (saved && artifact.id) editSavedArtifact(artifact.id, patch);
  };

  return (
    <div className="space-y-6 rounded-lg border border-black/10 bg-white p-6 dark:border-white/10 dark:bg-ink">
      <h2 className="text-xl font-semibold">What the page says</h2>

      <p className="text-sm text-steel dark:text-steel-light">
        Check and correct the details. After saving, changes here update the saved copy.
      </p>

      <div className="grid gap-6 md:grid-cols-2">
        {artifact.primaryImage && (
          <figure className="md:col-span-2">
            <figcaption className="mb-2 text-sm font-medium">Image</figcaption>
            <div className="aspect-video overflow-hidden rounded-lg bg-steel/10 dark:bg-steel-light/10">
              <ArtifactImage src={artifact.primaryImage} alt={artifact.title || 'Scraped artifact'} fit="contain" />
            </div>
          </figure>
        )}

        {FIELDS.map(({ key, label, long }) => {
          const id = `scrape-${key}`;
          const value = String(artifact[key] ?? '');
          return (
            <div key={key} className={long ? 'md:col-span-2' : undefined}>
              <label htmlFor={id} className="mb-2 block text-sm font-medium">
                {label}
              </label>
              {long ? (
                <textarea id={id} value={value} onChange={(e) => updateField(key, e.target.value)} rows={3} className={inputClass} />
              ) : (
                <input id={id} type="text" value={value} onChange={(e) => updateField(key, e.target.value)} className={inputClass} />
              )}
              {key === 'date' && (
                <p className="mt-1 text-xs text-steel dark:text-steel-light">
                  {artifact.dateEarliest != null && artifact.dateLatest != null
                    ? `Read as ${artifact.dateEarliest}–${artifact.dateLatest}`
                    : 'No year range found; kit date checks will treat this as undated'}
                </p>
              )}
            </div>
          );
        })}
      </div>

      <button
        type="button"
        onClick={handleSave}
        disabled={saved || !complete}
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-brass px-6 py-3 font-medium text-white transition-colors hover:bg-brass-dark disabled:opacity-60 dark:bg-brass-light dark:text-ink dark:hover:bg-brass-light/80"
      >
        {saved ? (
          <>
            <Check size={20} aria-hidden />
            Saved; edits update the saved copy
          </>
        ) : (
          'Save to Collection'
        )}
      </button>
    </div>
  );
}

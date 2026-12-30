'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Shirt } from 'lucide-react';
import type { NormalizedArtifact } from '@/types/artifact';
import { useCollection } from '@/hooks/useCollection';
import { saveArtifact, setArtifactInImpression } from '@/lib/storage';
import { describeFit } from '@/lib/citation';

/**
 * A result card's "add to kit" control: tick the kits this piece documents
 * without opening it. Adding to a kit also saves the piece.
 */
export function AddToKitMenu({ artifact }: { artifact: NormalizedArtifact }) {
  const { collection, isSaved } = useCollection();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (collection.impressions.length === 0) return null;
  const inKits = collection.impressions.filter((i) => i.artifactIds.includes(artifact.id)).length;

  return (
    <div ref={box} className={`absolute left-2 top-2 ${open ? 'z-20' : ''}`}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={`Add ${artifact.title} to a kit${inKits ? ` (in ${inKits})` : ''}`}
        className="flex items-center gap-1 rounded-full bg-white/90 px-2 py-1.5 text-xs font-medium shadow-sm transition-colors hover:bg-white dark:bg-ink/90 dark:hover:bg-ink"
      >
        <Shirt size={16} aria-hidden className={inKits ? 'text-brass dark:text-brass-light' : 'text-steel dark:text-steel-light'} />
        {inKits > 0 && <span>{inKits}</span>}
      </button>
      {open && (
        <fieldset
          id={menuId}
          className="mt-1 w-56 space-y-1 rounded-lg border border-black/10 bg-white p-3 text-sm shadow-lg dark:border-white/10 dark:bg-ink"
        >
          <legend className="sr-only">Kits for {artifact.title}</legend>
          <p className="mb-1 text-xs font-medium text-steel dark:text-steel-light">Add to kit</p>
          {collection.impressions.map((imp) => {
            const fit = describeFit(artifact, imp);
            return (
              <label key={imp.id} className="flex cursor-pointer items-start gap-2">
                <input
                  type="checkbox"
                  checked={imp.artifactIds.includes(artifact.id)}
                  onChange={(e) => {
                    if (e.target.checked && !isSaved(artifact.id)) saveArtifact(artifact);
                    setArtifactInImpression(imp.id, artifact.id, e.target.checked);
                  }}
                  className="mt-0.5 h-4 w-4 accent-brass"
                />
                <span>
                  {imp.name}
                  {fit.fit !== 'undated' && fit.fit !== 'in-period' && (
                    <span className="block text-xs text-steel dark:text-steel-light">{fit.label}</span>
                  )}
                </span>
              </label>
            );
          })}
        </fieldset>
      )}
    </div>
  );
}

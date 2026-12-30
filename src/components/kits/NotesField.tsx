'use client';

import { useEffect, useRef, useState, type TextareaHTMLAttributes } from 'react';
import { updateSavedArtifact } from '@/lib/storage';

const SAVE_DELAY_MS = 600;

/**
 * Notes on a saved artifact. Saves while typing (debounced), on blur and
 * when the page is hidden or closed, so nothing is lost if the tab goes away
 * mid-edit. Edits made in another tab show up here unless this field is
 * being typed in.
 */
export function NotesField({
  artifactId,
  value,
  onSave,
  ...props
}: {
  artifactId: string;
  value: string;
  /** Where the text goes; defaults to the piece's collection-wide notes. */
  onSave?: (text: string) => void;
} & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'value' | 'defaultValue' | 'onChange' | 'onBlur'>) {
  const [draft, setDraft] = useState(value);
  const [focused, setFocused] = useState(false);
  const pending = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flushRef = useRef<() => void>(() => {});
  const saveRef = useRef(onSave);
  useEffect(() => {
    saveRef.current = onSave;
  });

  // Take outside changes (another tab, an import) while not editing. Blur
  // saves before this runs, so it never throws away unsaved text.
  if (!focused && draft !== value) setDraft(value);

  useEffect(() => {
    const flush = () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
      if (pending.current !== null) {
        if (saveRef.current) saveRef.current(pending.current);
        else updateSavedArtifact(artifactId, { notes: pending.current });
        pending.current = null;
      }
    };
    flushRef.current = flush;
    window.addEventListener('pagehide', flush);
    return () => {
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, [artifactId]);

  return (
    <textarea
      {...props}
      value={draft}
      onFocus={() => setFocused(true)}
      onChange={(e) => {
        setDraft(e.target.value);
        pending.current = e.target.value;
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => flushRef.current(), SAVE_DELAY_MS);
      }}
      onBlur={() => {
        setFocused(false);
        flushRef.current();
      }}
    />
  );
}

'use client';

import { useEffect, useSyncExternalStore } from 'react';
import {
  dismissRemoved,
  exportCollectionAsJSON,
  getServerStatus,
  getStatus,
  subscribe,
  undoRemove,
} from '@/lib/storage';
import { backupName, downloadText } from '@/lib/download';

const UNDO_MS = 8000;

const barClass =
  'pointer-events-auto flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg px-4 py-3 text-sm shadow-lg';
const actionClass = 'font-semibold underline underline-offset-2 hover:no-underline';

/**
 * Collection messages that need an answer: a save the browser refused, and
 * the undo for a piece just removed (with its notes and kit places).
 */
export function CollectionNotice() {
  const status = useSyncExternalStore(subscribe, getStatus, getServerStatus);
  const removed = status.lastRemoved;

  useEffect(() => {
    if (!removed) return;
    const timer = setTimeout(dismissRemoved, UNDO_MS);
    return () => clearTimeout(timer);
  }, [removed]);

  if (!status.saveFailed && !removed) return null;

  const kits = removed?.kits.length ?? 0;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex flex-col items-center gap-2 px-4 print:hidden">
      {status.saveFailed && (
        <div role="alert" className={`${barClass} border border-red-300 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950 dark:text-red-200`}>
          <span>
            This browser did not save your last change (storage is full or turned off). It will be lost
            when this tab closes.
          </span>
          <button
            type="button"
            className={actionClass}
            onClick={() => downloadText(exportCollectionAsJSON(), backupName('json'), 'application/json')}
          >
            Download a backup
          </button>
        </div>
      )}
      {removed && (
        <div role="status" className={`${barClass} bg-ink text-white dark:bg-white dark:text-ink`}>
          <span>
            Removed “{removed.artifact.title}”
            {kits > 0 ? ` from your collection and ${kits} kit${kits === 1 ? '' : 's'}` : ''}.
          </span>
          <button type="button" className={actionClass} onClick={undoRemove}>
            Undo
          </button>
        </div>
      )}
    </div>
  );
}

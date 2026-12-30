'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { ArrowLeft, BookmarkPlus, Check, Copy, Printer } from 'lucide-react';
import type { SavedArtifact } from '@/types/collection';
import { useCopy } from '@/hooks/useCopy';
import { loadKitLink, type SharedKit } from '@/lib/kitShare';
import { saveSharedKit } from '@/lib/storage';
import {
  buildCitation,
  describeFit,
  evidenceLabel,
  groupBySlot,
  impressionDates,
  impressionToMarkdown,
} from '@/lib/citation';
import { getRegion } from '@/lib/search/regions';
import { MUSEUM_LABELS } from '@/lib/constants';
import { FitBadge } from '@/components/kits/FitBadge';
import { ArtifactImage } from '@/components/artifact/ArtifactImage';
import { artifactHref } from '@/components/artifact/ArtifactCard';
import { ErrorMessage } from '@/components/ui/ErrorMessage';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';

const buttonClass =
  'inline-flex items-center gap-2 rounded-lg border border-black/20 px-3 py-2 text-sm font-medium transition-colors hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/5';

/** Museum records open in the app; scraped pages only exist at their source. */
function hrefFor(a: SavedArtifact): { href: string; external: boolean } {
  return a.source === 'scraped'
    ? { href: a.sourceUrl, external: true }
    : { href: artifactHref(a), external: false };
}

function SharedEntry({ artifact, kit }: { artifact: SavedArtifact; kit: SharedKit }) {
  const fit = describeFit(artifact, kit.impression);
  const { href, external } = hrefFor(artifact);
  const linkProps = external ? { target: '_blank', rel: 'noopener noreferrer nofollow' } : {};
  return (
    <li className="flex gap-4 break-inside-avoid rounded-lg border border-black/10 bg-white p-4 dark:border-white/10 dark:bg-ink print:border-black/30 print:p-2">
      <Link href={href} {...linkProps} className="h-24 w-24 shrink-0 overflow-hidden rounded bg-steel/10 print:h-20 print:w-20">
        <ArtifactImage src={artifact.primaryImageSmall} alt={artifact.title} />
      </Link>
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <Link href={href} {...linkProps} className="font-semibold hover:underline">
              {artifact.title}
            </Link>
            <p className="text-sm text-steel dark:text-steel-light">
              {[artifact.date, artifact.culture || artifact.artist, MUSEUM_LABELS[artifact.source]]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>
          <FitBadge fit={fit.fit} label={fit.label} />
        </div>
        <p className="break-words text-xs leading-relaxed text-steel dark:text-steel-light">
          {buildCitation(artifact)}
        </p>
        <p className="text-xs">
          <span className="font-medium">Evidence:</span> {evidenceLabel(artifact)}
        </p>
        {artifact.notes.trim() && (
          <p className="whitespace-pre-line text-sm">
            <span className="font-medium">Notes:</span> {artifact.notes}
          </p>
        )}
      </div>
    </li>
  );
}

type State = { status: 'loading' } | { status: 'invalid' } | { status: 'ready'; kit: SharedKit };

export default function SharedKitPage() {
  const router = useRouter();
  const { copied, copy } = useCopy();
  const [state, setState] = useState<State>({ status: 'loading' });
  // One copy per click: the button stays disabled while the page navigates.
  const [saving, setSaving] = useState(false);
  useDocumentTitle(state.status === 'ready' ? `${state.kit.impression.name} (shared kit)` : null);

  useEffect(() => {
    let stale = false;
    const load = () =>
      loadKitLink(window.location.hash).then((kit) => {
        if (!stale) setState(kit ? { status: 'ready', kit } : { status: 'invalid' });
      });
    load();
    window.addEventListener('hashchange', load);
    return () => {
      stale = true;
      window.removeEventListener('hashchange', load);
    };
  }, []);

  const back = (
    <Link
      href="/kits"
      className="mb-6 inline-flex items-center gap-2 text-steel hover:text-ink dark:text-steel-light dark:hover:text-parchment print:hidden"
    >
      <ArrowLeft size={20} />
      My impressions
    </Link>
  );

  if (state.status === 'loading') {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16">
        <LoadingSpinner />
      </div>
    );
  }

  if (state.status === 'invalid') {
    return (
      <div className="mx-auto max-w-5xl px-4 py-8">
        {back}
        <ErrorMessage message="This kit link is incomplete, damaged or no longer stored. Ask the sender to copy it again with the Share link button; some apps cut long links off." />
      </div>
    );
  }

  const { kit } = state;
  const { impression, artifacts } = kit;
  const dates = impressionDates(impression);
  const region = getRegion(impression.region);
  const groups = groupBySlot(artifacts);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 print:max-w-none print:p-0">
      {back}

      <div className="mb-6 rounded-lg border border-brass/30 bg-brass/5 px-4 py-3 text-sm print:hidden">
        A shared kit, read-only. Save a copy to edit it, add pieces and keep your own notes.
      </div>

      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold">{impression.name}</h1>
          <p className="mt-1 text-steel dark:text-steel-light">
            {dates ? `Portrayal dates: ${dates}` : 'No target dates set'}
            {region ? ` · ${region.label}` : ''}
          </p>
          {impression.description && (
            <p className="mt-2 max-w-2xl whitespace-pre-line">{impression.description}</p>
          )}
        </div>
        <div className="flex flex-wrap gap-2 print:hidden">
          <button
            disabled={saving}
            onClick={() => {
              if (saving) return;
              setSaving(true);
              router.push(`/kits/${saveSharedKit(kit)}`);
            }}
            className="disabled:opacity-60 inline-flex items-center gap-2 rounded-lg bg-brass px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-brass-dark dark:bg-brass-light dark:text-ink dark:hover:bg-brass-light/80"
          >
            <BookmarkPlus size={15} />
            {saving ? 'Saving…' : 'Save a copy to my kits'}
          </button>
          <button onClick={() => window.print()} className={buttonClass}>
            <Printer size={15} />
            Print sheet
          </button>
          <button onClick={() => copy(impressionToMarkdown(impression, artifacts))} className={buttonClass}>
            {copied ? <Check size={15} /> : <Copy size={15} />}
            {copied ? 'Copied' : 'Copy as text'}
          </button>
        </div>
      </div>

      {artifacts.length === 0 && <p className="text-steel dark:text-steel-light">This kit has no pieces yet.</p>}

      {groups.map(([slot, list]) => (
        <section key={slot} className="mb-8">
          <h2 className="mb-3 text-xl font-semibold">
            {slot} <span className="text-base font-normal text-steel dark:text-steel-light">({list.length})</span>
          </h2>
          <ul className="space-y-3">
            {list.map((a) => (
              <SharedEntry key={a.id} artifact={a} kit={kit} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

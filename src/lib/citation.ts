import type { NormalizedArtifact } from '@/types/artifact';
import { EVIDENCE_LABELS, EVIDENCE_TYPES, type EvidenceType, type Impression, type SavedArtifact } from '@/types/collection';
import { MUSEUM_CITATIONS, MUSEUM_LABELS } from '@/lib/constants';
import { dateFit, formatYearRange } from '@/lib/dates';
import { guessKitSlot, KIT_SLOTS, type KitSlot } from '@/lib/search/categories';

/**
 * One part of a citation: whitespace collapsed, a trailing ";" or "," dropped
 * (a trailing "." is kept, since it usually ends an abbreviation such as
 * "18th c."), and the first letter capitalised because each part starts a
 * sentence.
 */
function sentence(text: string | null | undefined, capitalise = true): string | null {
  const t = String(text ?? '').replace(/\s+/g, ' ').trim().replace(/[;,\s]+$/, '');
  if (!t) return null;
  return capitalise ? t.charAt(0).toUpperCase() + t.slice(1) : t;
}

/** Join citation parts with ". ", without doubling a part's own full stop. */
function joinSentences(parts: string[]): string {
  return parts.reduce((out, p, i) => (i === 0 ? p : `${out}${/[.!?]$/.test(out) ? '' : '.'} ${p}`), '');
}

function hostOf(url: string): string | null {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return null;
  }
}

export function formatAccessDate(date: Date): string {
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

/**
 * A museum-object citation in the form authenticity officers and event
 * organisers expect: what it is, when and where it was made, where it is
 * held and under which number, and where it was consulted.
 */
export function buildCitation(artifact: NormalizedArtifact, accessed: Date = new Date()): string {
  const holder =
    artifact.holder ??
    MUSEUM_CITATIONS[artifact.source] ??
    (artifact.source === 'scraped' ? hostOf(artifact.sourceUrl) : MUSEUM_LABELS[artifact.source]);

  const parts = [
    [sentence(artifact.title), sentence(artifact.date, false)].filter(Boolean).join(', '),
    sentence(artifact.artist) ?? sentence(artifact.culture),
    sentence(artifact.medium),
    [holder, artifact.accessionNumber ? `acc. no. ${artifact.accessionNumber}` : null]
      .filter(Boolean)
      .join(', '),
  ].filter((p): p is string => Boolean(p));

  const body = joinSentences(parts);
  return `${body}${/[.!?]$/.test(body) ? '' : '.'} ${artifact.sourceUrl} (accessed ${formatAccessDate(accessed)}).`;
}

export function slotOf(artifact: SavedArtifact): KitSlot {
  return KIT_SLOTS.includes(artifact.kitSlot as KitSlot)
    ? (artifact.kitSlot as KitSlot)
    : guessKitSlot(artifact);
}

/**
 * The piece's evidence type: the user's choice, else a guess (pictures for
 * the pictorial slot, surviving originals for everything else).
 */
export function evidenceOf(artifact: SavedArtifact): EvidenceType {
  if (artifact.evidenceType && EVIDENCE_TYPES.includes(artifact.evidenceType)) return artifact.evidenceType;
  return slotOf(artifact) === 'Pictorial evidence' ? 'picture' : 'original';
}

export function evidenceLabel(artifact: SavedArtifact): string {
  return EVIDENCE_LABELS[evidenceOf(artifact)];
}

/** Kit slots with no pieces yet, in kit order ("Other references" is never a gap). */
export function kitGaps(artifacts: SavedArtifact[]): KitSlot[] {
  const covered = new Set(artifacts.map(slotOf));
  return KIT_SLOTS.filter((s) => s !== 'Other references' && !covered.has(s));
}

export function describeFit(artifact: NormalizedArtifact, impression: Impression): {
  fit: ReturnType<typeof dateFit>['fit'];
  label: string;
} {
  const { fit, gap } = dateFit(
    artifact.dateEarliest,
    artifact.dateLatest,
    impression.startYear,
    impression.endYear
  );
  if (fit === 'in-period') return { fit, label: 'In period' };
  if (fit === 'undated') {
    return {
      fit,
      label: impression.startYear === null && impression.endYear === null ? 'No target dates' : 'Undated',
    };
  }
  const years = Math.abs(gap);
  return { fit, label: `${years} yr${years === 1 ? '' : 's'} ${gap < 0 ? 'too early' : 'too late'}` };
}

export function impressionDates(impression: Impression): string | null {
  if (impression.startYear === null && impression.endYear === null) return null;
  return formatYearRange(impression.startYear ?? impression.endYear!, impression.endYear ?? impression.startYear!);
}

/** Group an impression's artifacts by kit slot, in kit order. */
export function groupBySlot(artifacts: SavedArtifact[]): [KitSlot, SavedArtifact[]][] {
  const groups = new Map<KitSlot, SavedArtifact[]>();
  for (const a of artifacts) {
    const slot = slotOf(a);
    groups.set(slot, [...(groups.get(slot) ?? []), a]);
  }
  return KIT_SLOTS.filter((s) => groups.has(s)).map((s) => [s, groups.get(s)!]);
}

/** Plain-text / Markdown documentation sheet for an impression. */
export function impressionToMarkdown(
  impression: Impression,
  artifacts: SavedArtifact[],
  accessed: Date = new Date()
): string {
  const lines: string[] = [`# ${impression.name}`, ''];
  const dates = impressionDates(impression);
  if (dates) lines.push(`**Portrayal dates:** ${dates}`, '');
  const description = String(impression.description ?? '').trim();
  if (description) lines.push(description, '');
  lines.push(`_Kit documentation — ${artifacts.length} museum reference${artifacts.length === 1 ? '' : 's'}, compiled ${formatAccessDate(accessed)}._`, '');

  for (const [slot, items] of groupBySlot(artifacts)) {
    lines.push(`## ${slot}`, '');
    items.forEach((a, i) => {
      const fit = describeFit(a, impression);
      lines.push(`${i + 1}. ${buildCitation(a, accessed)}`);
      lines.push(`   - Evidence: ${evidenceLabel(a)}`);
      if (fit.fit !== 'undated') lines.push(`   - Date check: ${fit.label}`);
      if (a.dimensions) lines.push(`   - Dimensions: ${a.dimensions.replace(/\s+/g, ' ').trim()}`);
      const notes = String(a.notes ?? '').trim();
      if (notes) lines.push(`   - Notes: ${notes.replace(/\n+/g, ' ')}`);
    });
    lines.push('');
  }
  const gaps = kitGaps(artifacts);
  if (gaps.length > 0) lines.push(`_Not yet evidenced: ${gaps.join(', ')}._`, '');
  return lines.join('\n');
}

import type { NormalizedArtifact } from '@/types/artifact';
import type { KsContext, KsItem, KsText } from '@/lib/api/ksamsok';
import { parseYearRange } from '@/lib/dates';
import { englishObjectName } from '@/lib/search/translate';

const BASE = 'http://kulturarvsdata.se/';

function text(v: KsText | KsText[] | undefined): string | null {
  const one = Array.isArray(v) ? v[0] : v;
  if (one === undefined || one === null) return null;
  const s = typeof one === 'object' ? one.content : one;
  return s === undefined || s === null || String(s).trim() === '' ? null : String(s).trim();
}

/**
 * A few member museums still give http image URLs (carlotta.malmo.se,
 * medeltidbild.historiska.se). On the https site browsers either upgrade
 * those or block them as mixed content, depending on the browser; asking for
 * https up front gives every browser the same result.
 */
const httpsUrl = (u: string | null): string | null => (u ? u.replace(/^http:\/\//i, 'https://') : null);

const list = <T,>(v: T | T[] | undefined): T[] => (v === undefined ? [] : Array.isArray(v) ? v : [v]);

/** Swedish period names museums use in place of dates. */
const PERIODS: [RegExp, number, number][] = [
  [/vikingatid/i, 800, 1050],
  [/vendeltid/i, 550, 800],
  [/folkvandringstid/i, 375, 550],
  // "förromersk" first: it contains "romersk järnålder".
  [/förromersk järnålder/i, -500, 1],
  [/romersk järnålder/i, 1, 400],
  [/senmedeltid/i, 1350, 1520],
  [/högmedeltid/i, 1200, 1350],
  [/tidigmedeltid/i, 1050, 1200],
  [/medeltid/i, 1050, 1520],
  [/bronsålder/i, -1700, -500],
];

/** "0800 - 0900", "1100-talet" (the 1100s), "vikingatid". */
export function ksamsokYears(label: string): { earliest: number; latest: number } | null {
  const century = /^(\d{1,2})00-tal(?:et)?$/i.exec(label.trim());
  if (century) {
    const start = parseInt(century[1], 10) * 100;
    return { earliest: start, latest: start + 99 };
  }
  const decade = /^(\d{3})0-tal(?:et)?$/i.exec(label.trim());
  if (decade) {
    const start = parseInt(decade[1], 10) * 10;
    return { earliest: start, latest: start + 9 };
  }
  for (const [re, earliest, latest] of PERIODS) if (re.test(label)) return { earliest, latest };
  return parseYearRange(label);
}

const PRODUCTION = /tillverk|produktion|framst|brukad|använd|skapad/i;
const FIND = /fynd|hittad|påträff|utgrävning/i;

/**
 * Events of a record by kind. Only production dates date the object; many
 * records carry just an acquisition ("Förvärvad 1934") or a photography date,
 * which say nothing about when the piece was made.
 */
function contexts(item: KsItem): { production?: KsContext; find?: KsContext } {
  const all = list(item['pres:context']).filter((c) => c && typeof c === 'object');
  const kind = (re: RegExp) => all.find((c) => re.test(text(c['pres:event']) ?? ''));
  return { production: kind(PRODUCTION), find: kind(FIND) };
}

/** A period word in the label or description: "Vikingatida svärd". */
function periodFromText(...texts: (string | null)[]): { earliest: number; latest: number; label: string } | null {
  const joined = texts.filter(Boolean).join(' ');
  for (const [re, earliest, latest] of PERIODS) {
    const m = re.exec(joined);
    if (m) return { earliest, latest, label: m[0].toLowerCase() };
  }
  return null;
}

export function ksamsokPath(uri: string): string {
  return uri.replace(/^https?:\/\/kulturarvsdata\.se\//, '');
}

export function normalizeKsamsokItem(raw: KsItem): NormalizedArtifact {
  const path = ksamsokPath(raw['pres:entityUri']);
  const { production, find } = contexts(raw);
  const label = text(raw['pres:itemLabel']);
  const description = list(raw['pres:description']).map((d) => text(d)).filter(Boolean).join(' ');
  const timeLabel = text(production?.['pres:timeLabel']);
  const period = timeLabel ? null : periodFromText(label, description);
  const years = timeLabel ? ksamsokYears(timeLabel) : period;
  // Where it was made, else where it was found.
  const place = text(production?.['pres:placeLabel']) ?? text(find?.['pres:placeLabel']);
  const images = list(raw['pres:image']).map((img) => {
    const srcs = list(img['pres:src']);
    const pick = (type: string) => httpsUrl(srcs.find((s) => s.type === type)?.content ?? null);
    return {
      large: pick('lowres') ?? pick('highres') ?? pick('thumbnail'),
      small: pick('thumbnail') ?? pick('lowres'),
      license: text(img['pres:mediaLicense']) ?? '',
    };
  });
  const first = images[0];

  return {
    id: `ksamsok-${path}`,
    sourceId: path,
    source: 'ksamsok',
    title: label ? label.charAt(0).toUpperCase() + label.slice(1) : text(raw['pres:idLabel']) || 'Untitled',
    date: timeLabel ?? period?.label ?? '',
    dateEarliest: years?.earliest ?? null,
    dateLatest: years?.latest ?? null,
    period: null,
    culture: null,
    classification: text(raw['pres:type']),
    objectType: englishObjectName(label),
    medium: null,
    dimensions: null,
    artist: text(production?.['pres:nameLabel']),
    artistBio: null,
    description: description || null,
    primaryImage: first?.large ?? null,
    primaryImageSmall: first?.small ?? null,
    additionalImages: images.slice(1).map((i) => i.large).filter((u): u is string => u !== null),
    department: null,
    gallery: null,
    country: place,
    region: null,
    creditLine: null,
    // The aggregator's record page, which links on to the museum's own.
    sourceUrl: `https://kulturarvsdata.se/${path}`,
    isPublicDomain: /pdmark|publicdomain|cc0|#pdm/i.test(first?.license ?? ''),
    accessionNumber: text(raw['pres:idLabel']),
    holder: text(raw['pres:organization']),
  };
}

export function ksamsokUri(sourceId: string): string {
  return `${BASE}${sourceId}`;
}

import type { Impression } from '@/types/collection';
import { SEARCH_SOURCES } from '@/lib/constants';
import type { MuseumSource } from '@/types/artifact';
import { SLOT_CATEGORY, type KitSlot } from '@/lib/search/categories';
import { getRegion } from '@/lib/search/regions';
import { periodFor, searchHref } from '@/lib/search/url';

/**
 * Same tolerance the date check uses: a piece rated "within 25 years" on this
 * page must also turn up in the searches it links to.
 */
const DATE_TOLERANCE = 25;

/**
 * Search words for a kit area with no pieces yet. Museums need a query, so
 * every area has one; the slot's category narrows it where one fits.
 */
export const SLOT_QUERY: Record<KitSlot, string> = {
  'Headwear & helmets': 'helmet',
  'Body armour': 'armor',
  Clothing: 'coat',
  'Footwear & legwear': 'shoe',
  Weapons: 'sword',
  'Belts, bags & accessories': 'belt',
  'Jewellery & dress fittings': 'brooch',
  'Camp & domestic': 'vessel',
  'Pictorial evidence': 'portrait',
  'Other references': 'costume',
};

/**
 * Museums worth asking for a kit slot: a search for shoes skips the
 * picture-only galleries, a search for pictorial evidence skips the
 * object-only ones. Fewer museums asked also means a faster page.
 */
export function sourcesForSlot(slot?: KitSlot): MuseumSource[] {
  const skip = !slot ? null : slot === 'Pictorial evidence' ? 'objects' : 'pictures';
  return SEARCH_SOURCES.filter(
    (s) => (!skip || s.holds !== skip) && (!s.optIn || slot === 'Pictorial evidence')
  ).map((s) => s.id);
}

export function periodSearchHref(imp: Impression, query: string, slot?: KitSlot): string {
  const start = imp.startYear ?? imp.endYear;
  const end = imp.endYear ?? imp.startYear;
  return searchHref({
    query,
    timePeriod:
      start !== null && end !== null
        ? periodFor(start - DATE_TOLERANCE, end + DATE_TOLERANCE)
        : null,
    category: (slot && SLOT_CATEGORY[slot]) ?? null,
    region: getRegion(imp.region)?.id ?? null,
    sources: sourcesForSlot(slot),
    hasImage: true,
  });
}

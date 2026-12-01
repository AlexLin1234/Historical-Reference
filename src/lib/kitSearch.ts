import type { Impression } from '@/types/collection';
import { SEARCH_SOURCE_IDS } from '@/lib/constants';
import { SLOT_CATEGORY, type KitSlot } from '@/lib/search/categories';
import { getRegion } from '@/lib/search/regions';
import { periodFor, searchHref } from '@/lib/search/url';

/**
 * Same tolerance the date check uses: a piece rated "within 25 years" on this
 * page must also turn up in the searches it links to.
 */
const DATE_TOLERANCE = 25;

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
    sources: SEARCH_SOURCE_IDS,
    hasImage: true,
  });
}

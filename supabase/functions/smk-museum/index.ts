import { handleCors, jsonResponse, errorResponse, checkRateLimit, validateString, validateInt, optionalInt, fetchUpstream, handleError, termGroups } from '../_shared/cors.ts';

// SMK, Statens Museum for Kunst (National Gallery of Denmark): open API, no
// key. Paintings, prints and drawings, mostly catalogued in Danish; the app
// sends each English word with its Danish translations.
const BASE_URL = 'https://api.smk.dk/api/v1/art/';
const NAME = 'SMK (National Gallery of Denmark)';

function isoYear(year: number, end: boolean): string {
  const y = year < 0 ? `-${String(-year).padStart(6, '0')}` : String(year).padStart(4, '0');
  return end ? `${y}-12-31T23:59:59.999Z` : `${y}-01-01T00:00:00.000Z`;
}

Deno.serve(async (req) => {
  const corsResp = handleCors(req);
  if (corsResp) return corsResp;

  const rlResp = checkRateLimit(req, 60);
  if (rlResp) return rlResp;

  try {
    const body = await req.json();
    const { action } = body;

    if (action === 'search') {
      const groups = termGroups(body.terms);
      if (groups.length === 0) return errorResponse('query has no searchable words', 400, req);
      const rows = validateInt(body.rows ?? 20, 'rows', 1, 100);
      if (rows instanceof Response) return rows;
      const offset = validateInt(body.offset ?? 0, 'offset', 0, 10000);
      if (offset instanceof Response) return offset;
      const yearFrom = optionalInt(body.yearFrom, 'yearFrom', -10000, 3000);
      if (yearFrom instanceof Response) return yearFrom;
      const yearTo = optionalInt(body.yearTo, 'yearTo', -10000, 3000);
      if (yearTo instanceof Response) return yearTo;

      const params = new URLSearchParams({
        keys: groups.map((g) => (g.length > 1 ? `(${g.join(' OR ')})` : g[0])).join(' AND '),
        rows: String(rows),
        offset: String(offset),
        lang: 'en',
      });
      if (body.hasImage) params.append('filters', '[has_image:true]');
      // Overlap: made no later than the range's end, finished no earlier than its start.
      if (yearTo !== undefined) params.append('range', `[production_dates_start:{*;${isoYear(yearTo, true)}}]`);
      if (yearFrom !== undefined) params.append('range', `[production_dates_end:{${isoYear(yearFrom, false)};*}]`);

      const data = await fetchUpstream(`${BASE_URL}search/?${params.toString()}`, NAME);
      return jsonResponse({ success: true, data: { found: data?.found ?? 0, items: data?.items ?? [] } }, 200, req);
    }

    if (action === 'object') {
      const objectNumber = validateString(body.objectNumber, 'objectNumber', 60);
      if (objectNumber instanceof Response) return objectNumber;
      if (!/^[\w./ -]+$/.test(objectNumber)) return errorResponse('objectNumber is not an SMK object number', 400, req);
      const data = await fetchUpstream(
        `${BASE_URL}?${new URLSearchParams({ object_number: objectNumber, lang: 'en' })}`,
        NAME
      );
      const item = data?.items?.[0];
      if (!item) return errorResponse(`${NAME}: record not found`, 404, req);
      return jsonResponse({ success: true, data: item }, 200, req);
    }

    return errorResponse('Invalid action. Use "search" or "object".', 400, req);
  } catch (err) {
    return handleError(err, req);
  }
});

import { handleCors, jsonResponse, errorResponse, checkRateLimit, validateString, validateInt, optionalInt, fetchUpstream, handleError, termGroups } from '../_shared/cors.ts';

// K-samsök (SOCH), the Swedish National Heritage Board's aggregator: open,
// no key. Objects from Swedish museums, among them the Swedish History
// Museum, the Army Museum and Livrustkammaren (the royal armoury), mostly
// catalogued in Swedish; the app sends each English word with its Swedish
// translations.
const BASE_URL = 'https://kulturarvsdata.se/ksamsok/api';
const NAME = 'K-samsök (Swedish museums)';

/** K-samsök returns a lone record as an object and several as an array. */
function asArray<T>(value: T | T[] | undefined): T[] {
  return value === undefined ? [] : Array.isArray(value) ? value : [value];
}

async function search(query: string, hits: number, start: number) {
  const params = new URLSearchParams({
    method: 'search',
    query,
    hitsPerPage: String(hits),
    startRecord: String(start),
    recordSchema: 'presentation',
  });
  const data = await fetchUpstream(`${BASE_URL}?${params.toString()}`, NAME);
  const result = data?.result;
  if (!result || result.error) throw new Error(`${NAME} rejected the search`);
  return {
    totalHits: Number(result.totalHits) || 0,
    records: asArray(result.records?.record).map((r: { 'pres:item': unknown }) => r['pres:item']).filter(Boolean),
  };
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
      const hits = validateInt(body.hits ?? 20, 'hits', 1, 100);
      if (hits instanceof Response) return hits;
      const start = validateInt(body.start ?? 1, 'start', 1, 10000);
      if (start instanceof Response) return start;
      const yearFrom = optionalInt(body.yearFrom, 'yearFrom', -10000, 3000);
      if (yearFrom instanceof Response) return yearFrom;
      const yearTo = optionalInt(body.yearTo, 'yearTo', -10000, 3000);
      if (yearTo instanceof Response) return yearTo;

      // CQL: every group must match, any word in a group may.
      const clauses = groups.map((g) => `(${g.map((w) => `text="${w}"`).join(' OR ')})`);
      // Physical objects only: not buildings, sites, people or archive photos.
      clauses.push('itemType="objekt/föremål"');
      if (body.hasImage) clauses.push('thumbnailExists=j');
      if (yearTo !== undefined) clauses.push(`fromTime<=${yearTo}`);
      if (yearFrom !== undefined) clauses.push(`toTime>=${yearFrom}`);

      try {
        return jsonResponse({ success: true, data: await search(clauses.join(' AND '), hits, start) }, 200, req);
      } catch (err) {
        if ((err as Error).message.includes('rejected')) return errorResponse((err as Error).message, 502, req);
        throw err;
      }
    }

    if (action === 'object') {
      const uri = validateString(body.uri, 'uri', 200);
      if (uri instanceof Response) return uri;
      if (!/^https?:\/\/kulturarvsdata\.se\/[\w-]+\/[\w-]+\/[\w.:-]+$/.test(uri)) {
        return errorResponse('uri is not a K-samsök record', 400, req);
      }
      const result = await search(`itemId="${uri}"`, 1, 1);
      if (!result.records[0]) return errorResponse(`${NAME}: record not found`, 404, req);
      return jsonResponse({ success: true, data: result.records[0] }, 200, req);
    }

    return errorResponse('Invalid action. Use "search" or "object".', 400, req);
  } catch (err) {
    return handleError(err, req);
  }
});

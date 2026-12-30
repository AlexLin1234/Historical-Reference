import { handleCors, jsonResponse, errorResponse, checkRateLimit, validateString, validateInt, handleError } from '../_shared/cors.ts';
import { cachedUpstream, cachedUpstreamMany } from '../_shared/cache.ts';

// Princeton University Art Museum open data: no key. The search returns
// titles and images only, so each hit's record is fetched for its dates,
// places and maker (cached, a few at a time).
const BASE_URL = 'https://data.artmuseum.princeton.edu';
const NAME = 'Princeton University Art Museum';
const SEARCH_TTL = 6 * 3600;
const OBJECT_TTL = 7 * 86_400;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Raw = any;

const strip = (html: unknown) =>
  typeof html === 'string' ? html.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim() : null;

/** The fields the app uses, so responses stay small. */
function trim(o: Raw) {
  const label = (o.texts ?? []).find((t: Raw) => /label|online/i.test(String(t?.textpurpose ?? '')) && !/provenance/i.test(String(t?.textpurpose ?? '')));
  return {
    objectid: o.objectid,
    objectnumber: o.objectnumber ?? null,
    title: o.displaytitle ?? o.titles?.[0]?.title ?? null,
    displaydate: o.displaydate ?? null,
    datebegin: Number.isInteger(o.datebegin) ? o.datebegin : null,
    dateend: Number.isInteger(o.dateend) ? o.dateend : null,
    culture: o.displayculture ?? o.cultures?.[0]?.displayculture ?? null,
    period: o.displayperiod ?? null,
    classification: o.classification ?? null,
    department: o.department ?? null,
    medium: o.medium ?? null,
    dimensions: o.dimensions ?? null,
    maker: o.displaymaker ?? o.makers?.[0]?.displaymaker ?? null,
    creditline: o.creditline ?? null,
    places: (o.geography ?? [])
      .map((g: Raw) => [g?.country, g?.region, g?.subcontinent, g?.continent].filter(Boolean).join(', ') || g?.displaygeography)
      .filter(Boolean)
      .slice(0, 4),
    images: (o.media ?? [])
      .filter((m: Raw) => typeof m?.uri === 'string' && !m.restrictions)
      .sort((a: Raw, b: Raw) => (b.isprimary ?? 0) - (a.isprimary ?? 0) || (a.rank ?? 0) - (b.rank ?? 0))
      .map((m: Raw) => m.uri)
      .slice(0, 8),
    label: strip(label?.textentryhtml)?.slice(0, 2000) ?? null,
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
      const query = validateString(body.query, 'query');
      if (query instanceof Response) return query;
      const size = validateInt(body.size ?? 15, 'size', 1, 30);
      if (size instanceof Response) return size;
      const from = validateInt(body.from ?? 0, 'from', 0, 5000);
      if (from instanceof Response) return from;

      const params = new URLSearchParams({ q: query, type: 'artobjects', size: String(size), from: String(from) });
      const found: Raw = await cachedUpstream(`${BASE_URL}/search?${params}`, NAME, { ttlSeconds: SEARCH_TTL, retries: 1 });
      const ids: number[] = (found?.hits?.hits ?? [])
        .map((h: Raw) => Number(h?._source?.objectid ?? h?._id))
        .filter((id: number) => Number.isInteger(id) && id > 0);

      const records = await cachedUpstreamMany(
        ids.map((id) => `${BASE_URL}/objects/${id}`),
        NAME,
        { ttlSeconds: OBJECT_TTL, retries: 1, concurrency: 6 }
      );
      const objects = records.flatMap((r) => (r.status === 'fulfilled' && r.value ? [trim(r.value)] : []));
      if (ids.length > 0 && objects.length === 0) {
        const first = records.find((r) => r.status === 'rejected') as PromiseRejectedResult | undefined;
        throw first?.reason ?? new Error(`${NAME} records could not be read`);
      }
      const total = typeof found?.hits?.total === 'number' ? found.hits.total : found?.hits?.total?.value ?? 0;
      return jsonResponse({ success: true, data: { total, objects } }, 200, req);
    }

    if (action === 'object') {
      const objectId = validateInt(body.objectId, 'objectId', 1, 99999999);
      if (objectId instanceof Response) return objectId;
      const o = await cachedUpstream(`${BASE_URL}/objects/${objectId}`, NAME, { ttlSeconds: OBJECT_TTL, retries: 1 });
      return jsonResponse({ success: true, data: trim(o) }, 200, req);
    }

    return errorResponse('Invalid action. Use "search" or "object".', 400, req);
  } catch (err) {
    return handleError(err, req);
  }
});

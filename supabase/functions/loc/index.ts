import { handleCors, jsonResponse, errorResponse, checkRateLimit, validateString, validateInt, optionalInt, fetchUpstream, handleError } from '../_shared/cors.ts';

// Library of Congress, Washington: open loc.gov JSON API, no key. Prints,
// photographs and drawings (Civil War photographs, fashion plates, broadsides),
// most with public-domain images: pictorial evidence.
const BASE_URL = 'https://www.loc.gov';
const NAME = 'Library of Congress';

Deno.serve(async (req) => {
  const corsResp = handleCors(req);
  if (corsResp) return corsResp;

  // loc.gov allows about 20 searches a minute per client.
  const rlResp = checkRateLimit(req, 20);
  if (rlResp) return rlResp;

  try {
    const body = await req.json();
    const { action } = body;

    if (action === 'search') {
      const query = validateString(body.query, 'query', 300);
      if (query instanceof Response) return query;
      const pageSize = validateInt(body.pageSize ?? 20, 'pageSize', 1, 100);
      if (pageSize instanceof Response) return pageSize;
      const page = validateInt(body.page ?? 1, 'page', 1, 500);
      if (page instanceof Response) return page;
      const yearFrom = optionalInt(body.yearFrom, 'yearFrom', 1, 3000);
      if (yearFrom instanceof Response) return yearFrom;
      const yearTo = optionalInt(body.yearTo, 'yearTo', 1, 3000);
      if (yearTo instanceof Response) return yearTo;

      // `at` asks for the results alone, which loc.gov answers much faster.
      const params = new URLSearchParams({ q: query, fo: 'json', c: String(pageSize), sp: String(page), at: 'results,pagination' });
      if (yearFrom !== undefined || yearTo !== undefined) {
        params.set('dates', `${yearFrom ?? 1}/${yearTo ?? 3000}`);
      }
      // The photos format: prints, photographs and illustrated books, not newspapers.
      const data = await fetchUpstream(`${BASE_URL}/photos/?${params.toString()}`, NAME, {}, 13_000);
      return jsonResponse(
        {
          success: true,
          data: { totalResults: data?.pagination?.of ?? 0, results: Array.isArray(data?.results) ? data.results : [] },
        },
        200,
        req
      );
    }

    if (action === 'object') {
      const itemId = validateString(body.itemId, 'itemId', 60);
      if (itemId instanceof Response) return itemId;
      if (!/^[\w.-]{1,60}$/.test(itemId)) return errorResponse('itemId is not a Library of Congress item id', 400, req);
      const data = await fetchUpstream(`${BASE_URL}/item/${itemId}/?fo=json&at=item,resources`, NAME, {}, 25_000);
      if (!data?.item) return errorResponse(`${NAME}: record not found`, 404, req);
      // An item record's own image list is often empty; its resources carry the pictures.
      const fromResources = Array.isArray(data.resources)
        ? data.resources.map((r: { image?: unknown }) => r?.image).filter((u: unknown) => typeof u === 'string')
        : [];
      const images = Array.isArray(data.item.image_url) && data.item.image_url.length ? data.item.image_url : fromResources;
      return jsonResponse({ success: true, data: { ...data.item, image_url: images } }, 200, req);
    }

    return errorResponse('Invalid action. Use "search" or "object".', 400, req);
  } catch (err) {
    return handleError(err, req);
  }
});

import { handleCors, jsonResponse, errorResponse, checkRateLimit, validateString, validateInt, optionalInt, fetchUpstream, handleError } from '../_shared/cors.ts';

// Wellcome Collection, London: open catalogue API, no key. Prints, drawings,
// manuscripts and early printed books, many with public-domain images:
// pictorial evidence of dress, trades and military life.
const BASE_URL = 'https://api.wellcomecollection.org/catalogue/v2/works';
const NAME = 'Wellcome Collection';
const INCLUDE = 'production,genres,contributors,notes,subjects';

Deno.serve(async (req) => {
  const corsResp = handleCors(req);
  if (corsResp) return corsResp;

  const rlResp = checkRateLimit(req, 60);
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
      // The API takes ISO dates, so CE years only; BCE is filtered by the app.
      const yearFrom = optionalInt(body.yearFrom, 'yearFrom', 1, 3000);
      if (yearFrom instanceof Response) return yearFrom;
      const yearTo = optionalInt(body.yearTo, 'yearTo', 1, 3000);
      if (yearTo instanceof Response) return yearTo;

      const params = new URLSearchParams({
        query,
        pageSize: String(pageSize),
        page: String(page),
        include: INCLUDE,
        // Pictures, books and manuscripts; not modern photographs of specimens.
        workType: 'k,a,h',
      });
      if (body.hasImage) params.set('items.locations.locationType', 'iiif-image');
      if (yearFrom !== undefined) params.set('production.dates.from', `${String(yearFrom).padStart(4, '0')}-01-01`);
      if (yearTo !== undefined) params.set('production.dates.to', `${String(yearTo).padStart(4, '0')}-12-31`);

      const data = await fetchUpstream(`${BASE_URL}?${params.toString()}`, NAME);
      return jsonResponse(
        { success: true, data: { totalResults: data?.totalResults ?? 0, results: data?.results ?? [] } },
        200,
        req
      );
    }

    if (action === 'object') {
      const workId = validateString(body.workId, 'workId', 20);
      if (workId instanceof Response) return workId;
      if (!/^[a-z0-9]{8}$/.test(workId)) return errorResponse('workId is not a Wellcome work id', 400, req);
      const data = await fetchUpstream(`${BASE_URL}/${workId}?include=${INCLUDE},items`, NAME);
      return jsonResponse({ success: true, data }, 200, req);
    }

    return errorResponse('Invalid action. Use "search" or "object".', 400, req);
  } catch (err) {
    return handleError(err, req);
  }
});

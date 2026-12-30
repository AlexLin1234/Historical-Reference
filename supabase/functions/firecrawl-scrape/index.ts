import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { handleCors, jsonResponse, errorResponse, checkRateLimit, handleError } from '../_shared/cors.ts';

/** Pages one caller may read per day, and the whole site per day. */
const PER_CALLER_PER_DAY = 25;
const SITE_PER_DAY = 300;

const SUPABASE_URL = Deno.env.get('SUPABASE_URL');
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const db = SUPABASE_URL && SERVICE_KEY
  ? createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } })
  : null;

async function callerKey(req: Request): Promise<string> {
  const ip =
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    req.headers.get('cf-connecting-ip') ||
    'unknown';
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`scrape:${ip}`));
  return Array.from(new Uint8Array(digest).slice(0, 12), (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Count this read against the daily caps, stored in the database so every
 * function instance shares them. Without a database the read is refused:
 * an unbounded scraper could spend the whole Firecrawl credit.
 */
async function withinDailyQuota(req: Request): Promise<boolean> {
  if (!db) return false;
  const { data, error } = await db.rpc('take_scrape_quota', {
    p_caller: await callerKey(req),
    p_per_caller: PER_CALLER_PER_DAY,
    p_total: SITE_PER_DAY,
  });
  if (error) {
    console.error('scrape quota check failed', error.message);
    return false;
  }
  return data === true;
}

const ALLOWED_DOMAINS = [
  'www.britishmuseum.org',
  'collections.louvre.fr',
  'americanhistory.si.edu',
  'www.nationalgallery.org.uk',
  'www.rijksmuseum.nl',
  'collections.mfa.org',
  'collections.royalarmouries.org',
];

function isAllowedUrl(urlStr: string): boolean {
  try {
    const parsed = new URL(urlStr);
    if (parsed.protocol !== 'https:') return false;
    return ALLOWED_DOMAINS.some(
      (d) => parsed.hostname === d
    );
  } catch {
    return false;
  }
}

Deno.serve(async (req) => {
  const corsResp = handleCors(req);
  if (corsResp) return corsResp;

  const rlResp = checkRateLimit(req, 10); // stricter limit for scraping
  if (rlResp) return rlResp;

  try {
    const apiKey = Deno.env.get('FIRECRAWL_API_KEY');
    if (!apiKey) {
      return errorResponse('Web scraping is not set up on this server (missing Firecrawl API key)', 503, req);
    }

    const body = await req.json();
    const { url } = body;

    if (!url || typeof url !== 'string' || url.length > 2000) {
      return errorResponse('url is required', 400, req);
    }

    if (!isAllowedUrl(url)) {
      return errorResponse('URL domain is not in the allowed list. Only known museum domains are permitted.', 400, req);
    }

    if (!(await withinDailyQuota(req))) {
      return errorResponse(
        `The daily limit for reading pages has been reached (${PER_CALLER_PER_DAY} per person, ${SITE_PER_DAY} for the site). Try again tomorrow.`,
        429,
        req
      );
    }

    const resp = await fetch('https://api.firecrawl.dev/v2/scrape', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        url,
        formats: ['markdown'],
        onlyMainContent: true,
        timeout: 30000,
      }),
    });

    const data = await resp.json().catch(() => null);
    if (!resp.ok || !data || data.success === false) {
      return errorResponse(
        `The page could not be scraped${data?.error ? `: ${String(data.error).slice(0, 200)}` : ''}`,
        502,
        req
      );
    }
    return jsonResponse({ success: true, data }, 200, req);
  } catch (err) {
    return handleError(err, req);
  }
});

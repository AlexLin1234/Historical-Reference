import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { fetchUpstream, UpstreamError } from './cors.ts';

/**
 * Museum responses cached in the upstream_cache table, shared by every
 * function instance. A fresh copy is served without calling the museum; when
 * the museum blocks us (403/429) a stale copy is served instead and the
 * museum is left alone for a cool-down, so we stop prolonging the block.
 * Without database credentials (local runs) it falls back to plain fetches.
 */

const SUPABASE_URL = Deno.env.get('SUPABASE_URL');
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const db = SUPABASE_URL && SERVICE_KEY
  ? createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } })
  : null;

const COOLDOWN_MS = 90_000;
/** Cache reads must never be the slow part. */
const READ_TIMEOUT_MS = 1500;
/** Rows untouched this long are pruned now and then. */
const PRUNE_AFTER_DAYS = 30;

interface Row {
  key: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  body: any;
  fetched_at: string;
}

export interface CacheOptions {
  init?: RequestInit;
  timeoutMs?: number;
  retries?: number;
  /** How long a stored copy counts as fresh. */
  ttlSeconds: number;
}

async function keyFor(url: string): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(url)));
  return 'u:' + Array.from(digest, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Keep the response fast: let writes finish after it is sent. */
function background(promise: Promise<unknown>): void {
  const p = promise.catch((err) => console.error('upstream cache write failed', err));
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (globalThis as any).EdgeRuntime?.waitUntil?.(p);
}

async function readRows(keys: string[]): Promise<Map<string, Row>> {
  const rows = new Map<string, Row>();
  if (!db || keys.length === 0) return rows;
  try {
    const query = db.from('upstream_cache').select('key, body, fetched_at').in('key', keys);
    const timeout = new Promise<null>((r) => setTimeout(() => r(null), READ_TIMEOUT_MS));
    const result = await Promise.race([query, timeout]);
    if (result && !result.error) for (const row of result.data as Row[]) rows.set(row.key, row);
  } catch (err) {
    console.error('upstream cache read failed', err);
  }
  return rows;
}

function write(key: string, body: unknown): void {
  if (!db) return;
  background(
    (async () => {
      const { error } = await db.from('upstream_cache').upsert({ key, body, fetched_at: new Date().toISOString() });
      if (error) throw error;
      if (Math.random() < 0.01) {
        const cutoff = new Date(Date.now() - PRUNE_AFTER_DAYS * 86_400_000).toISOString();
        await db.from('upstream_cache').delete().lt('fetched_at', cutoff);
      }
    })()
  );
}

const cooldownKey = (name: string) => `cooldown:${name}`;
// Per-instance copy, so a blocked museum is not looked up again on every call.
const localCooldown = new Map<string, number>();

function coolingUntil(name: string, rows: Map<string, Row>): number {
  const stored = rows.get(cooldownKey(name))?.body?.until;
  return Math.max(localCooldown.get(name) ?? 0, typeof stored === 'number' ? stored : 0);
}

function startCooldown(name: string): void {
  const until = Date.now() + COOLDOWN_MS;
  localCooldown.set(name, until);
  write(cooldownKey(name), { until });
}

const isFresh = (row: Row | undefined, ttlSeconds: number) =>
  !!row && Date.now() - Date.parse(row.fetched_at) < ttlSeconds * 1000;

const blocked = (err: unknown) =>
  err instanceof UpstreamError && (err.status === 429 || /returned 403/.test(err.message));

async function fetchWithRows(
  url: string,
  key: string,
  name: string,
  opts: CacheOptions,
  rows: Map<string, Row>
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
): Promise<any> {
  const row = rows.get(key);
  if (isFresh(row, opts.ttlSeconds)) return row!.body;
  if (coolingUntil(name, rows) > Date.now()) {
    if (row) return row.body;
    throw new UpstreamError(`${name} is limiting requests from this site; try again in a minute`, 503);
  }
  try {
    const body = await fetchUpstream(url, name, opts.init ?? {}, opts.timeoutMs, opts.retries);
    write(key, body);
    return body;
  } catch (err) {
    if (blocked(err)) {
      startCooldown(name);
      if (row) return row.body;
      throw new UpstreamError(`${name} is limiting requests from this site; try again in a minute`, 503);
    }
    // A museum that is down or slow: an old copy beats an error.
    if (row && err instanceof UpstreamError && err.status !== 404) return row.body;
    throw err;
  }
}

/** fetchUpstream through the shared cache. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function cachedUpstream(url: string, name: string, opts: CacheOptions): Promise<any> {
  const key = await keyFor(url);
  const rows = await readRows([key, cooldownKey(name)]);
  return fetchWithRows(url, key, name, opts, rows);
}

/**
 * Several URLs from one museum with a single cache lookup, fetched a few at
 * a time. Results are in order; a failure is a rejected entry.
 */
export async function cachedUpstreamMany(
  urls: string[],
  name: string,
  opts: CacheOptions & { concurrency?: number }
): Promise<PromiseSettledResult<unknown>[]> {
  const keys = await Promise.all(urls.map(keyFor));
  const rows = await readRows([...keys, cooldownKey(name)]);
  const results: PromiseSettledResult<unknown>[] = [];
  const step = opts.concurrency ?? 5;
  for (let i = 0; i < urls.length; i += step) {
    results.push(
      ...(await Promise.allSettled(
        urls.slice(i, i + step).map((url, j) => fetchWithRows(url, keys[i + j], name, opts, rows))
      ))
    );
  }
  return results;
}

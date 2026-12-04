/**
 * kit-links Edge Function: short links for large shared kits.
 *
 *   { action: "create", payload } → { id }   payload = a kit link's `k=` value
 *   { action: "get", id }         → { payload }
 *
 * The id is derived from the payload, so sharing the same kit twice gives the
 * same link and stores one row. Only genuine kit payloads are accepted: the
 * payload is decompressed (with a size cap) and checked before it is stored.
 */

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { handleCors, jsonResponse, errorResponse, checkRateLimit, validateString, handleError } from '../_shared/cors.ts';

const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
});

const MAX_PAYLOAD = 200_000;
const MAX_JSON = 2_000_000;
const ID = /^[A-Za-z0-9]{12}$/;
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

function fromBase64Url(text: string): Uint8Array {
  const b64 = text.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

/** Decompress with a running size cap; null when too large or not deflate. */
async function inflate(bytes: Uint8Array): Promise<string | null> {
  try {
    const reader = new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.length;
      if (total > MAX_JSON) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
    return new TextDecoder().decode(new Uint8Array(await new Blob(chunks as BlobPart[]).arrayBuffer()));
  } catch {
    return null;
  }
}

async function isKit(payload: string): Promise<boolean> {
  const json = await inflate(fromBase64Url(payload));
  if (!json) return false;
  try {
    const kit = JSON.parse(json);
    return kit?.v === 1 && Array.isArray(kit.a) && typeof kit.i === 'object' && kit.i !== null;
  } catch {
    return false;
  }
}

async function idFor(payload: string): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(payload)));
  return Array.from(digest.slice(0, 12), (b) => ALPHABET[b % ALPHABET.length]).join('');
}

Deno.serve(async (req) => {
  const corsResp = handleCors(req);
  if (corsResp) return corsResp;

  try {
    const body = await req.json();

    if (body.action === 'create') {
      // Writes are rarer and heavier than reads.
      const rl = checkRateLimit(req, 10);
      if (rl) return rl;
      const payload = validateString(body.payload, 'payload', MAX_PAYLOAD);
      if (payload instanceof Response) return payload;
      if (!/^[\w-]+$/.test(payload) || !(await isKit(payload))) {
        return errorResponse('payload is not a kit', 400, req);
      }
      const id = await idFor(payload);
      const { error } = await supabase
        .from('shared_kits')
        .upsert({ id, payload }, { onConflict: 'id', ignoreDuplicates: true });
      if (error) throw error;
      return jsonResponse({ success: true, data: { id } }, 200, req);
    }

    if (body.action === 'get') {
      const rl = checkRateLimit(req, 60);
      if (rl) return rl;
      const id = validateString(body.id, 'id', 12);
      if (id instanceof Response) return id;
      if (!ID.test(id)) return errorResponse('id is not a kit link id', 400, req);
      const { data, error } = await supabase.from('shared_kits').select('payload').eq('id', id).maybeSingle();
      if (error) throw error;
      if (!data) return errorResponse('This kit link was not found', 404, req);
      return jsonResponse({ success: true, data: { payload: data.payload } }, 200, req);
    }

    return errorResponse('Invalid action. Use "create" or "get".', 400, req);
  } catch (err) {
    return handleError(err, req);
  }
});

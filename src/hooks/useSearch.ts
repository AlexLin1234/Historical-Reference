'use client';

import { useEffect, useState } from 'react';
import type { MuseumSource, SearchFilters } from '@/types/artifact';
import type { VectorMatch } from '@/lib/api/vector-search';
import {
  combineResults,
  prepareSearch,
  searchSource,
  semanticSearch,
  type PreparedSearch,
  type SourceOutcome,
} from '@/lib/api/search';
import { DEFAULT_PAGE_SIZE } from '@/lib/constants';

/*
 * Each museum's answer is remembered on its own for the life of the tab, so
 * ticking or unticking a museum, going back from an artifact page or flipping
 * back a page asks only the museums whose answer is not known yet. Failures
 * are not remembered, so a retry asks again.
 */
const CACHE_LIMIT = 400;
const outcomes = new Map<string, SourceOutcome>();
const semantics = new Map<string, VectorMatch[]>();
/** Requests under way, so changing a filter mid-search does not repeat them. */
const inFlight = new Map<string, Promise<SourceOutcome>>();

function ask(prep: PreparedSearch, base: string, source: MuseumSource, page: number): Promise<SourceOutcome> {
  const key = sourceKey(base, source);
  const running = inFlight.get(key);
  if (running) return running;
  const request = searchSource(prep, source, page, DEFAULT_PAGE_SIZE).then((outcome) => {
    inFlight.delete(key);
    if (outcome.result) remember(outcomes, key, outcome);
    return outcome;
  });
  inFlight.set(key, request);
  return request;
}

function remember<T>(cache: Map<string, T>, key: string, value: T) {
  cache.delete(key);
  cache.set(key, value);
  if (cache.size > CACHE_LIMIT) cache.delete(cache.keys().next().value!);
}

/** Everything that changes a museum's answer, except which museums are asked. */
function baseKey(filters: SearchFilters, page: number): string {
  const { query, timePeriod, category, region, hasImage, literal } = filters;
  return JSON.stringify([query, timePeriod?.startYear, timePeriod?.endYear, category, region, hasImage, literal, page]);
}

const sourceKey = (base: string, source: MuseumSource) => `${source}|${base}`;
const semanticKey = (base: string, sources: MuseumSource[]) =>
  // The index is asked for one museum when only one is chosen, else for all.
  `${sources.length === 1 ? sources[0] : '*'}|${base}`;

/**
 * Runs the search described by `filters` + `page`. The inputs are the single
 * source of truth (they come from the URL); the hook only fetches and caches.
 * Results are shown as museums answer;
 * `retry` asks failed ones again.
 */
export function useSearch(filters: SearchFilters, page: number) {
  const hasQuery = filters.query.trim().length > 0 && filters.sources.length > 0;
  const prep = prepareSearch(filters);
  const base = baseKey(filters, page);
  const searchKey = hasQuery ? `${base}|${prep.sources.join(',')}|${filters.sort}` : null;

  // Bumped when an answer arrives or a retry starts, to re-read the caches.
  const [version, setVersion] = useState(0);
  // Museums that failed this search (not cached). Kept while museums are ticked
  // or the order changes, so only a retry or a new search asks them again.
  const [failures, setFailures] = useState<{ key: string; list: SourceOutcome[] }>({ key: '', list: [] });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!searchKey) return;
    let stale = false;
    // Museums that failed wait for a retry, which takes them off the list.
    const gaveUp = failures.key === base ? failures.list.map((o) => o.source) : [];
    const missing = prep.sources.filter((s) => !outcomes.has(sourceKey(base, s)) && !gaveUp.includes(s));
    for (const source of missing) {
      ask(prep, base, source, page).then((outcome) => {
        if (stale) return;
        if (!outcome.result) {
          setFailures((f) => ({
            key: base,
            list: [...(f.key === base ? f.list.filter((o) => o.source !== source) : []), outcome],
          }));
        }
        setVersion((v) => v + 1);
      });
    }
    const sKey = semanticKey(base, prep.sources);
    if (!semantics.has(sKey)) {
      semanticSearch(prep, page).then((matches) => {
        remember(semantics, sKey, matches);
        if (!stale) setVersion((v) => v + 1);
      });
    }
    return () => {
      stale = true;
    };
    // `searchKey` captures filters and page; `attempt` re-runs after a retry.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchKey, attempt]);

  if (!searchKey) return { results: null, isLoading: false, hasQuery, retry: () => {} };

  const failed = failures.key === base ? failures.list : [];
  const known: SourceOutcome[] = [];
  const pending: MuseumSource[] = [];
  for (const source of prep.sources) {
    const outcome = outcomes.get(sourceKey(base, source)) ?? failed.find((o) => o.source === source);
    if (outcome) known.push(outcome);
    else pending.push(source);
  }
  void version;
  const results =
    known.length > 0
      ? combineResults(prep, known, semantics.get(semanticKey(base, prep.sources)) ?? [], pending)
      : null;

  /** Ask one failed museum again, or all of them. */
  const retry = (source?: MuseumSource) => {
    setFailures((f) => ({ key: f.key, list: source ? f.list.filter((o) => o.source !== source) : [] }));
    setAttempt((n) => n + 1);
  };

  return { results, isLoading: results === null, hasQuery, retry };
}

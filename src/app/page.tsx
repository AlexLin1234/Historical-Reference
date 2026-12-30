'use client';

import { Suspense, useCallback, useMemo, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { SearchBar } from '@/components/search/SearchBar';
import { FilterPanel } from '@/components/search/FilterPanel';
import { SearchResults } from '@/components/search/SearchResults';
import { useSearch } from '@/hooks/useSearch';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { paramsToSearch, searchHref } from '@/lib/search/url';
import type { SearchFilters } from '@/types/artifact';

function SearchPage() {
  const router = useRouter();
  const params = useSearchParams();
  const queryString = params.toString();
  const { filters, page } = useMemo(
    () => paramsToSearch(new URLSearchParams(queryString)),
    [queryString]
  );
  const { results, isLoading, hasQuery, retry } = useSearch(filters, page);
  const resultsRef = useRef<HTMLDivElement>(null);
  useDocumentTitle(filters.query.trim() ? `${filters.query.trim()}: search` : null);

  // Every change is a navigation: the URL is the search state. A new search
  // or page adds a history entry; a filter tweak replaces the current one, so
  // Back leaves the search instead of undoing each tick.
  const go = useCallback(
    (update: Partial<SearchFilters>, nextPage = 1, replace = false) => {
      const href = searchHref({ ...filters, ...update }, nextPage);
      if (replace) router.replace(href, { scroll: false });
      else router.push(href, { scroll: false });
    },
    [router, filters]
  );

  const handlePageChange = useCallback(
    (newPage: number) => {
      go({}, newPage);
      resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
    [go]
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-8 text-center">
        <h1 className="mb-2 text-4xl font-bold tracking-tight">Reenactor&apos;s Reference</h1>
        <p className="text-lg text-steel dark:text-steel-light">
          Search historical artifacts across museum collections
        </p>
      </div>

      <div className="mb-6">
        <SearchBar
          key={filters.query}
          initialQuery={filters.query}
          onSearch={(query) => go({ query, literal: false })}
        />
      </div>

      <div className="mb-8">
        <FilterPanel filters={filters} onFilterChange={(update) => go(update, 1, true)} />
      </div>

      <div ref={resultsRef} className="scroll-mt-20">
        <SearchResults
          results={results}
          filters={filters}
          isLoading={isLoading}
          hasQuery={hasQuery}
          currentPage={page}
          onPageChange={handlePageChange}
          onRetry={retry}
          onSearch={go}
        />
      </div>
    </div>
  );
}

export default function Home() {
  return (
    <Suspense>
      <SearchPage />
    </Suspense>
  );
}

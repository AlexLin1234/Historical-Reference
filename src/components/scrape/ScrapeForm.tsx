'use client';

import { useState, FormEvent } from 'react';
import { ExternalLink, Link2 } from 'lucide-react';
import { scrapeUrl } from '@/lib/api/firecrawl';
import { normalizeScrapeResult } from '@/lib/normalizers/scrape';
import { looksLikeResultsPage, SCRAPABLE_MUSEUMS, scrapableMuseumFor } from '@/lib/constants';
import type { NormalizedArtifact } from '@/types/artifact';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { ErrorMessage } from '@/components/ui/ErrorMessage';

interface ScrapeFormProps {
  onScrapeComplete: (artifact: Partial<NormalizedArtifact>) => void;
  onLoadingChange: (loading: boolean) => void;
}

/**
 * Reads one object page from a museum without an API. The user finds the
 * object on the museum's own site and pastes its address here.
 */
export function ScrapeForm({ onScrapeComplete, onLoadingChange }: ScrapeFormProps) {
  const [url, setUrl] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const museum = scrapableMuseumFor(url);
  const problem = !url.trim()
    ? null
    : !museum
      ? 'Paste an https address from one of the museums listed below.'
      : looksLikeResultsPage(url)
        ? 'This looks like a search results page. Open one object and paste that page’s address.'
        : null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!museum || problem) return;
    const target = url.trim();

    setIsLoading(true);
    onLoadingChange(true);
    setError(null);

    try {
      const response = await scrapeUrl(target);
      onScrapeComplete(normalizeScrapeResult(response.data.markdown, target, response.data.metadata));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setIsLoading(false);
      onLoadingChange(false);
    }
  };

  return (
    <div className="space-y-4">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="scrape-url" className="mb-2 block text-sm font-medium text-steel dark:text-steel-light">
            Object page address
          </label>
          <div className="relative">
            <Link2 className="absolute left-4 top-1/2 -translate-y-1/2 text-steel dark:text-steel-light" size={20} aria-hidden />
            <input
              type="url"
              id="scrape-url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder={SCRAPABLE_MUSEUMS[0].example}
              required
              aria-invalid={problem ? true : undefined}
              aria-describedby="scrape-url-help"
              className="w-full rounded-lg border border-black/20 bg-white px-12 py-3 outline-none transition-all placeholder:text-steel/60 focus:border-brass focus:ring-2 focus:ring-brass/20 dark:border-white/20 dark:bg-ink dark:placeholder:text-steel-light/60 dark:focus:border-brass-light"
            />
          </div>
          <p id="scrape-url-help" className={`mt-2 text-xs ${problem ? 'text-red-700 dark:text-red-400' : 'text-steel dark:text-steel-light'}`}>
            {problem ?? (museum ? `Will read this ${museum.name} page.` : 'Find an object on the museum’s site, open it, and paste the address.')}
          </p>
        </div>

        <button
          type="submit"
          disabled={isLoading || !museum || !!problem}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-brass px-6 py-3 font-medium text-white transition-colors hover:bg-brass-dark disabled:opacity-50 dark:bg-brass-light dark:text-ink dark:hover:bg-brass-light/80"
        >
          {isLoading ? (
            <>
              <LoadingSpinner size={20} />
              Reading the page…
            </>
          ) : (
            'Read this page'
          )}
        </button>
      </form>

      {error && <ErrorMessage message={error} />}

      <div>
        <h2 className="mb-2 text-sm font-medium">Museums that can be read</h2>
        <ul className="grid gap-2 sm:grid-cols-2">
          {SCRAPABLE_MUSEUMS.map((m) => (
            <li key={m.host} className="rounded border border-black/10 p-3 text-sm dark:border-white/10">
              <a
                href={m.searchUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-brass-dark underline-offset-2 hover:underline dark:text-brass-light"
              >
                {m.name}
                <ExternalLink size={12} aria-hidden />
                <span className="sr-only">(search on the museum’s site, opens in a new tab)</span>
              </a>
              <p className="text-xs text-steel dark:text-steel-light">{m.description}</p>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

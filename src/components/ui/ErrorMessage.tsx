import { AlertTriangle } from 'lucide-react';

interface ErrorMessageProps {
  message: string;
  /** Longer reasons, shown on request. */
  details?: { text: string; onRetry?: () => void }[];
  retryLabel?: string;
  onRetry?: () => void;
}

export function ErrorMessage({ message, details, retryLabel = 'Retry', onRetry }: ErrorMessageProps) {
  return (
    <div
      role="alert"
      className="flex items-start gap-3 rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-red-800 dark:border-red-800 dark:bg-red-950/30 dark:text-red-300"
    >
      <AlertTriangle size={20} className="mt-0.5 shrink-0" aria-hidden />
      <div className="flex-1 text-sm">
        <p>{message}</p>
        {details && details.length > 0 && (
          <details className="mt-1">
            <summary className="cursor-pointer text-xs underline">Why</summary>
            <ul className="mt-1 space-y-0.5 text-xs">
              {details.map((d) => (
                <li key={d.text}>
                  {d.text}{' '}
                  {d.onRetry && (
                    <button type="button" onClick={d.onRetry} className="font-medium underline hover:no-underline">
                      Retry
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
      {onRetry && (
        <button type="button" onClick={onRetry} className="shrink-0 text-sm font-medium underline hover:no-underline">
          {retryLabel}
        </button>
      )}
    </div>
  );
}

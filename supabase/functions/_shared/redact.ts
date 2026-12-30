/**
 * Some museum APIs repeat the caller's key inside the links they return
 * (Harvard's `info.next`, each Europeana item's `link`). Remove it before the
 * response goes to a browser.
 */
export function withoutKey<T>(data: T, key: string): T {
  if (!key) return data;
  return JSON.parse(JSON.stringify(data).replaceAll(key, 'REMOVED'));
}

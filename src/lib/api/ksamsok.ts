import { invokeFunction } from './invoke';

/** K-samsök values are plain strings or `{ "xml:lang": "sv", content }`. */
export type KsText = string | number | { content?: string | number; 'xml:lang'?: string };
type OneOrMany<T> = T | T[];

export interface KsImage {
  'pres:src'?: OneOrMany<{ type?: string; content?: string }>;
  'pres:mediaLicense'?: KsText;
  'pres:mediaUrl'?: KsText;
}

export interface KsContext {
  'pres:event'?: KsText;
  'pres:placeLabel'?: KsText;
  'pres:timeLabel'?: KsText;
  'pres:nameLabel'?: KsText;
}

export interface KsItem {
  'pres:entityUri': string;
  'pres:id'?: KsText;
  'pres:idLabel'?: KsText;
  'pres:itemLabel'?: KsText;
  'pres:type'?: KsText;
  'pres:description'?: OneOrMany<KsText>;
  'pres:tag'?: OneOrMany<KsText>;
  'pres:context'?: OneOrMany<KsContext>;
  'pres:image'?: OneOrMany<KsImage>;
  'pres:organization'?: KsText;
}

export interface KsSearchResponse {
  totalHits: number;
  records: KsItem[];
}

interface KsSearchParams {
  /** Groups of alternative words; see `translatedTermGroups`. */
  terms: string[][];
  hits?: number;
  start?: number;
  hasImage?: boolean;
  yearFrom?: number;
  yearTo?: number;
}

const LABEL = 'K-samsök (Swedish museums)';

export async function searchKsamsok(params: KsSearchParams): Promise<KsSearchResponse> {
  return invokeFunction('ksamsok', { action: 'search', ...params }, LABEL);
}

export async function getKsamsokItem(uri: string): Promise<KsItem> {
  return invokeFunction('ksamsok', { action: 'object', uri }, LABEL);
}

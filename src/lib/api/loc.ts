import { invokeFunction } from './invoke';

/** A loc.gov search result or item record (the fields the app reads). */
export interface LocItem {
  id?: string;
  url?: string;
  title?: string;
  date?: string;
  description?: string[];
  summary?: string[];
  image_url?: string[];
  original_format?: string[];
  contributor?: string[];
  contributor_names?: string[];
  location?: string[];
  subject?: string[];
  medium?: string[];
  call_number?: string[];
  created_published?: string[];
  rights_advisory?: string[];
  item?: {
    created_published?: string | string[];
    created_published_date?: string;
    medium?: string | string[];
    call_number?: string | string[];
    contributors?: string[];
    rights_advisory?: string | string[];
  };
}

export interface LocSearchResponse {
  totalResults: number;
  results: LocItem[];
}

interface LocSearchParams {
  query: string;
  pageSize?: number;
  page?: number;
  yearFrom?: number;
  yearTo?: number;
}

export async function searchLoc(params: LocSearchParams): Promise<LocSearchResponse> {
  return invokeFunction('loc', { action: 'search', ...params }, 'Library of Congress');
}

export async function getLocItem(itemId: string): Promise<LocItem> {
  return invokeFunction('loc', { action: 'object', itemId }, 'Library of Congress');
}

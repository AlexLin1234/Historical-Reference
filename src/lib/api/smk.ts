import { invokeFunction } from './invoke';

export interface SmkItem {
  id: string;
  object_number: string;
  titles?: { title: string; language?: string; type?: string }[];
  artist?: string[];
  production?: { creator?: string; creator_nationality?: string; creator_date_of_birth?: string; creator_date_of_death?: string }[];
  production_date?: { start?: string; end?: string; period?: string }[];
  object_names?: { name: string }[];
  techniques?: string[];
  materials?: string[];
  dimensions?: { part?: string; type?: string; unit?: string; value?: string; notes?: string }[];
  responsible_department?: string | null;
  credit_line?: string[];
  content_description?: string[] | null;
  image_thumbnail?: string | null;
  image_native?: string | null;
  has_image?: boolean;
  frontend_url?: string;
  public_domain?: boolean;
}

export interface SmkSearchResponse {
  found: number;
  items: SmkItem[];
}

interface SmkSearchParams {
  /** Groups of alternative words; see `translatedTermGroups`. */
  terms: string[][];
  rows?: number;
  offset?: number;
  hasImage?: boolean;
  yearFrom?: number;
  yearTo?: number;
}

const LABEL = 'SMK (National Gallery of Denmark)';

export async function searchSmk(params: SmkSearchParams): Promise<SmkSearchResponse> {
  return invokeFunction('smk-museum', { action: 'search', ...params }, LABEL);
}

export async function getSmkItem(objectNumber: string): Promise<SmkItem> {
  return invokeFunction('smk-museum', { action: 'object', objectNumber }, LABEL);
}

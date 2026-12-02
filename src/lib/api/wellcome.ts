import { invokeFunction } from './invoke';

interface Labelled {
  label: string;
}

export interface WellcomeWork {
  id: string;
  title?: string;
  description?: string;
  physicalDescription?: string | null;
  referenceNumber?: string | null;
  workType?: Labelled & { id: string };
  production?: { label?: string; dates?: Labelled[]; places?: Labelled[]; agents?: Labelled[] }[];
  contributors?: { agent: Labelled; primary?: boolean }[];
  genres?: Labelled[];
  subjects?: Labelled[];
  notes?: { noteType?: Labelled; contents?: string[] }[];
  thumbnail?: { url?: string; license?: { id?: string } };
}

export interface WellcomeSearchResponse {
  totalResults: number;
  results: WellcomeWork[];
}

interface WellcomeSearchParams {
  query: string;
  pageSize?: number;
  page?: number;
  hasImage?: boolean;
  yearFrom?: number;
  yearTo?: number;
}

export async function searchWellcome(params: WellcomeSearchParams): Promise<WellcomeSearchResponse> {
  return invokeFunction('wellcome', { action: 'search', ...params }, 'Wellcome Collection');
}

export async function getWellcomeWork(workId: string): Promise<WellcomeWork> {
  return invokeFunction('wellcome', { action: 'object', workId }, 'Wellcome Collection');
}

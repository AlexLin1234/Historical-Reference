import { invokeFunction } from './invoke';

/** A Princeton record as trimmed by the princeton-museum function. */
export interface PrincetonObject {
  objectid: number;
  objectnumber: string | null;
  title: string | null;
  displaydate: string | null;
  datebegin: number | null;
  dateend: number | null;
  culture: string | null;
  period: string | null;
  classification: string | null;
  department: string | null;
  medium: string | null;
  dimensions: string | null;
  maker: string | null;
  creditline: string | null;
  places: string[];
  /** IIIF image bases. */
  images: string[];
  label: string | null;
}

export interface PrincetonSearchResponse {
  total: number;
  objects: PrincetonObject[];
}

const LABEL = 'Princeton University Art Museum';

export async function searchPrinceton(params: { query: string; size: number; from: number }): Promise<PrincetonSearchResponse> {
  return invokeFunction('princeton-museum', { action: 'search', ...params }, LABEL);
}

export async function getPrincetonObject(objectId: string | number): Promise<PrincetonObject> {
  return invokeFunction('princeton-museum', { action: 'object', objectId: Number(objectId) }, LABEL);
}

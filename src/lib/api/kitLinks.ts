import { invokeFunction } from './invoke';

/** Store a kit link's compressed payload and get a short id for it. */
export async function createShortKitLink(payload: string): Promise<string> {
  const data = await invokeFunction<{ id: string }>('kit-links', { action: 'create', payload }, 'Short links');
  return data.id;
}

/** The compressed payload behind a short kit link. */
export async function getShortKitLink(id: string): Promise<string> {
  const data = await invokeFunction<{ payload: string }>('kit-links', { action: 'get', id }, 'Short links');
  return data.payload;
}

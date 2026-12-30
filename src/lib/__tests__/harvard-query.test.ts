import { describe, expect, it } from 'vitest';
import { phraseValue, safeQueryText } from '../../../supabase/functions/harvard-museum/query';

describe('Harvard query text', () => {
  it('keeps words, phrases and exclusions', () => {
    expect(safeQueryText('sword -replica')).toBe('sword -replica');
    expect(safeQueryText('"long sword" OR dagger')).toBe('"long sword" OR dagger');
  });

  it('drops query syntax that could change the search', () => {
    expect(safeQueryText('a) OR (culture:*')).toBe('a OR culture');
    expect(safeQueryText('title:foo^2 bar~')).toBe('title foo 2 bar');
    expect(safeQueryText('mail-shirt')).toBe('mail shirt');
  });

  it('closes unpaired quotes and trims dangling operators', () => {
    expect(safeQueryText('"long sword')).toBe('long sword');
    expect(safeQueryText('helmet AND')).toBe('helmet');
    expect(safeQueryText('OR')).toBe('');
  });

  it('keeps quotes out of place names', () => {
    expect(phraseValue('Italy" OR culture:"x')).toBe('Italy  OR culture: x');
  });
});

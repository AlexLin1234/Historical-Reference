import { expect, it } from 'vitest';
import { withoutKey } from '../../../supabase/functions/_shared/redact';

it('removes the API key wherever a museum echoes it', () => {
  const data = { info: { next: 'https://x.org/?apikey=s3cret&page=2' }, items: [{ link: 'https://y.org/?wskey=s3cret' }], n: 1 };
  const out = withoutKey(data, 's3cret');
  expect(JSON.stringify(out)).not.toContain('s3cret');
  expect(out.n).toBe(1);
  expect(withoutKey(data, '')).toBe(data);
});

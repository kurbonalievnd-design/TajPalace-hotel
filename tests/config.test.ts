import { afterEach, describe, expect, it, vi } from 'vitest';
import { siteUrl } from '@/lib/config';

afterEach(() => vi.unstubAllEnvs());

describe('siteUrl', () => {
  it('joins the configured origin and a path without doubled slashes', () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://tajpalacehotel.tj/');
    expect(siteUrl('/ru')).toBe('https://tajpalacehotel.tj/ru');
  });

  it('falls back to localhost when nothing is configured', () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', '');
    expect(siteUrl('/ru')).toBe('http://localhost:3000/ru');
  });
});

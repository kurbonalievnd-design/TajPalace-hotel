import { describe, expect, it } from 'vitest';
import { rateLimit } from '@/lib/rate-limit';

describe('rateLimit', () => {
  it('allows the limit, refuses the next attempt, and recovers after the window', () => {
    for (let i = 0; i < 5; i++) expect(rateLimit('ip-1', 5, 1000, 100)).toBe(true);
    expect(rateLimit('ip-1', 5, 1000, 200)).toBe(false);
    expect(rateLimit('ip-2', 5, 1000, 200)).toBe(true);
    expect(rateLimit('ip-1', 5, 1000, 1200)).toBe(true);
  });
});

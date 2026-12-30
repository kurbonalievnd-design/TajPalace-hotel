import { describe, expect, it } from 'vitest';
import { pickClientIp } from '../src/lib/client-ip';

const from = (headers: Record<string, string>) => (name: string) => headers[name] ?? null;

describe('pickClientIp', () => {
  it('takes the address added by our own reverse proxy', () => {
    expect(pickClientIp(from({ 'x-forwarded-for': '6.6.6.6, 203.0.113.7' }), false)).toBe('203.0.113.7');
  });

  it('ignores cf-connecting-ip when not on Render: the visitor can send that header', () => {
    const headers = from({ 'cf-connecting-ip': '6.6.6.6', 'x-forwarded-for': '203.0.113.7' });
    expect(pickClientIp(headers, false)).toBe('203.0.113.7');
  });

  it('on Render takes the visitor address set by Cloudflare, not the last proxy', () => {
    const headers = from({ 'cf-connecting-ip': '203.0.113.7', 'x-forwarded-for': '203.0.113.7, 10.0.0.1' });
    expect(pickClientIp(headers, true)).toBe('203.0.113.7');
  });

  it('falls back to the forwarded address, then to "local"', () => {
    expect(pickClientIp(from({ 'x-forwarded-for': '203.0.113.7' }), true)).toBe('203.0.113.7');
    expect(pickClientIp(from({}), true)).toBe('local');
  });
});

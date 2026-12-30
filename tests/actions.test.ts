import { beforeAll, describe, expect, it, vi } from 'vitest';
import { bookAction, changeAction } from '@/app/actions';
import { createBooking, getBooking, parseBooking, today } from '@/lib/bookings';
import { ROOMS_SEED } from '@/lib/catalog-seed';
import { createMemoryDb, type Db } from '@/lib/db';

const shared = vi.hoisted(() => ({ db: undefined as unknown }));
// Only the Next.js request context and the database location are replaced.
const visitor = vi.hoisted(() => ({ ip: '203.0.113.7' }));
vi.mock('next/headers', () => ({ headers: async () => new Headers({ 'x-forwarded-for': visitor.ip }) }));
vi.mock('next/navigation', () => ({ redirect: (to: string) => { throw new Error(`redirect:${to}`); } }));
vi.mock('next/server', () => ({ after: () => {} }));
vi.mock('@/lib/db', async (original) => ({
  ...(await original<typeof import('@/lib/db')>()),
  getDb: async () => shared.db,
}));

beforeAll(async () => { shared.db = (await createMemoryDb()) as Db; });

const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
const submit = (over: Record<string, string> = {}) => {
  const form = new FormData();
  const values = {
    lang: 'ru', roomType: 'standard', checkIn: day(10), checkOut: day(12), guests: '2',
    name: 'Guest', email: 'guest@example.com', phone: '+992900000000', ...over,
  };
  for (const [key, value] of Object.entries(values)) form.set(key, value);
  return bookAction({ attempt: 0 }, form);
};

describe('bookAction', () => {
  it('does not count mistakes toward the limit, but limits real bookings', async () => {
    for (let i = 0; i < 8; i++) await submit({ email: 'typo' });
    for (let i = 0; i < 5; i++) await expect(submit()).rejects.toThrow('redirect:/ru/booking/');
    expect((await submit()).error).toContain('Слишком много попыток');
  });
});

describe('changeAction', () => {
  it("keeps the guest's language when the hotel changes the booking on the Russian page", async () => {
    const db = shared.db as Db;
    const parsed = parseBooking({
      lang: 'en', roomType: 'suite', checkIn: day(20), checkOut: day(22), guests: '2',
      name: 'Guest', email: 'guest@example.com', phone: '+992900000000',
    }, today(), ROOMS_SEED);
    if (!parsed.ok) throw new Error(parsed.error);
    const created = await createBooking(db, parsed.value, today());
    if (!created.ok) throw new Error(created.error);

    const form = new FormData();
    const values = { lang: 'ru', token: created.token, roomType: 'suite', checkIn: day(20), checkOut: day(23), guests: '2', phone: '+992900000000' };
    for (const [key, value] of Object.entries(values)) form.set(key, value);
    visitor.ip = '203.0.113.8';
    await expect(changeAction({ attempt: 0 }, form)).rejects.toThrow('redirect:/ru/booking/');

    expect(await getBooking(db, created.token)).toMatchObject({ lang: 'en', checkOut: day(23) });
  });
});

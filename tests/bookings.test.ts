import { beforeEach, describe, expect, it } from 'vitest';
import { cancelBooking, createBooking, getBooking, parseBooking, updateBooking } from '@/lib/bookings';
import { ROOMS_SEED } from '@/lib/catalog-seed';
import { createMemoryDb, type Db } from '@/lib/db';

const TODAY = '2027-03-01';
const suite = ROOMS_SEED.find((r) => r.id === 'suite')!;

const raw = (over: Record<string, string> = {}) => ({
  roomType: 'suite', checkIn: '2027-03-10', checkOut: '2027-03-12', guests: '2',
  name: 'Фаридун', email: 'guest@example.com', phone: '+992 900 00 00 00', comment: '', lang: 'ru',
  ...over,
});

const input = (over: Record<string, string> = {}) => {
  const parsed = parseBooking(raw(over), TODAY, ROOMS_SEED);
  if (!parsed.ok) throw new Error(parsed.error);
  return parsed.value;
};

const book = async (db: Db, over: Record<string, string> = {}) => {
  const result = await createBooking(db, input(over), TODAY);
  if (!result.ok) throw new Error(result.error);
  return result;
};

describe('parseBooking', () => {
  it.each([
    [{ name: '  ' }, 'required'],
    [{ email: 'not-an-email' }, 'email'],
    [{ email: 'a@b.com\nBcc: x@y.com' }, 'email'],
    [{ phone: 'call me' }, 'phone'],
    [{ roomType: 'penthouse' }, 'room'],
    [{ checkIn: '2027-02-28' }, 'dates'],
    [{ checkOut: '2027-03-10' }, 'dates'],
    [{ checkIn: '2027-02-30' }, 'dates'],
    [{ checkOut: '2027-05-10' }, 'dates'],
    [{ guests: '0' }, 'guests'],
    [{ guests: '1.5' }, 'guests'],
    [{ guests: String(suite.capacity + 1) }, 'guests'],
  ])('rejects %j as %s', (over, error) => {
    expect(parseBooking(raw(over), TODAY, ROOMS_SEED)).toEqual({ ok: false, error });
  });

  it('accepts a year typed with two digits', () => {
    expect(input({ checkIn: '0027-03-10', checkOut: '0027-03-12' })).toMatchObject({ checkIn: '2027-03-10', checkOut: '2027-03-12' });
  });

  it('removes line breaks from the name and falls back to Russian', () => {
    const value = input({ name: 'Али\r\nBcc: x', lang: 'de' });
    expect(value.name).toBe('Али Bcc: x');
    expect(value.lang).toBe('ru');
  });
});

describe('bookings', () => {
  let db: Db;
  beforeEach(async () => { db = await createMemoryDb(); });

  it('stores a booking that can be read back only with its token', async () => {
    const { booking, token } = await book(db);
    expect(await getBooking(db, token)).toEqual(booking);
    expect(booking).toMatchObject({ checkIn: '2027-03-10', checkOut: '2027-03-12', status: 'confirmed', guests: 2 });
    expect(await getBooking(db, 'wrong')).toBeNull();
    const [row] = await db.query<{ token_hash: string }>('SELECT token_hash FROM bookings');
    expect(row.token_hash).not.toBe(token);
  });

  it('refuses more bookings than there are rooms, but allows back-to-back stays', async () => {
    for (let i = 0; i < suite.quantity; i++) await book(db);
    expect(await createBooking(db, input({ checkIn: '2027-03-11', checkOut: '2027-03-13' }), TODAY))
      .toEqual({ ok: false, error: 'soldout' });
    await book(db, { checkIn: '2027-03-12', checkOut: '2027-03-14' });
  });

  it('gives the last room to only one of two simultaneous guests', async () => {
    for (let i = 0; i < suite.quantity - 1; i++) await book(db);
    const results = await Promise.all([createBooking(db, input(), TODAY), createBooking(db, input(), TODAY)]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
  });

  it('does not count a booking against itself when it is changed', async () => {
    for (let i = 0; i < suite.quantity - 1; i++) await book(db);
    const { token } = await book(db);
    const result = await updateBooking(db, token, input({ checkOut: '2027-03-13' }), TODAY);
    expect(result).toMatchObject({ ok: true, booking: { checkOut: '2027-03-13' } });
  });

  it('does not change or cancel a cancelled booking', async () => {
    const { token } = await book(db);
    expect(await cancelBooking(db, token, TODAY)).toMatchObject({ ok: true, booking: { status: 'cancelled' } });
    expect(await cancelBooking(db, token, TODAY)).toEqual({ ok: false, error: 'closed' });
    expect(await updateBooking(db, token, input(), TODAY)).toEqual({ ok: false, error: 'closed' });
  });

  it('does not change a stay that has already started', async () => {
    const { token } = await book(db);
    expect(await cancelBooking(db, token, '2027-03-11')).toEqual({ ok: false, error: 'closed' });
  });

  it('keeps the agreed nightly price until the room type changes', async () => {
    const { token, booking } = await book(db);
    expect(booking.priceTjs).toBe(1100);
    await db.query('UPDATE rooms SET price_tjs = price_tjs + 100');
    expect(await updateBooking(db, token, input({ checkOut: '2027-03-13' }), TODAY))
      .toMatchObject({ ok: true, booking: { priceTjs: 1100 } });
    expect(await updateBooking(db, token, input({ roomType: 'deluxe' }), TODAY))
      .toMatchObject({ ok: true, booking: { priceTjs: 1000 } });
  });

  it('reports an unknown token', async () => {
    expect(await cancelBooking(db, 'nope', TODAY)).toEqual({ ok: false, error: 'notfound' });
  });
});

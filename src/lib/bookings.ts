import { createHash, randomBytes } from 'node:crypto';
import { findRoom, type Room } from './catalog';
import { DAY, datesAreValid, fixShortYear, toDate, toTime } from './dates';
import type { Db } from './db';
import { DEFAULT_LANG, isLang, type Lang } from './i18n';

export type BookingError = 'required' | 'email' | 'phone' | 'dates' | 'guests' | 'room' | 'soldout' | 'closed' | 'notfound';

export interface BookingInput {
  roomType: string;
  checkIn: string;
  checkOut: string;
  guests: number;
  name: string;
  email: string;
  phone: string;
  comment: string;
  lang: Lang;
}

export interface Booking extends BookingInput {
  id: number;
  status: 'confirmed' | 'cancelled';
  /** Somoni per night, agreed when booking; null for bookings made before prices existed. */
  priceTjs: number | null;
}

type Failure = { ok: false; error: BookingError };

/** Today at the hotel (Dushanbe), as YYYY-MM-DD. */
export const today = (now = new Date()): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dushanbe' }).format(now);

/** Trim, and collapse line breaks and control characters into single spaces. */
const oneLine = (value = '') => value.replace(/[\u0000-\u001f\u007f\s]+/g, ' ').trim();

/** The guest's name and contacts, the same rules for bookings and service requests. */
export function parseContact(raw: Record<string, string>):
  { ok: true; value: { name: string; email: string; phone: string; comment: string; lang: Lang } } | Failure {
  const fail = (error: BookingError): Failure => ({ ok: false, error });
  const name = oneLine(raw.name);
  const email = (raw.email ?? '').trim();
  const phone = oneLine(raw.phone);

  if (!name || !email || !phone || name.length > 100) return fail('required');
  if (email.length > 254 || !/^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/.test(email)) return fail('email');
  if (!/^[+\d\s()-]{5,40}$/.test(phone)) return fail('phone');

  return {
    ok: true,
    value: {
      name, email, phone,
      comment: (raw.comment ?? '').trim().slice(0, 1000),
      lang: isLang(raw.lang) ? raw.lang : DEFAULT_LANG,
    },
  };
}

export function parseBooking(
  raw: Record<string, string>,
  todayDate: string,
  rooms: Pick<Room, 'id' | 'capacity'>[],
): { ok: true; value: BookingInput } | Failure {
  const fail = (error: BookingError): Failure => ({ ok: false, error });
  const { roomType = '', guests = '' } = raw;
  const checkIn = fixShortYear(raw.checkIn ?? '');
  const checkOut = fixShortYear(raw.checkOut ?? '');

  if (!roomType || !checkIn || !checkOut || !guests) return fail('required');
  const contact = parseContact(raw);
  if (!contact.ok) return contact;

  const room = rooms.find((candidate) => candidate.id === roomType);
  if (!room) return fail('room');

  if (!datesAreValid(checkIn, checkOut, todayDate)) return fail('dates');

  const count = Number(guests);
  if (!Number.isInteger(count) || count < 1 || count > room.capacity) return fail('guests');

  return { ok: true, value: { roomType, checkIn, checkOut, guests: count, ...contact.value } };
}

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

const COLUMNS = `id, room_type AS "roomType", check_in::text AS "checkIn", check_out::text AS "checkOut",
  guests, name, email, phone, comment, lang, status,
  price_tjs AS "priceTjs"`;

/** The room category if one of its rooms is free on every night, otherwise null. */
async function freeRoom(tx: Db, input: BookingInput, ignoreId = 0): Promise<Room | null> {
  const room = await findRoom(tx, input.roomType);
  if (!room) return null;
  // One writer per room type at a time, so two guests cannot take the last room together.
  await tx.query('SELECT pg_advisory_xact_lock(hashtext($1))', [input.roomType]);
  const overlapping = await tx.query<{ checkIn: string; checkOut: string }>(
    `SELECT check_in::text AS "checkIn", check_out::text AS "checkOut" FROM bookings
     WHERE room_type = $1 AND status = 'confirmed' AND check_in < $3 AND check_out > $2 AND id <> $4`,
    [input.roomType, input.checkIn, input.checkOut, ignoreId],
  );
  for (let night = toTime(input.checkIn); night < toTime(input.checkOut); night += DAY) {
    const date = toDate(night);
    const taken = overlapping.filter((b) => b.checkIn <= date && date < b.checkOut).length;
    if (taken >= room.quantity) return null;
  }
  return room;
}

export async function createBooking(
  db: Db,
  input: BookingInput,
  todayDate: string,
): Promise<{ ok: true; booking: Booking; token: string } | Failure> {
  if (input.checkIn < todayDate) return { ok: false, error: 'dates' };
  const token = randomBytes(32).toString('base64url');
  return db.transaction(async (tx) => {
    const room = await freeRoom(tx, input);
    if (!room) return { ok: false as const, error: 'soldout' as const };
    const [booking] = await tx.query<Booking>(
      `INSERT INTO bookings (token_hash, room_type, check_in, check_out, guests, name, email, phone, comment, lang, price_tjs)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING ${COLUMNS}`,
      [hashToken(token), input.roomType, input.checkIn, input.checkOut, input.guests,
        input.name, input.email, input.phone, input.comment, input.lang, room.priceTjs],
    );
    return { ok: true as const, booking, token };
  });
}

export async function getBooking(db: Db, token: string): Promise<Booking | null> {
  const [booking] = await db.query<Booking>(`SELECT ${COLUMNS} FROM bookings WHERE token_hash = $1`, [hashToken(token)]);
  return booking ?? null;
}

/** A booking can be changed while it is confirmed and the stay has not started before today. */
export const isOpen = (booking: Booking, todayDate: string) =>
  booking.status === 'confirmed' && booking.checkIn >= todayDate;

async function lockOpenBooking(tx: Db, token: string, todayDate: string): Promise<Booking | BookingError> {
  const [booking] = await tx.query<Booking>(
    `SELECT ${COLUMNS} FROM bookings WHERE token_hash = $1 FOR UPDATE`, [hashToken(token)]);
  if (!booking) return 'notfound';
  return isOpen(booking, todayDate) ? booking : 'closed';
}

export async function updateBooking(
  db: Db,
  token: string,
  input: BookingInput,
  todayDate: string,
): Promise<{ ok: true; booking: Booking } | Failure> {
  return db.transaction(async (tx) => {
    const current = await lockOpenBooking(tx, token, todayDate);
    if (typeof current === 'string') return { ok: false as const, error: current };
    const room = await freeRoom(tx, input, current.id);
    if (!room) return { ok: false as const, error: 'soldout' as const };
    // The agreed price holds while the guest keeps the same category of room.
    const price = input.roomType === current.roomType && current.priceTjs !== null ? current.priceTjs : room.priceTjs;
    const [booking] = await tx.query<Booking>(
      `UPDATE bookings SET room_type = $2, check_in = $3, check_out = $4, guests = $5, name = $6, email = $7,
         phone = $8, comment = $9, lang = $10, price_tjs = $11, updated_at = now()
       WHERE id = $1 RETURNING ${COLUMNS}`,
      [current.id, input.roomType, input.checkIn, input.checkOut, input.guests,
        input.name, input.email, input.phone, input.comment, input.lang, price],
    );
    return { ok: true as const, booking };
  });
}

export async function cancelBooking(
  db: Db,
  token: string,
  todayDate: string,
): Promise<{ ok: true; booking: Booking } | Failure> {
  return db.transaction(async (tx) => {
    const current = await lockOpenBooking(tx, token, todayDate);
    if (typeof current === 'string') return { ok: false as const, error: current };
    const [booking] = await tx.query<Booking>(
      `UPDATE bookings SET status = 'cancelled', updated_at = now() WHERE id = $1 RETURNING ${COLUMNS}`, [current.id]);
    return { ok: true as const, booking };
  });
}

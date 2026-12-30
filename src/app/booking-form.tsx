'use client';

import { useActionState, useCallback, useState, type ChangeEvent, type FocusEvent } from 'react';
import type { Booking } from '@/lib/bookings';
import { addDays, datesAreValid, DAY, fixShortYear, MAX_DAYS_AHEAD, MAX_NIGHTS, toTime } from '@/lib/dates';
import { dict, fill } from '@/lib/dict';
import type { Lang } from '@/lib/i18n';
import { stayTotal } from '@/lib/pricing';
import { bookAction, cancelAction, changeAction, type FormState } from './actions';
import { DateInput } from './date-input';
import { Price } from './price';

const START: FormState = { attempt: 0 };

export interface RoomOption {
  id: string;
  name: string;
  capacity: number;
  priceTjs: number;
}

const ErrorNote = ({ text }: { text?: string }) =>
  text ? <p className="note error wide" role="alert">{text}</p> : null;

/** Room, dates and guests, with the price of the stay worked out as they are chosen. */
function StayFields({ lang, todayDate, rooms, rate, agreed, initial }: {
  lang: Lang; todayDate: string; rooms: RoomOption[]; rate: number | null;
  agreed?: { roomType: string; price: number | null };
  initial: { roomType: string; checkIn: string; checkOut: string; guests: string };
}) {
  const t = dict(lang);
  const [start] = useState({ checkIn: fixShortYear(initial.checkIn), checkOut: fixShortYear(initial.checkOut) });
  const [roomType, setRoomType] = useState(initial.roomType);
  const [dates, setDates] = useState(start); // follows typing: for the price
  const [left, setLeft] = useState(start); // set on leaving a field: for the error message

  const read = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    const { name, value } = event.currentTarget;
    setDates((current) => ({ ...current, [name]: fixShortYear(value) }));
  }, []);

  // A year passes through 0002, 0020, 0202 on its way to 2026, so it is corrected only on leaving the field.
  const leave = useCallback((event: FocusEvent<HTMLInputElement>) => {
    const { name, value } = event.currentTarget;
    const fixed = fixShortYear(value);
    if (fixed !== value) event.currentTarget.value = fixed;
    setDates((current) => ({ ...current, [name]: fixed }));
    setLeft((current) => ({ ...current, [name]: fixed }));
  }, []);

  const room = rooms.find((candidate) => candidate.id === roomType) ?? rooms[0];
  const nightly = agreed?.roomType === room.id && agreed.price !== null ? agreed.price : room.priceTjs;
  const lastCheckIn = addDays(todayDate, MAX_DAYS_AHEAD);
  const wrong = left.checkIn !== '' && !datesAreValid(left.checkIn, left.checkOut, todayDate);
  const total = dates.checkOut && datesAreValid(dates.checkIn, dates.checkOut, todayDate)
    ? stayTotal(nightly, dates.checkIn, dates.checkOut) : null;

  return (
    <>
      <label className="wide">{t.roomType}
        <select name="roomType" value={room.id} onChange={(event) => setRoomType(event.currentTarget.value)}>
          {rooms.map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}
        </select>
      </label>
      <label>{t.checkIn}
        <DateInput name="checkIn" required min={todayDate} max={lastCheckIn} defaultValue={start.checkIn} onChange={read} onBlur={leave} />
      </label>
      <label>{t.checkOut}
        <DateInput name="checkOut" required min={addDays(todayDate, 1)} max={addDays(lastCheckIn, MAX_NIGHTS)}
          defaultValue={start.checkOut} onChange={read} onBlur={leave} />
      </label>
      <ErrorNote text={wrong ? t.errors.dates : undefined} />
      <div className="wide estimate" aria-live="polite">
        <span>{total === null ? t.nightPrice
          : `${t.stayPrice}. ${fill(t.nights, { n: (toTime(dates.checkOut) - toTime(dates.checkIn)) / DAY })}`}</span>
        <Price tjs={total ?? nightly} rate={rate} lang={lang} />
        <span className="muted">{t.breakfastIncluded}</span>
      </div>
      <label>{t.guests}
        <input type="number" name="guests" required min={1} max={room.capacity} defaultValue={initial.guests} />
      </label>
    </>
  );
}

/** Without `booking` it creates a new one; with it, it changes that booking. */
export function BookingForm({ lang, todayDate, rooms, rate, initialRoom, booking, token }: {
  lang: Lang; todayDate: string; rooms: RoomOption[]; rate: number | null;
  initialRoom?: string; booking?: Booking; token?: string;
}) {
  const t = dict(lang);
  const [state, action, pending] = useActionState(booking ? changeAction : bookAction, START);
  const value = (key: keyof Booking) => state.values?.[key] ?? String(booking?.[key] ?? '');

  return (
    <form action={action}>
      <input type="hidden" name="lang" value={lang} />
      {token && <input type="hidden" name="token" value={token} />}
      {/* The key re-applies the typed values after React resets the form. */}
      <fieldset key={state.attempt}>
        <ErrorNote text={state.error} />
        <StayFields lang={lang} todayDate={todayDate} rooms={rooms} rate={rate}
          agreed={booking && { roomType: booking.roomType, price: booking.priceTjs }}
          initial={{
            roomType: value('roomType') || initialRoom || rooms[0].id,
            checkIn: value('checkIn'), checkOut: value('checkOut'), guests: value('guests') || '2',
          }} />
        <label>{t.phone}<input type="tel" name="phone" required autoComplete="tel" defaultValue={value('phone')} /></label>
        {!booking && (
          <>
            <label>{t.name}<input name="name" required maxLength={100} autoComplete="name" defaultValue={value('name')} /></label>
            <label>{t.email}<input type="email" name="email" required autoComplete="email" defaultValue={value('email')} /></label>
            <label className="trap" aria-hidden="true">Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
          </>
        )}
        <label className="wide">{t.comment}<textarea name="comment" rows={3} maxLength={1000} defaultValue={value('comment')} /></label>
        <div className="wide">
          <button disabled={pending}>{pending ? t.sending : booking ? t.save : t.submit}</button>
        </div>
      </fieldset>
    </form>
  );
}

export function CancelForm({ lang, token }: { lang: Lang; token: string }) {
  const t = dict(lang);
  const [state, action, pending] = useActionState(cancelAction, START);
  return (
    <form action={action}>
      <input type="hidden" name="lang" value={lang} />
      <input type="hidden" name="token" value={token} />
      <ErrorNote text={state.error} />
      <p><label className="check"><input type="checkbox" name="confirm" />{t.cancelConfirm}</label></p>
      <button className="quiet" disabled={pending}>{t.cancel}</button>
    </form>
  );
}

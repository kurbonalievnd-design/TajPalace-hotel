import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getBooking, isOpen, today } from '@/lib/bookings';
import { formatDate } from '@/lib/dates';
import { listRooms } from '@/lib/catalog';
import { getDb } from '@/lib/db';
import { dict, fill } from '@/lib/dict';
import { isLang } from '@/lib/i18n';
import { stayTotal, usdRate } from '@/lib/pricing';
import { BookingForm, CancelForm } from '../../../booking-form';
import { Price } from '../../../price';
import { SiteFooter } from '../../../site-footer';
import { SiteHeader } from '../../../site-header';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Taj Palace Hotel & Spa', robots: { index: false, follow: false } };

export default async function BookingPage({ params, searchParams }: PageProps<'/[lang]/booking/[token]'>) {
  const { lang, token } = await params;
  if (!isLang(lang)) notFound();
  const db = await getDb();
  const booking = await getBooking(db, token);
  if (!booking) notFound();

  const t = dict(lang);
  const { done } = await searchParams;
  const open = isOpen(booking, today());
  const rooms = await listRooms(db);
  const room = rooms.find((candidate) => candidate.id === booking.roomType);
  const rate = usdRate();
  const total = booking.priceTjs ? stayTotal(booking.priceTjs, booking.checkIn, booking.checkOut) : null;
  const note =
    done === 'created' ? fill(t.createdNote, { email: booking.email })
    : done === 'changed' ? t.changedNote
    : done === 'cancelled' ? t.cancelledNote
    : !open && booking.status === 'confirmed' ? t.closedNote : '';

  return (
    <>
      <header className="top"><SiteHeader lang={lang} path={`/booking/${token}`} /></header>
      <main className="wrap stack">
        <section>
          <h1>{fill(t.bookingNo, { id: booking.id })}</h1>
          {note && <p className="note" role="status">{note}</p>}
          <dl>
            <dt>{t.status}</dt><dd>{booking.status === 'confirmed' ? t.confirmed : t.cancelled}</dd>
            <dt>{t.roomType}</dt><dd>{room?.content.name[lang] ?? booking.roomType}</dd>
            <dt>{t.checkIn}</dt><dd>{formatDate(booking.checkIn)}</dd>
            <dt>{t.checkOut}</dt><dd>{formatDate(booking.checkOut)}</dd>
            <dt>{t.guests}</dt><dd>{booking.guests}</dd>
            <dt>{t.name}</dt><dd>{booking.name}</dd>
            {total !== null && <><dt>{t.stayPrice}</dt><dd><Price tjs={total} rate={rate} lang={lang} /></dd></>}
          </dl>
        </section>
        {open && (
          <>
            <section className="panel">
              <h2>{t.changeTitle}</h2>
              <BookingForm key={`${booking.checkIn}${booking.checkOut}${booking.roomType}${booking.guests}`}
                lang={lang} todayDate={today()} booking={booking} token={token} rate={rate}
                rooms={rooms.map((item) => ({ id: item.id, name: item.content.name[lang], capacity: item.capacity, priceTjs: item.priceTjs }))} />
            </section>
            <section><h2>{t.cancel}</h2><CancelForm lang={lang} token={token} /></section>
          </>
        )}
      </main>
      <SiteFooter lang={lang} />
    </>
  );
}

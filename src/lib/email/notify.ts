import type { Booking } from '@/lib/bookings';
import { findRoom, type Service } from '@/lib/catalog';
import { siteUrl } from '@/lib/config';
import type { Db } from '@/lib/db';
import { DEFAULT_LANG, type Lang } from '@/lib/i18n';
import { usdRate } from '@/lib/pricing';
import type { ServiceRequest } from '@/lib/requests';
import { sendEmail, type Transport } from './send';
import { getEmailSettings } from './settings';
import { renderEmail } from './templates';

export type BookingEvent = 'new' | 'changed' | 'cancelled';

/** Alerts the administrator, at most once per ten minutes for the same title. Never throws. */
export async function sendSystemAlert(db: Db, title: string, detail: string, transport?: Transport): Promise<void> {
  try {
    const email = renderEmail('admin-alert', DEFAULT_LANG, { title, detail });
    const recent = await db.query(
      "SELECT 1 FROM email_log WHERE kind = 'admin-alert' AND subject = $1 AND created_at > now() - interval '10 minutes' LIMIT 1",
      [email.subject],
    );
    if (recent.length) return;
    await sendEmail(db, { kind: 'admin-alert', to: getEmailSettings().adminEmail, ...email }, transport);
  } catch (error) {
    console.error('Could not send the system alert', error);
  }
}

/** Writes to the guest and the administration about a booking. Never throws: the booking is already saved. */
export async function notifyBooking(
  db: Db,
  event: BookingEvent,
  booking: Booking,
  token?: string,
  transport?: Transport,
): Promise<void> {
  try {
    const linkFor = (lang: Lang) => (token && event !== 'cancelled' ? siteUrl(`/${lang}/booking/${token}`) : undefined);
    const room = await findRoom(db, booking.roomType);
    const data = (lang: Lang) => ({ booking, manageUrl: linkFor(lang), roomName: room?.content.name[lang], usdRate: usdRate() });
    const guest = renderEmail(`guest-${event}`, booking.lang, data(booking.lang));
    const delivered = await sendEmail(db, { kind: `guest-${event}`, to: booking.email, ...guest }, transport);

    // The hotel has no admin panel: it changes or cancels a booking through the same secret link as the guest.
    const admin = renderEmail(`admin-${event}`, DEFAULT_LANG, data(DEFAULT_LANG));
    await sendEmail(db, { kind: `admin-${event}`, to: getEmailSettings().adminEmail, ...admin }, transport);

    if (!delivered) {
      await sendSystemAlert(db, `Письмо гостю не отправлено (бронь №${booking.id})`,
        'Свяжитесь с гостем по телефону или почте из письма о брони. Причина записана в журнале сервера.', transport);
    }
  } catch (error) {
    console.error('Booking notification failed', error);
  }
}

/** Tells the guest their request arrived, not that it is confirmed, and passes it to the administration. */
export async function notifyRequest(db: Db, request: ServiceRequest, service: Service, transport?: Transport): Promise<void> {
  try {
    const listPrice = service.priceTjs === null ? undefined : { from: service.priceTjs, to: service.content.priceToTjs };
    const data = (lang: Lang) => ({ request, serviceName: service.content.name[lang], listPrice, usdRate: usdRate() });
    const guest = renderEmail('guest-request', request.lang, data(request.lang));
    const delivered = await sendEmail(db, { kind: 'guest-request', to: request.email, ...guest }, transport);

    const admin = renderEmail('admin-request', DEFAULT_LANG, data(DEFAULT_LANG));
    await sendEmail(db, { kind: 'admin-request', to: getEmailSettings().adminEmail, ...admin }, transport);

    if (!delivered) {
      await sendSystemAlert(db, `Письмо гостю не отправлено (заявка №${request.id})`,
        'Свяжитесь с гостем по телефону или почте из письма о заявке. Причина записана в журнале сервера.', transport);
    }
  } catch (error) {
    console.error('Service request notification failed', error);
  }
}

'use server';

import { redirect } from 'next/navigation';
import { after } from 'next/server';
import { cancelBooking, createBooking, getBooking, parseBooking, today, updateBooking } from '@/lib/bookings';
import { findService, listRooms } from '@/lib/catalog';
import { getDb } from '@/lib/db';
import { dict } from '@/lib/dict';
import { notifyBooking, notifyRequest, sendSystemAlert } from '@/lib/email/notify';
import { DEFAULT_LANG, isLang } from '@/lib/i18n';
import { rateLimit } from '@/lib/rate-limit';
import { createServiceRequest, parseServiceRequest } from '@/lib/requests';
import { clientIp } from './client-ip';

export interface FormState {
  attempt: number;
  error?: string;
  values?: Record<string, string>;
}

const TEN_MINUTES = 600_000;

function read(form: FormData) {
  const values: Record<string, string> = {};
  for (const [key, value] of form) if (typeof value === 'string') values[key] = value;
  const lang = isLang(values.lang) ? values.lang : DEFAULT_LANG;
  return { values, lang, t: dict(lang) };
}

const allowed = async () => rateLimit(`booking:${await clientIp()}`, 5, TEN_MINUTES);

async function reportFailure(error: unknown) {
  console.error('Booking action failed', error);
  try {
    const db = await getDb();
    await sendSystemAlert(db, 'Ошибка при обработке брони', 'Гость не смог выполнить действие. Подробности в журнале сервера.');
  } catch (alertError) {
    console.error('Could not send the system alert', alertError);
  }
}

export async function bookAction(state: FormState, form: FormData): Promise<FormState> {
  const { values, lang, t } = read(form);
  const fail = (error: string) => ({ attempt: state.attempt + 1, error, values });

  if (values.website) return fail(t.errors.server); // hidden field that only bots fill in

  let target: string;
  try {
    const db = await getDb();
    const parsed = parseBooking(values, today(), await listRooms(db));
    if (!parsed.ok) return fail(t.errors[parsed.error]);
    // Counted only now: a guest correcting typos must not be locked out.
    if (!(await allowed())) return fail(t.errors.rate);
    const result = await createBooking(db, parsed.value, today());
    if (!result.ok) return fail(t.errors[result.error]);
    after(() => notifyBooking(db, 'new', result.booking, result.token));
    target = `/${lang}/booking/${result.token}?done=created`;
  } catch (error) {
    after(() => reportFailure(error));
    return fail(t.errors.server);
  }
  redirect(target);
}

export async function changeAction(state: FormState, form: FormData): Promise<FormState> {
  const { values, lang, t } = read(form);
  const fail = (error: string) => ({ attempt: state.attempt + 1, error, values });
  const token = values.token ?? '';

  try {
    const db = await getDb();
    const current = await getBooking(db, token);
    if (!current) return fail(t.errors.notfound);
    // Name and email stay as booked, so the link cannot be used to send mail to other people.
    // The language stays too: the hotel opens this page in Russian, the guest keeps receiving theirs.
    const parsed = parseBooking(
      { ...values, name: current.name, email: current.email, lang: current.lang }, today(), await listRooms(db));
    if (!parsed.ok) return fail(t.errors[parsed.error]);
    if (!(await allowed())) return fail(t.errors.rate);
    const result = await updateBooking(db, token, parsed.value, today());
    if (!result.ok) return fail(t.errors[result.error]);
    after(() => notifyBooking(db, 'changed', result.booking, token));
  } catch (error) {
    after(() => reportFailure(error));
    return fail(t.errors.server);
  }
  redirect(`/${lang}/booking/${encodeURIComponent(token)}?done=changed`);
}

export async function cancelAction(state: FormState, form: FormData): Promise<FormState> {
  const { values, lang, t } = read(form);
  const fail = (error: string) => ({ attempt: state.attempt + 1, error, values });
  const token = values.token ?? '';

  if (!values.confirm) return fail(t.errors.confirm);
  if (!(await allowed())) return fail(t.errors.rate);
  try {
    const db = await getDb();
    const result = await cancelBooking(db, token, today());
    if (!result.ok) return fail(t.errors[result.error]);
    after(() => notifyBooking(db, 'cancelled', result.booking));
  } catch (error) {
    after(() => reportFailure(error));
    return fail(t.errors.server);
  }
  redirect(`/${lang}/booking/${encodeURIComponent(token)}?done=cancelled`);
}

export async function requestAction(state: FormState, form: FormData): Promise<FormState> {
  const { values, lang, t } = read(form);
  const fail = (error: string) => ({ attempt: state.attempt + 1, error, values });

  if (values.website) return fail(t.errors.server);

  let target: string;
  try {
    const db = await getDb();
    const service = await findService(db, values.service ?? '');
    if (!service) return fail(t.errors.service);
    const parsed = parseServiceRequest(values, service, today());
    if (!parsed.ok) return fail(t.errors[parsed.error]);
    if (!(await rateLimit(`request:${await clientIp()}`, 5, TEN_MINUTES))) return fail(t.errors.rate);
    const request = await createServiceRequest(db, parsed.value);
    after(() => notifyRequest(db, request, service));
    target = `/${lang}/request?sent=${service.id}`;
  } catch (error) {
    after(() => reportFailure(error));
    return fail(t.errors.server);
  }
  redirect(target);
}

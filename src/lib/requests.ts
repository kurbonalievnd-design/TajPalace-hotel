// Requests for additional services. A request is never a confirmed booking: the hotel answers it.
import { parseContact } from './bookings';
import { isProcedure, type Service } from './catalog';
import { datesAreValid, fixShortYear } from './dates';
import type { Db } from './db';
import type { Lang } from './i18n';
import { saunaTotal } from './pricing';

export type RequestError = 'required' | 'email' | 'phone' | 'date' | 'time' | 'people' | 'service';

export interface RequestInput {
  serviceId: string;
  name: string;
  email: string;
  phone: string;
  /** YYYY-MM-DD and HH:MM; empty when the guest only asks a question. */
  date: string;
  time: string;
  people: number | null;
  totalTjs: number | null;
  comment: string;
  lang: Lang;
}

export interface ServiceRequest extends RequestInput {
  id: number;
}

/** Services priced by the size of the group need to know when and for how many. */
export const isGroupPriced = (service: Service) =>
  service.priceTjs !== null && service.content.includedPeople !== undefined;

export function parseServiceRequest(
  raw: Record<string, string>,
  service: Service,
  todayDate: string,
): { ok: true; value: RequestInput } | { ok: false; error: RequestError } {
  const fail = (error: RequestError) => ({ ok: false as const, error });
  const contact = parseContact(raw);
  if (!contact.ok) return fail(contact.error as RequestError);

  const date = fixShortYear(raw.date ?? '');
  const time = raw.time ?? '';
  const group = isGroupPriced(service);
  const count = (raw.people ?? '').trim();

  // Signing up for a massage is asking for a time, so it cannot be left out.
  if ((group || isProcedure(service)) && (!date || !time)) return fail('required');
  if (group && !count) return fail('required');
  if (date && !datesAreValid(date, '', todayDate)) return fail('date');
  if (time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return fail('time');

  let people: number | null = null;
  if (group) {
    people = Number(count);
    if (!Number.isInteger(people) || people < 1 || people > 100) return fail('people');
  }

  // The price is worked out here, never taken from the form.
  const totalTjs = group ? saunaTotal(people!, {
    priceTjs: service.priceTjs!,
    includedPeople: service.content.includedPeople!,
    extraPersonTjs: service.content.extraPersonTjs ?? 0,
  }) : null;

  return { ok: true, value: { serviceId: service.id, ...contact.value, date, time, people, totalTjs } };
}

export async function createServiceRequest(db: Db, input: RequestInput): Promise<ServiceRequest> {
  const [row] = await db.query<{ id: number }>(
    `INSERT INTO service_requests (service_id, name, email, phone, date, time, people, total_tjs, comment, lang)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING id`,
    [input.serviceId, input.name, input.email, input.phone, input.date || null, input.time,
      input.people, input.totalTjs, input.comment, input.lang]);
  return { ...input, id: row.id };
}

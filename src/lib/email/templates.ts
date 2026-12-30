import type { Booking } from '@/lib/bookings';
import { formatDate } from '@/lib/dates';
import { formatRange, stayTotal, toUsd } from '@/lib/pricing';
import type { ServiceRequest } from '@/lib/requests';
import { dict, fill, type Dict } from '@/lib/dict';
import type { Lang } from '@/lib/i18n';

export const EMAIL_KINDS = [
  'guest-new', 'guest-changed', 'guest-cancelled',
  'admin-new', 'admin-changed', 'admin-cancelled',
  'guest-request', 'admin-request',
  'admin-alert',
] as const;
export type EmailKind = (typeof EMAIL_KINDS)[number];

export interface EmailData {
  booking?: Booking;
  manageUrl?: string;
  title?: string;
  detail?: string;
  /** Names from the catalog, in the language of the letter. */
  roomName?: string;
  serviceName?: string;
  request?: ServiceRequest;
  usdRate?: number | null;
  /** The catalog price of a requested service whose price does not depend on the group. */
  listPrice?: { from: number; to?: number };
}

const money = (tjs: number, lang: Lang, rate?: number | null, to?: number) => {
  const usd = rate ? ` (≈ ${formatRange(toUsd(tjs, rate), to === undefined ? undefined : toUsd(to, rate), lang)} USD)` : '';
  return `${formatRange(tjs, to, lang)} TJS${usd}`;
};

const BRAND = 'Taj Palace Hotel & Spa';

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

function bookingRows(t: Dict, lang: Lang, booking: Booking, forAdmin: boolean, data: EmailData): [string, string][] {
  const rows: [string, string][] = [
    [t.roomType, data.roomName ?? booking.roomType],
    [t.checkIn, formatDate(booking.checkIn)],
    [t.checkOut, formatDate(booking.checkOut)],
    [t.guests, String(booking.guests)],
    [t.status, booking.status === 'confirmed' ? t.confirmed : t.cancelled],
  ];
  const total = booking.priceTjs ? stayTotal(booking.priceTjs, booking.checkIn, booking.checkOut) : null;
  if (total !== null) rows.push([t.stayPrice, money(total, lang, data.usdRate)]);
  if (forAdmin) {
    rows.push([t.name, booking.name], [t.email, booking.email], [t.phone, booking.phone]);
    if (booking.comment) rows.push([t.comment, booking.comment]);
  }
  return rows;
}

function requestRows(t: Dict, lang: Lang, request: ServiceRequest, forAdmin: boolean, data: EmailData): [string, string][] {
  const rows: [string, string][] = [[t.reqService, data.serviceName ?? request.serviceId]];
  if (request.date) rows.push([t.reqDate, formatDate(request.date)]);
  if (request.time) rows.push([t.reqTime, request.time]);
  if (request.people) rows.push([t.reqPeople, String(request.people)]);
  if (request.totalTjs !== null) rows.push([t.price, money(request.totalTjs, lang, data.usdRate)]);
  else if (data.listPrice) rows.push([t.price, money(data.listPrice.from, lang, data.usdRate, data.listPrice.to)]);
  if (forAdmin) {
    rows.push([t.name, request.name], [t.email, request.email], [t.phone, request.phone]);
    if (request.comment) rows.push([t.reqComment, request.comment]);
  }
  return rows;
}

export function renderEmail(kind: EmailKind, lang: Lang, data: EmailData): { subject: string; html: string; text: string } {
  const t = dict(lang);
  const { booking } = data;
  const number = booking ? fill(t.bookingNo, { id: booking.id }) : '';
  const forAdmin = kind.startsWith('admin-');

  const heading: Record<EmailKind, string> = {
    'guest-new': `${number}. ${t.mailNew}`,
    'guest-changed': `${number}. ${t.mailChanged}`,
    'guest-cancelled': `${number}. ${t.mailCancelled}`,
    'admin-new': `${t.adminNew}. ${number}`,
    'admin-changed': `${t.adminChanged}. ${number}`,
    'admin-cancelled': `${t.adminCancelled}. ${number}`,
    'guest-request': t.mailRequest,
    'admin-request': `${t.adminRequest}: ${data.serviceName ?? data.request?.serviceId ?? ''}`,
    'admin-alert': `${t.alert}: ${data.title ?? ''}`,
  };

  const paragraphs: string[] = [];
  const { request } = data;
  const guestName = booking?.name ?? request?.name;
  if (kind.startsWith('guest-') && guestName) paragraphs.push(fill(t.hello, { name: guestName }));
  if (kind === 'guest-request') paragraphs.push(t.mailRequestNote);
  if (kind === 'admin-alert') paragraphs.push(data.detail || data.title || t.alert);

  const rows = kind.endsWith('-request')
    ? (request ? requestRows(t, lang, request, forAdmin, data) : [])
    : booking && kind !== 'admin-alert' ? bookingRows(t, lang, booking, forAdmin, data) : [];
  const link = data.manageUrl ?? '';
  const warning = forAdmin && link ? t.linkWarning : '';

  const subject = `${heading[kind]} — ${BRAND}`.replace(/[\r\n]+/g, ' ').slice(0, 200);
  const text = [
    BRAND,
    heading[kind],
    ...paragraphs,
    ...rows.map(([label, value]) => `${label}: ${value}`),
    ...(link ? [`${t.manage}: ${link}`] : []),
    ...(warning ? [warning] : []),
  ].join('\n');
  const html = `<!doctype html>
<html lang="${lang}"><body style="margin:0;background:#fbfaf7;font-family:Georgia,serif;color:#1f2a24">
<div style="max-width:560px;margin:0 auto;padding:32px 20px">
<p style="font-size:14px;color:#8e1f3a">${escapeHtml(BRAND)}</p>
<h1 style="font-size:22px;font-weight:normal">${escapeHtml(heading[kind])}</h1>
${paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join('\n')}
<table style="border-collapse:collapse;width:100%">
${rows.map(([label, value]) =>
  `<tr><td style="padding:8px 12px 8px 0;border-bottom:1px solid #ddd2bc;color:#6b6456">${escapeHtml(label)}</td><td style="padding:8px 0;border-bottom:1px solid #ddd2bc">${escapeHtml(value)}</td></tr>`).join('\n')}
</table>
${link ? `<p style="margin-top:24px"><a href="${escapeHtml(link)}" style="color:#0f4c3a">${escapeHtml(t.manage)}</a></p>` : ''}
${warning ? `<p style="color:#8e1f3a">${escapeHtml(warning)}</p>` : ''}
</div></body></html>`;

  return { subject, html, text };
}

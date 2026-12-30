import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Booking } from '@/lib/bookings';
import { createMemoryDb, type Db } from '@/lib/db';
import { notifyBooking, sendSystemAlert } from '@/lib/email/notify';
import { sendEmail, type OutgoingEmail, type Transport } from '@/lib/email/send';
import { getEmailSettings, resolveProvider } from '@/lib/email/settings';
import { EMAIL_KINDS, renderEmail } from '@/lib/email/templates';
import { LANGS } from '@/lib/i18n';

const booking: Booking = {
  id: 7, roomType: 'suite', checkIn: '2027-03-10', checkOut: '2027-03-12', guests: 2,
  name: '<script>alert(1)</script>', email: 'guest@example.com', phone: '+992 900 00 00 00',
  comment: 'a & b', lang: 'tg', status: 'confirmed', priceTjs: 1100,
};

const recorder = () => {
  const sent: OutgoingEmail[] = [];
  const transport: Transport = async (message) => { sent.push(message); return 'sent'; };
  return { sent, transport };
};

const log = (db: Db) => db.query<{ kind: string; status: string; error: string }>(
  'SELECT kind, status, error FROM email_log ORDER BY id');

let db: Db;
beforeEach(async () => {
  db = await createMemoryDb();
  for (const key of ['RESEND_API_KEY', 'SMTP_USER', 'SMTP_PASSWORD', 'EMAIL_FROM', 'ADMIN_NOTIFICATION_EMAIL',
    'EMAIL_REPLY_TO', 'SMTP_HOST', 'SMTP_PORT']) {
    vi.stubEnv(key, '');
  }
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

describe('templates', () => {
  it.each(EMAIL_KINDS.flatMap((kind) => LANGS.map((lang) => [kind, lang] as const)))(
    'renders %s in %s', (kind, lang) => {
      const email = renderEmail(kind, lang, { booking, manageUrl: 'https://x.test/b', title: 'T', detail: 'D' });
      expect(email.subject).toContain('Taj Palace');
      expect(email.text.length).toBeGreaterThan(20);
      expect(email.html).not.toContain('undefined');
      expect(email.text).not.toMatch(/undefined|\{\w+\}/);
    });

  it('states what the stay costs, in USD too when a rate is set', () => {
    expect(renderEmail('guest-new', 'ru', { booking }).text).toContain('2 200 TJS');
    expect(renderEmail('guest-new', 'ru', { booking }).text).not.toContain('USD');
    expect(renderEmail('guest-new', 'ru', { booking, usdRate: 11 }).text).toContain('200 USD');
  });

  it('writes dates as day.month.year', () => {
    const email = renderEmail('guest-new', 'ru', { booking });
    expect(email.text).toContain('10.03.2027');
    expect(email.text).not.toContain('2027-03-10');
  });

  it('escapes what the guest typed and keeps the subject on one line', () => {
    const email = renderEmail('admin-new', 'ru', { booking });
    expect(email.html).not.toContain('<script>');
    expect(email.html).toContain('&lt;script&gt;');
    expect(email.html).toContain('a &amp; b');
    expect(renderEmail('admin-alert', 'ru', { title: 'a\r\nBcc: x', detail: '' }).subject).not.toMatch(/[\r\n]/);
  });
});

describe('settings', () => {
  it('sends to the administration address unless the server says otherwise', () => {
    expect(getEmailSettings()).toMatchObject({ adminEmail: 'tajpalace2026@gmail.com', smtpHost: 'smtp.gmail.com', smtpPort: 465 });
    vi.stubEnv('ADMIN_NOTIFICATION_EMAIL', 'env@example.com');
    vi.stubEnv('EMAIL_REPLY_TO', 'desk@example.com');
    vi.stubEnv('SMTP_PORT', '587');
    expect(getEmailSettings()).toMatchObject({ adminEmail: 'env@example.com', replyTo: 'desk@example.com', smtpPort: 587 });
  });

  it('picks Resend, then Gmail SMTP, then log-only, by what is configured', () => {
    expect(resolveProvider(getEmailSettings())).toBe('log');
    vi.stubEnv('SMTP_USER', 'hotel@example.com');
    vi.stubEnv('SMTP_PASSWORD', 'app-password');
    expect(resolveProvider(getEmailSettings())).toBe('smtp');
    vi.stubEnv('RESEND_API_KEY', 'key');
    expect(resolveProvider(getEmailSettings())).toBe('resend');
  });
});

describe('sending', () => {
  const message: OutgoingEmail = { kind: 'guest-new', to: 'a@example.com', subject: 's', html: 'h', text: 't' };

  it('only records the message when nothing is configured', async () => {
    expect(await sendEmail(db, message)).toBe(true);
    expect(await log(db)).toMatchObject([{ status: 'logged' }]);
  });

  it('calls Resend with the test sender until a domain sender is set', async () => {
    vi.stubEnv('RESEND_API_KEY', 'key');
    const fetch = vi.fn(async () => new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', fetch);
    expect(await sendEmail(db, message)).toBe(true);
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.resend.com/emails');
    expect(JSON.parse(init.body as string)).toMatchObject({
      from: '"Taj Palace Hotel & Spa" <onboarding@resend.dev>', to: ['a@example.com'],
    });
    vi.unstubAllGlobals();
  });

  it('records a provider rejection instead of throwing', async () => {
    vi.stubEnv('RESEND_API_KEY', 'key');
    vi.stubGlobal('fetch', async () => new Response('domain not verified', { status: 403 }));
    expect(await sendEmail(db, message)).toBe(false);
    const [row] = await log(db);
    expect(row.status).toBe('failed');
    expect(row.error).toContain('403');
    vi.unstubAllGlobals();
  });
});

describe('notifications', () => {
  it('writes to the guest in their language and to the admin in the default language', async () => {
    const { sent, transport } = recorder();
    await notifyBooking(db, 'new', booking, 'tok', transport);
    expect(sent.map((m) => [m.kind, m.to])).toEqual([
      ['guest-new', 'guest@example.com'], ['admin-new', 'tajpalace2026@gmail.com'],
    ]);
    expect(sent[0].text).toContain('/tg/booking/tok');
    // The hotel gets the same secret link, on the Russian page, with a warning not to pass it on.
    expect(sent[1].text).toContain('/ru/booking/tok');
    expect(sent[1].text).toContain('Не пересылайте');
  });

  it('gives no link once a booking is cancelled', async () => {
    const { sent, transport } = recorder();
    await notifyBooking(db, 'cancelled', booking, 'tok', transport);
    expect(sent.map((m) => m.text).join()).not.toContain('/booking/tok');
  });

  it.each(['new', 'changed', 'cancelled'] as const)('always tells the administration about a %s booking', async (event) => {
    const { sent, transport } = recorder();
    await notifyBooking(db, event, booking, undefined, transport);
    expect(sent.map((m) => [m.kind, m.to])).toContainEqual([`admin-${event}`, 'tajpalace2026@gmail.com']);
  });

  it('never throws when the provider is down, and alerts once without looping', async () => {
    const down: Transport = async () => { throw new Error('offline'); };
    await expect(notifyBooking(db, 'new', booking, 'tok', down)).resolves.toBeUndefined();
    const rows = await log(db);
    expect(rows.every((r) => r.status === 'failed')).toBe(true);
    expect(rows.filter((r) => r.kind === 'admin-alert')).toHaveLength(1);
  });

  it('does not repeat the same alert within ten minutes', async () => {
    const { sent, transport } = recorder();
    await sendSystemAlert(db, 'Database', 'down', transport);
    await sendSystemAlert(db, 'Database', 'down again', transport);
    expect(sent).toHaveLength(1);
  });
});

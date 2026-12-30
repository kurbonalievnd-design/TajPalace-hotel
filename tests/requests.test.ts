import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { requestAction } from '@/app/actions';
import { findService } from '@/lib/catalog';
import { today } from '@/lib/bookings';
import { createMemoryDb, type Db } from '@/lib/db';
import { notifyRequest } from '@/lib/email/notify';
import type { OutgoingEmail, Transport } from '@/lib/email/send';
import { createServiceRequest, parseServiceRequest } from '@/lib/requests';

const shared = vi.hoisted(() => ({ db: undefined as unknown }));
const visitor = vi.hoisted(() => ({ ip: '198.51.100.1' }));
vi.mock('next/headers', () => ({ headers: async () => new Headers({ 'x-forwarded-for': visitor.ip }) }));
vi.mock('next/navigation', () => ({ redirect: (to: string) => { throw new Error(`redirect:${to}`); } }));
vi.mock('next/server', () => ({ after: () => {} }));
vi.mock('@/lib/db', async (original) => ({
  ...(await original<typeof import('@/lib/db')>()),
  getDb: async () => shared.db,
}));

let db: Db;
beforeAll(async () => { db = await createMemoryDb(); shared.db = db; });
beforeEach(() => {
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

const TODAY = '2027-03-01';
const raw = (over: Record<string, string> = {}) => ({
  service: 'sauna', name: 'Гость', email: 'guest@example.com', phone: '+992900000000',
  date: '2027-03-05', time: '18:30', people: '7', comment: 'полотенца', lang: 'ru', ...over,
});

describe('parseServiceRequest', () => {
  it.each([
    [{ name: '' }, 'required'],
    [{ email: 'x' }, 'email'],
    [{ phone: 'abc' }, 'phone'],
    [{ date: '' }, 'required'],
    [{ date: '2027-02-28' }, 'date'],
    [{ date: '2028-05-01' }, 'date'],
    [{ time: '' }, 'required'],
    [{ time: '25:00' }, 'time'],
    [{ people: '0' }, 'people'],
    [{ people: '101' }, 'people'],
  ])('rejects a sauna request with %j as %s', async (over, error) => {
    const sauna = (await findService(db, 'sauna'))!;
    expect(parseServiceRequest(raw(over), sauna, TODAY)).toEqual({ ok: false, error });
  });

  it('works out the sauna price on the server', async () => {
    const sauna = (await findService(db, 'sauna'))!;
    expect(parseServiceRequest(raw(), sauna, TODAY)).toMatchObject({ ok: true, value: { people: 7, totalTjs: 600 } });
  });

  it('lets a question about the restaurant go without date, time or people', async () => {
    const restaurant = (await findService(db, 'restaurant'))!;
    expect(parseServiceRequest(raw({ service: 'restaurant', date: '', time: '', people: '' }), restaurant, TODAY))
      .toMatchObject({ ok: true, value: { date: '', time: '', people: null, totalTjs: null } });
  });
});

describe('notifyRequest', () => {
  it('writes to the administration with everything, and tells the guest it is not confirmed yet', async () => {
    const sauna = (await findService(db, 'sauna'))!;
    const parsed = parseServiceRequest(raw({ lang: 'en' }), sauna, TODAY);
    if (!parsed.ok) throw new Error(parsed.error);
    const saved = await createServiceRequest(db, parsed.value);
    const sent: OutgoingEmail[] = [];
    const transport: Transport = async (message) => { sent.push(message); return 'sent'; };
    await notifyRequest(db, saved, sauna, transport);

    expect(sent.map((m) => m.to)).toEqual(['guest@example.com', 'tajpalace2026@gmail.com']);
    expect(sent[0].text).toContain('not a confirmed booking');
    for (const part of ['Сауна', 'Гость', '+992900000000', 'guest@example.com', '05.03.2027', '18:30', '600 TJS', 'полотенца']) {
      expect(sent[1].text).toContain(part);
    }
  });
});

describe('requestAction', () => {
  const submit = (over: Record<string, string> = {}) => {
    const form = new FormData();
    const date = new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10);
    for (const [key, value] of Object.entries(raw({ date, ...over }))) form.set(key, value);
    return requestAction({ attempt: 0 }, form);
  };

  it('saves the request and shows that it was received', async () => {
    visitor.ip = '198.51.100.2';
    await expect(submit()).rejects.toThrow('redirect:/ru/request?sent=sauna');
    const rows = await db.query<{ n: number }>("SELECT count(*)::int AS n FROM service_requests WHERE service_id = 'sauna'");
    expect(rows[0].n).toBeGreaterThan(0);
    expect(today()).toBeTruthy();
  });

  it('rejects an unknown service and limits repeated requests', async () => {
    visitor.ip = '198.51.100.3';
    expect((await submit({ service: 'nope' })).error).toBe('Выберите услугу.');
    for (let i = 0; i < 5; i++) await expect(submit()).rejects.toThrow('redirect:');
    expect((await submit()).error).toContain('Слишком много попыток');
  });
});

import { describe, expect, it } from 'vitest';
import { serviceAction } from '@/app/cards';
import { requestOptions } from '@/app/request-options';
import { findService, listServices, seedCatalog, type Service } from '@/lib/catalog';
import { checkCatalog } from '@/lib/catalog-check';
import { createMemoryDb } from '@/lib/db';
import { notifyRequest } from '@/lib/email/notify';
import type { OutgoingEmail, Transport } from '@/lib/email/send';
import { LANGS } from '@/lib/i18n';
import { createServiceRequest, parseServiceRequest } from '@/lib/requests';

/** The approved price list: Russian name, English name, TJS, upper bound of a range. */
const PRICE_LIST: [string, string, number, number?][] = [
  ['Общеоздоровительный массаж', 'General Health-Improving Massage', 400],
  ['Скрабирование тела', 'Body Scrub / Body Polish', 400],
  ['Точечный массаж', 'Acupressure Massage', 450],
  ['Спортивный массаж', 'Sports Massage', 500],
  ['Тайский массаж', 'Thai Massage', 750],
  ['Вакуумный баночный массаж', 'Cupping Massage', 600],
  ['Огнетерапия', 'Fire Therapy', 700],
  ['Массаж ног', 'Foot Massage', 550],
  ['Релакс-массаж', 'Relaxation Massage', 800],
  ['Классический мягкий массаж', 'Classic Gentle Massage', 450],
  ['Ручной массаж с применением банок', 'Manual Massage with Cupping', 500],
  ['Комплексный массаж', 'Complex Massage', 1200],
  ['Шугаринг', 'Sugaring', 900, 1000],
];

const procedures = (services: Service[]) => services.filter((s) => s.category === 'massage' && s.id !== 'massage');

const raw = (service: string, over: Record<string, string> = {}) => ({
  service, name: 'Гость', email: 'guest@example.com', phone: '+992900000000',
  date: '2027-03-05', time: '18:30', comment: '', lang: 'ru', ...over,
});

describe('massage price list', () => {
  it('has all thirteen procedures with the approved names and prices, in order', async () => {
    const list = procedures(await listServices(await createMemoryDb()));
    expect(list.map((s) => [s.content.name.ru, s.content.name.en, s.priceTjs, s.content.priceToTjs])).toEqual(
      PRICE_LIST.map(([ru, en, price, to]) => [ru, en, price, to]));
    expect(list.every((s) => s.content.name.tg)).toBe(true);
  });

  it('gives no duration, and describes only the two cupping procedures', async () => {
    const list = procedures(await listServices(await createMemoryDb()));
    expect(list.filter((s) => s.content.duration !== null)).toEqual([]);
    const described = list.filter((s) => s.content.description);
    expect(described.map((s) => [s.content.name.en, s.priceTjs])).toEqual([['Cupping Massage', 600], ['Manual Massage with Cupping', 500]]);
    for (const s of described) for (const lang of LANGS) expect(s.content.description![lang]).toBeTruthy();
  });

  it('adds the procedures to a database made before the price list, and retires its old text', async () => {
    const db = await createMemoryDb();
    await db.query("DELETE FROM services WHERE id LIKE 'massage-%'");
    await db.query(`UPDATE services SET content = jsonb_set(content, '{description,ru}',
      to_jsonb('Массаж в отеле. Оставьте заявку, и мы расскажем, какие виды доступны и сколько они стоят.'::text)) WHERE id = 'massage'`);
    await seedCatalog(db);
    expect(procedures(await listServices(db))).toHaveLength(13);
    expect((await findService(db, 'massage'))!.content.description!.ru).not.toContain('сколько они стоят');
  });

  it('leaves an edited massage text and price alone', async () => {
    const db = await createMemoryDb();
    await db.query(`UPDATE services SET content = jsonb_set(content, '{description,ru}', '"Свой текст"'::jsonb) WHERE id = 'massage'`);
    await db.query("UPDATE services SET price_tjs = 780 WHERE id = 'massage-thai'");
    await seedCatalog(db);
    expect((await findService(db, 'massage'))!.content.description!.ru).toBe('Свой текст');
    expect((await findService(db, 'massage-thai'))!.priceTjs).toBe(780);
  });

  it('checks the upper bound of a price range', async () => {
    const db = await createMemoryDb();
    const data = JSON.parse(JSON.stringify({ rooms: [], services: await listServices(db) }));
    expect(checkCatalog(data)).toEqual([]);
    data.services.find((s: Service) => s.id === 'massage-sugaring').content.priceToTjs = 800;
    expect(checkCatalog(data)).toHaveLength(1);
  });
});

describe('massage booking', () => {
  it('offers the procedures instead of the general massage', async () => {
    const options = requestOptions(await listServices(await createMemoryDb()), 'ru');
    expect(options.filter((o) => o.procedure)).toHaveLength(13);
    expect(options.map((o) => o.id)).not.toContain('massage');
    expect(serviceAction((await findService(await createMemoryDb(), 'massage-thai'))!, 'en'))
      .toEqual({ href: '/en/request?service=massage-thai', label: 'Book a massage' });
  });

  it.each([[{ date: '' }], [{ time: '' }]])('needs a date and a time: %j', async (over) => {
    const thai = (await findService(await createMemoryDb(), 'massage-thai'))!;
    expect(parseServiceRequest(raw('massage-thai', over), thai, '2027-03-01')).toEqual({ ok: false, error: 'required' });
  });

  it.each([
    ['massage-thai', 'ru', 'Тайский массаж', '750 TJS'],
    ['massage-complex', 'en', 'Complex Massage', '1,200 TJS'],
    ['massage-sugaring', 'tg', 'Шугаринг', '900–1 000 TJS'],
  ])('writes the procedure and price of %s to the guest (%s) and the administration', async (id, lang, name, price) => {
    const db = await createMemoryDb();
    const service = (await findService(db, id))!;
    const parsed = parseServiceRequest(raw(id, { lang }), service, '2027-03-01');
    if (!parsed.ok) throw new Error(parsed.error);
    const sent: OutgoingEmail[] = [];
    const transport: Transport = async (message) => { sent.push(message); return 'sent'; };
    await notifyRequest(db, await createServiceRequest(db, parsed.value), service, transport);

    expect(sent.map((m) => m.to)).toEqual(['guest@example.com', 'tajpalace2026@gmail.com']);
    expect(sent[0].text).toContain(name);
    expect(sent[0].text).toContain(price);
    expect(sent[1].subject).toContain(service.content.name.ru);
    for (const part of ['+992900000000', '05.03.2027', '18:30']) expect(sent[1].text).toContain(part);
  });
});

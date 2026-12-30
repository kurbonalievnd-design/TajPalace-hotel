import { afterEach, describe, expect, it, vi } from 'vitest';
import { listRooms, listServices, seedCatalog } from '@/lib/catalog';
import { checkCatalog } from '@/lib/catalog-check';
import { createMemoryDb } from '@/lib/db';
import { LANGS } from '@/lib/i18n';
import { saunaTotal, shownCurrency, stayTotal, toUsd, usdRate } from '@/lib/pricing';

afterEach(() => vi.unstubAllEnvs());

describe('catalog', () => {
  it('starts with the three room categories at the given prices', async () => {
    const rooms = await listRooms(await createMemoryDb());
    expect(rooms.map((r) => [r.id, r.priceTjs, r.capacity])).toEqual([
      ['standard', 650, 2], ['deluxe', 900, 3], ['suite', 1100, 4],
    ]);
    expect(rooms.map((r) => r.content.name.ru)).toEqual(['Стандарт', 'Полулюкс', 'Люкс']);
  });

  it('keeps an edited price when the seed runs again', async () => {
    const db = await createMemoryDb();
    await db.query("UPDATE rooms SET price_tjs = 700 WHERE id = 'standard'");
    await seedCatalog(db);
    expect((await listRooms(db))[0].priceTjs).toBe(700);
  });

  it('keeps dry and wet SPA apart, invents no unknown prices, and hides inactive services', async () => {
    const db = await createMemoryDb();
    const services = await listServices(db);
    expect(services.filter((s) => !s.id.startsWith('massage-')).map((s) => s.id)).toEqual(['massage', 'spa', 'dry-spa', 'wet-spa', 'sauna', 'breakfast', 'restaurant', 'other']);
    expect(services.filter((s) => s.priceTjs !== null && s.category !== 'massage').map((s) => s.id)).toEqual(['sauna']);
    expect(services.find((s) => s.id === 'breakfast')!.content.schedule?.ru).toBe('08:00–10:00');
    await db.query("UPDATE services SET active = false WHERE id = 'other'");
    expect((await listServices(db)).map((s) => s.id)).not.toContain('other');
  });

  it('has every text in all three languages', async () => {
    const db = await createMemoryDb();
    const data = { rooms: await listRooms(db), services: await listServices(db) };
    expect(checkCatalog(data)).toEqual([]);
    for (const room of data.rooms) for (const lang of LANGS) expect(room.content.description[lang]).toBeTruthy();
  });

  it('refuses a content file with a bad price or a missing language', async () => {
    const db = await createMemoryDb();
    const data = JSON.parse(JSON.stringify({ rooms: await listRooms(db), services: await listServices(db) }));
    data.rooms[0].priceTjs = -5;
    data.services[1].content.name.tg = '';
    const errors = checkCatalog(data);
    expect(errors).toHaveLength(2);
    expect(errors[0]).toContain('standard');
  });
});

describe('pricing', () => {
  it.each([[1, 400], [5, 400], [6, 500], [7, 600], [8, 700], [20, 1900]])('charges %i people %i TJS for the sauna', (people, total) => {
    expect(saunaTotal(people, { priceTjs: 400, includedPeople: 5, extraPersonTjs: 100 })).toBe(total);
  });

  it('multiplies the nightly price by the nights', () => {
    expect(stayTotal(650, '2027-03-10', '2027-03-12')).toBe(1300);
    expect(stayTotal(650, '2027-03-12', '2027-03-10')).toBeNull();
  });

  it('converts to USD only with a rate from the settings', () => {
    vi.stubEnv('USD_TJS_RATE', '');
    expect(usdRate()).toBeNull();
    for (const wrong of ['abc', '0', '-3']) { vi.stubEnv('USD_TJS_RATE', wrong); expect(usdRate()).toBeNull(); }
    vi.stubEnv('USD_TJS_RATE', '10,9');
    expect(usdRate()).toBe(10.9);
    expect(toUsd(1090, 10.9)).toBe(100);
  });
});

describe('which currency leads', () => {
  it('follows the visitor’s choice only while a rate is set', () => {
    expect(shownCurrency('usd', 10.9)).toBe('usd');
    expect(shownCurrency('tjs', 10.9)).toBe('tjs');
    expect(shownCurrency(undefined, 10.9)).toBe('tjs');
    // The choice is remembered in a cookie: without a rate, somoni must lead again.
    expect(shownCurrency('usd', null)).toBe('tjs');
  });
});

// Rooms and services as stored in the database.
import { ROOMS_SEED, SERVICES_SEED } from './catalog-seed';
import type { Db } from './db';
import type { Lang } from './i18n';

export type Localized = Record<Lang, string>;

export interface Room {
  id: string;
  position: number;
  priceTjs: number;
  capacity: number;
  quantity: number;
  content: { name: Localized; description: Localized; features: Localized[] };
}

export const CATEGORIES = ['massage', 'spa', 'sauna', 'dining', 'other'] as const;
export type Category = (typeof CATEGORIES)[number];

export interface Service {
  id: string;
  category: Category;
  position: number;
  priceTjs: number | null;
  active: boolean;
  content: {
    name: Localized;
    /** null while the hotel has not said what the service consists of. */
    description: Localized | null;
    duration: Localized | null;
    schedule: Localized | null;
    conditions: Localized[];
    includedInStay?: boolean;
    /** Upper bound when the price is a range; `priceTjs` is then the lower one. */
    priceToTjs?: number;
    includedPeople?: number;
    extraPersonTjs?: number;
    dishes?: { name: Localized; description: Localized | null }[];
  };
}

/** One massage from the price list, as opposed to the general "massage" card. */
export const isProcedure = (service: Service) => service.category === 'massage' && service.id !== 'massage';

/** Starting texts written before the price list existed. */
const RETIRED = [{ id: 'massage', ru: 'Массаж в отеле. Оставьте заявку, и мы расскажем, какие виды доступны и сколько они стоят.' }];

/** Adds what is missing and never overwrites: prices edited in the database stay. */
export async function seedCatalog(db: Db): Promise<void> {
  for (const room of ROOMS_SEED) {
    await db.query(
      `INSERT INTO rooms (id, position, price_tjs, capacity, quantity, content)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb) ON CONFLICT (id) DO NOTHING`,
      [room.id, room.position, room.priceTjs, room.capacity, room.quantity, JSON.stringify(room.content)]);
  }
  for (const service of SERVICES_SEED) {
    await db.query(
      `INSERT INTO services (id, category, position, price_tjs, active, content)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb) ON CONFLICT (id) DO NOTHING`,
      [service.id, service.category, service.position, service.priceTjs, service.active, JSON.stringify(service.content)]);
  }
  // A starting text that nobody has edited is brought up to date.
  for (const { id, ru } of RETIRED) {
    const current = SERVICES_SEED.find((service) => service.id === id)!;
    await db.query(`UPDATE services SET content = $1::jsonb WHERE id = $2 AND content->'description'->>'ru' = $3`,
      [JSON.stringify(current.content), id, ru]);
  }
}

const ROOM_COLUMNS = 'id, position, price_tjs AS "priceTjs", capacity, quantity, content';
const SERVICE_COLUMNS = 'id, category, position, price_tjs AS "priceTjs", active, content';

export const listRooms = (db: Db) => db.query<Room>(`SELECT ${ROOM_COLUMNS} FROM rooms ORDER BY position, id`);

export async function findRoom(db: Db, id: string): Promise<Room | null> {
  const [room] = await db.query<Room>(`SELECT ${ROOM_COLUMNS} FROM rooms WHERE id = $1`, [id]);
  return room ?? null;
}

export const listServices = (db: Db) =>
  db.query<Service>(`SELECT ${SERVICE_COLUMNS} FROM services WHERE active ORDER BY position, id`);

export async function findService(db: Db, id: string): Promise<Service | null> {
  const [service] = await db.query<Service>(`SELECT ${SERVICE_COLUMNS} FROM services WHERE id = $1 AND active`, [id]);
  return service ?? null;
}

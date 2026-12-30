import { mkdirSync } from 'node:fs';
import { seedCatalog } from './catalog';
import { localDbDir } from './local-db-dir';

export interface Db {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  transaction<T>(fn: (tx: Db) => Promise<T>): Promise<T>;
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS bookings (
  id SERIAL PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  room_type TEXT NOT NULL,
  check_in DATE NOT NULL,
  check_out DATE NOT NULL,
  guests INTEGER NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  comment TEXT NOT NULL DEFAULT '',
  lang TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'confirmed',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS bookings_room_dates ON bookings (room_type, check_in, check_out);
CREATE TABLE IF NOT EXISTS email_log (
  id SERIAL PRIMARY KEY,
  kind TEXT NOT NULL,
  recipient TEXT NOT NULL,
  subject TEXT NOT NULL,
  status TEXT NOT NULL,
  error TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- The nightly price agreed when booking. Empty for bookings made before prices existed.
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS price_tjs INTEGER;
CREATE TABLE IF NOT EXISTS rooms (
  id TEXT PRIMARY KEY,
  position INTEGER NOT NULL DEFAULT 0,
  price_tjs INTEGER NOT NULL,
  capacity INTEGER NOT NULL,
  quantity INTEGER NOT NULL,
  content JSONB NOT NULL
);
CREATE TABLE IF NOT EXISTS services (
  id TEXT PRIMARY KEY,
  category TEXT NOT NULL,
  position INTEGER NOT NULL DEFAULT 0,
  price_tjs INTEGER,
  active BOOLEAN NOT NULL DEFAULT true,
  content JSONB NOT NULL
);
CREATE TABLE IF NOT EXISTS service_requests (
  id SERIAL PRIMARY KEY,
  service_id TEXT NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  date DATE,
  time TEXT NOT NULL DEFAULT '',
  people INTEGER,
  total_tjs INTEGER,
  comment TEXT NOT NULL DEFAULT '',
  lang TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
`;

/** PGlite: real PostgreSQL running inside the process. Used for development and tests. */
async function openPglite(dataDir?: string): Promise<Db> {
  const { PGlite } = await import('@electric-sql/pglite');
  if (dataDir) mkdirSync(dataDir, { recursive: true });
  const pg = new PGlite(dataDir);
  await pg.exec(SCHEMA);

  const db: Db = {
    query: async <T>(sql: string, params?: unknown[]) => (await pg.query<T>(sql, params)).rows,
    transaction: <T>(fn: (tx: Db) => Promise<T>) =>
      pg.transaction(async (t) => {
        const tx: Db = {
          query: async <R>(sql: string, params?: unknown[]) => (await t.query<R>(sql, params)).rows,
          transaction: (inner) => inner(tx),
        };
        return fn(tx);
      }) as Promise<T>,
  };
  await seedCatalog(db);
  return db;
}

async function openPostgres(connectionString: string): Promise<Db> {
  const { default: pg } = await import('pg');
  const pool = new pg.Pool({ connectionString });
  // Without a listener, a dropped idle connection would crash the process.
  pool.on('error', (error) => console.error('Database connection error', error));
  await pool.query(SCHEMA);

  const db: Db = {
    query: async <T>(sql: string, params?: unknown[]) => (await pool.query(sql, params as never)).rows as T[],
    async transaction(fn) {
      const client = await pool.connect();
      const tx: Db = {
        query: async <R>(sql: string, params?: unknown[]) => (await client.query(sql, params as never)).rows as R[],
        transaction: (inner) => inner(tx),
      };
      try {
        await client.query('BEGIN');
        const result = await fn(tx);
        await client.query('COMMIT');
        return result;
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    },
  };
  await seedCatalog(db);
  return db;
}

export const createMemoryDb = () => openPglite();

const globalForDb = globalThis as { appDb?: Promise<Db> };

/** The application database, opened once per process. */
export function getDb(): Promise<Db> {
  if (!globalForDb.appDb) {
    const url = process.env.DATABASE_URL;
    if (!url && process.env.NODE_ENV === 'production' && process.env.ALLOW_LOCAL_DB !== '1') {
      return Promise.reject(new Error('DATABASE_URL is required in production'));
    }
    globalForDb.appDb = url ? openPostgres(url) : openPglite(localDbDir());
    // A failed start must be retried on the next request, not cached.
    globalForDb.appDb.catch(() => { globalForDb.appDb = undefined; });
  }
  return globalForDb.appDb;
}

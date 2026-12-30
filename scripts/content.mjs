// Edit prices, texts and services without an admin panel:
//   npm run content:export   — the database → content/catalog.json
//   npm run content:import   — content/catalog.json → the database
// With the built-in local database (no DATABASE_URL) stop the site first: only one program can open it.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { checkCatalog } from '../src/lib/catalog-check.ts';
import { localDbDir } from '../src/lib/local-db-dir.ts';

const [command, file = 'content/catalog.json'] = process.argv.slice(2);
if (command !== 'export' && command !== 'import') {
  console.error('Использование: node scripts/content.mjs export|import [файл]');
  process.exit(1);
}

async function open() {
  const url = process.env.DATABASE_URL;
  if (url) {
    const { default: pg } = await import('pg');
    const client = new pg.Client({ connectionString: url });
    await client.connect();
    return { query: async (sql, params) => (await client.query(sql, params)).rows, close: () => client.end() };
  }
  const dir = localDbDir();
  if (!existsSync(dir)) throw new Error('Локальной базы ещё нет: запустите сайт и откройте любую страницу.');
  const { PGlite } = await import('@electric-sql/pglite');
  const db = new PGlite(dir);
  return { query: async (sql, params) => (await db.query(sql, params)).rows, close: () => db.close() };
}

const db = await open();
try {
  if (command === 'export') {
    const rooms = await db.query(
      'SELECT id, position, price_tjs AS "priceTjs", capacity, quantity, content FROM rooms ORDER BY position, id');
    const services = await db.query(
      'SELECT id, category, position, price_tjs AS "priceTjs", active, content FROM services ORDER BY position, id');
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, `${JSON.stringify({ rooms, services }, null, 2)}\n`);
    console.log(`Записано в ${file}: номеров — ${rooms.length}, услуг — ${services.length}.`);
  } else {
    const data = JSON.parse(readFileSync(file, 'utf8'));
    const errors = checkCatalog(data);
    if (errors.length) throw new Error(`Файл не загружен:\n${errors.join('\n')}`);
    // Nothing is ever deleted: to remove a service from the site set "active": false.
    await db.query('BEGIN');
    try {
      for (const r of data.rooms) {
        await db.query(
          `INSERT INTO rooms (id, position, price_tjs, capacity, quantity, content) VALUES ($1, $2, $3, $4, $5, $6::jsonb)
           ON CONFLICT (id) DO UPDATE SET position = $2, price_tjs = $3, capacity = $4, quantity = $5, content = $6::jsonb`,
          [r.id, r.position, r.priceTjs, r.capacity, r.quantity, JSON.stringify(r.content)]);
      }
      for (const s of data.services) {
        await db.query(
          `INSERT INTO services (id, category, position, price_tjs, active, content) VALUES ($1, $2, $3, $4, $5, $6::jsonb)
           ON CONFLICT (id) DO UPDATE SET category = $2, position = $3, price_tjs = $4, active = $5, content = $6::jsonb`,
          [s.id, s.category, s.position, s.priceTjs, s.active, JSON.stringify(s.content)]);
      }
      await db.query('COMMIT');
    } catch (error) {
      await db.query('ROLLBACK');
      throw error;
    }
    console.log(`Загружено: номеров — ${data.rooms.length}, услуг — ${data.services.length}.`);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await db.close();
}

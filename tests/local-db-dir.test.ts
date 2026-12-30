import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { localDbDir } from '@/lib/local-db-dir';

const home = resolve('/home/u');
const cloud = resolve('/home/u/OneDrive');

describe('localDbDir', () => {
  it('keeps the database next to the project', () => {
    expect(localDbDir({ OneDrive: cloud }, resolve('/home/u/code/site'), home)).toBe('.data/pglite');
  });

  // OneDrive marks synced folders read-only, and PostgreSQL then refuses to open them.
  it('moves it out of a project that OneDrive synchronises', () => {
    expect(localDbDir({ OneDrive: cloud }, join(cloud, 'Desktop', 'site'), home)).toBe(join(home, '.taj-palace-hotel', 'pglite'));
    expect(localDbDir({ OneDrive: cloud }, resolve('/home/u/OneDrive-old/site'), home)).toBe('.data/pglite');
  });

  it('obeys LOCAL_DB_DIR', () => {
    expect(localDbDir({ OneDrive: cloud, LOCAL_DB_DIR: 'x/db' }, join(cloud, 'site'), home)).toBe('x/db');
  });
});

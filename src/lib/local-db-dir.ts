// Where the built-in local database lives. No project imports: scripts/content.mjs loads this file directly.
import { homedir } from 'node:os';
import { join, resolve, sep } from 'node:path';

export function localDbDir(env: Record<string, string | undefined> = process.env, cwd = process.cwd(), home = homedir()): string {
  if (env.LOCAL_DB_DIR) return env.LOCAL_DB_DIR;
  // OneDrive marks synced folders read-only, and PostgreSQL then refuses to open its own data.
  // turbopackIgnore: these paths are only compared, so the build must not trace the project through them.
  const here = `${resolve(/*turbopackIgnore: true*/ cwd)}${sep}`.toLowerCase();
  const synced = [env.OneDrive, env.OneDriveConsumer, env.OneDriveCommercial]
    .some((root) => root && here.startsWith(`${resolve(/*turbopackIgnore: true*/ root)}${sep}`.toLowerCase()));
  return synced ? join(home, '.taj-palace-hotel', 'pglite') : '.data/pglite';
}

import type { MetadataRoute } from 'next';
import { listRooms } from '@/lib/catalog';
import { siteUrl } from '@/lib/config';
import { getDb } from '@/lib/db';
import { LANGS } from '@/lib/i18n';

export const dynamic = 'force-dynamic'; // the list of rooms is in the database

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const rooms = await listRooms(await getDb());
  const paths = ['', '/rooms', ...rooms.map((room) => `/rooms/${room.id}`),
    '/services', '/massage', '/spa', '/sauna', '/dining', '/request'];
  return paths.flatMap((path) => {
    const languages = Object.fromEntries(LANGS.map((lang) => [lang, siteUrl(`/${lang}${path}`)]));
    return LANGS.map((lang) => ({ url: siteUrl(`/${lang}${path}`), alternates: { languages } }));
  });
}

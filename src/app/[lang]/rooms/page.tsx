import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { listRooms } from '@/lib/catalog';
import { getDb } from '@/lib/db';
import { dict } from '@/lib/dict';
import { isLang } from '@/lib/i18n';
import { usdRate } from '@/lib/pricing';
import { pageMetadata } from '@/lib/seo';
import { RoomCard } from '../../cards';
import { PageFrame } from '../../page-frame';
import { RateNote } from '../../price';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: PageProps<'/[lang]/rooms'>): Promise<Metadata> {
  const { lang } = await params;
  return isLang(lang) ? pageMetadata(lang, '/rooms', dict(lang).seo.rooms) : {};
}

export default async function Rooms({ params }: PageProps<'/[lang]/rooms'>) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = dict(lang);
  const rooms = await listRooms(await getDb());
  const rate = usdRate();

  return (
    <PageFrame lang={lang} path="/rooms" title={t.roomsTitle} intro={t.breakfastIncluded}>
      <section>
        <h2 className="sr-only">{t.rooms}</h2>
        <div className="cards">
          {rooms.map((room) => <RoomCard key={room.id} room={room} lang={lang} rate={rate} />)}
        </div>
        <RateNote rate={rate} lang={lang} />
      </section>
      <p>{t.servicesNote} <Link href={`/${lang}/services`}>{t.allServices}</Link></p>
    </PageFrame>
  );
}

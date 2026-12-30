import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { findRoom } from '@/lib/catalog';
import { getDb } from '@/lib/db';
import { dict, fill } from '@/lib/dict';
import { HOTEL } from '@/lib/hotel';
import { isLang } from '@/lib/i18n';
import { formatAmount, usdRate } from '@/lib/pricing';
import { pageMetadata } from '@/lib/seo';
import { bookHref } from '../../../cards';
import { PageFrame } from '../../../page-frame';
import { Photo, photosOf } from '../../../photo';
import { Price, RateNote } from '../../../price';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: PageProps<'/[lang]/rooms/[id]'>): Promise<Metadata> {
  const { lang, id } = await params;
  if (!isLang(lang)) return {};
  const room = await findRoom(await getDb(), id);
  if (!room) return {};
  const t = dict(lang);
  return pageMetadata(lang, `/rooms/${room.id}`, {
    title: `${room.content.name[lang]} — ${formatAmount(room.priceTjs, lang)} TJS ${t.perNight} | ${HOTEL.name}`,
    description: `${room.content.description[lang]} ${t.category}.`,
  });
}

export default async function RoomPage({ params }: PageProps<'/[lang]/rooms/[id]'>) {
  const { lang, id } = await params;
  if (!isLang(lang)) notFound();
  const room = await findRoom(await getDb(), id);
  if (!room) notFound();
  const t = dict(lang);
  const rate = usdRate();
  const { name, description, features } = room.content;
  const photos = photosOf(room.id);

  return (
    <PageFrame lang={lang} path={`/rooms/${room.id}`} title={name[lang]}>
      <div className="columns">
        <div className="gallery">
          {photos.length > 1
            ? photos.map((src) => <Photo key={src} name={room.id} src={src} alt={name[lang]} lang={lang} />)
            : <Photo name={room.id} alt={name[lang]} lang={lang} />}
        </div>
        <div>
          <Price tjs={room.priceTjs} rate={rate} lang={lang} unit={t.perNight} />
          <RateNote rate={rate} lang={lang} />
          <p>{fill(t.upTo, { n: room.capacity })}</p>
          <p>{description[lang]}</p>
          <h2>{t.amenities}</h2>
          <ul className="tags">{features.map((feature) => <li key={feature.en}>{feature[lang]}</li>)}</ul>
          <div className="actions">
            <Link className="button" href={bookHref(lang, room.id)}>{t.bookRoom}</Link>
            <Link className="button quiet" href={`/${lang}/rooms`}>{t.allRooms}</Link>
          </div>
        </div>
      </div>
    </PageFrame>
  );
}

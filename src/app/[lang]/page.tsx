import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { today } from '@/lib/bookings';
import { listRooms, listServices } from '@/lib/catalog';
import { siteUrl } from '@/lib/config';
import { getDb } from '@/lib/db';
import { dict, fill } from '@/lib/dict';
import { HOTEL } from '@/lib/hotel';
import { isLang } from '@/lib/i18n';
import { formatAmount, usdRate } from '@/lib/pricing';
import { pageMetadata } from '@/lib/seo';
import { BookingForm } from '../booking-form';
import { RoomCard } from '../cards';
import { Chorkhona } from '../chorkhona';
import { Photo } from '../photo';
import { RateNote } from '../price';
import { SiteFooter } from '../site-footer';
import { SiteHeader } from '../site-header';

export const dynamic = 'force-dynamic'; // prices come from the database, the earliest date is today

export async function generateMetadata({ params }: PageProps<'/[lang]'>): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const { title, description } = dict(lang).seo.home;
  const rooms = await listRooms(await getDb());
  const from = formatAmount(Math.min(...rooms.map((room) => room.priceTjs)), lang);
  return pageMetadata(lang, '', { title, description: fill(description, { from }) });
}

export default async function Home({ params, searchParams }: PageProps<'/[lang]'>) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = dict(lang);
  const db = await getDb();
  const rooms = await listRooms(db);
  const services = await listServices(db);
  const rate = usdRate();
  const { room } = await searchParams;
  const chosen = rooms.find((candidate) => candidate.id === room)?.id;

  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'Hotel',
    name: HOTEL.name,
    url: siteUrl(`/${lang}`),
    email: HOTEL.email,
    telephone: [HOTEL.mobile, HOTEL.landline],
    address: { '@type': 'PostalAddress', streetAddress: HOTEL.street, addressLocality: HOTEL.city, addressCountry: HOTEL.country },
    starRating: { '@type': 'Rating', ratingValue: HOTEL.stars },
  };
  const teasers = [['massage', '/massage'], ['spa', '/spa'], ['sauna', '/sauna'], ['breakfast', '/dining']] as const;

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
      <header className="top">
        <SiteHeader lang={lang} />
        <div className="wrap hero">
          <div>
            <h1>Taj Palace Hotel &amp; Spa</h1>
            <p>{t.category}</p>
            <p><a className="button gold" href="#book">{t.bookTitle}</a></p>
          </div>
          <Chorkhona />
        </div>
      </header>
      <main className="wrap flow">
        <section>
          <h2>{t.roomsTitle}</h2>
          <div className="cards">
            {rooms.map((item) => <RoomCard key={item.id} room={item} lang={lang} rate={rate} />)}
          </div>
          <RateNote rate={rate} lang={lang} />
        </section>

        <section id="book" className="columns">
          <div>
            <h2>{t.servicesTitle}</h2>
            <p>{t.servicesNote}</p>
            <ul className="links">
              {teasers.map(([id, path]) => {
                const service = services.find((candidate) => candidate.id === id);
                return service ? (
                  <li key={id}>
                    <Link href={`/${lang}${path}`}>
                      <Photo name={id} alt="" lang={lang} />
                      <strong>{service.content.name[lang]}</strong>
                    </Link>
                  </li>
                ) : null;
              })}
            </ul>
            <p><Link href={`/${lang}/services`}>{t.allServices}</Link></p>
          </div>
          <div className="panel">
            <h2>{t.bookTitle}</h2>
            <BookingForm key={chosen ?? ''} lang={lang} todayDate={today()} rate={rate} initialRoom={chosen}
              rooms={rooms.map((item) => ({ id: item.id, name: item.content.name[lang], capacity: item.capacity, priceTjs: item.priceTjs }))} />
          </div>
        </section>
      </main>
      <SiteFooter lang={lang} />
    </>
  );
}

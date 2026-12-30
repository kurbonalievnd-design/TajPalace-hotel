import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { listServices } from '@/lib/catalog';
import { getDb } from '@/lib/db';
import { dict } from '@/lib/dict';
import { isLang } from '@/lib/i18n';
import { usdRate } from '@/lib/pricing';
import { pageMetadata } from '@/lib/seo';
import { ServiceCard } from '../../cards';
import { PageFrame } from '../../page-frame';
import { Photo, photosOf } from '../../photo';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: PageProps<'/[lang]/dining'>): Promise<Metadata> {
  const { lang } = await params;
  return isLang(lang) ? pageMetadata(lang, '/dining', dict(lang).seo.dining) : {};
}

export default async function Dining({ params }: PageProps<'/[lang]/dining'>) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = dict(lang);
  const dining = (await listServices(await getDb())).filter((service) => service.category === 'dining');
  const dishes = dining.flatMap((service) => service.content.dishes ?? []);
  const gallery = [...photosOf('breakfast').slice(1), ...photosOf('restaurant').slice(1)];
  const rate = usdRate();
  const title = t.diningTitle;

  return (
    <PageFrame lang={lang} path="/dining" title={title} intro={t.breakfastIncluded}>
      <section>
        <h2 className="sr-only">{title}</h2>
        <div className="cards pair">
          {dining.map((service) => <ServiceCard key={service.id} service={service} lang={lang} rate={rate} />)}
        </div>
      </section>
      {gallery.length > 0 && (
        <div className="cards">
          {gallery.map((src) => <Photo key={src} name="restaurant" src={src} alt={title} lang={lang} />)}
        </div>
      )}
      <section>
        <h2>{t.dishes}</h2>
        {dishes.length === 0 ? <p className="note">{t.menuSoon}</p> : (
          <ul className="dishes">
            {dishes.map((dish) => (
              <li key={dish.name.en}><strong>{dish.name[lang]}</strong>{dish.description && <span>{dish.description[lang]}</span>}</li>
            ))}
          </ul>
        )}
      </section>
    </PageFrame>
  );
}

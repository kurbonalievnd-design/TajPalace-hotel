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
import { RateNote } from '../../price';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: PageProps<'/[lang]/services'>): Promise<Metadata> {
  const { lang } = await params;
  return isLang(lang) ? pageMetadata(lang, '/services', dict(lang).seo.services) : {};
}

export default async function Services({ params }: PageProps<'/[lang]/services'>) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = dict(lang);
  // Individual massage types live on the massage page; here there is one card for massage.
  const services = (await listServices(await getDb())).filter((s) => s.category !== 'massage' || s.id === 'massage');
  const rate = usdRate();

  return (
    <PageFrame lang={lang} path="/services" title={t.servicesTitle} intro={t.servicesNote}>
      <section>
        <h2 className="sr-only">{t.allServices}</h2>
        <div className="cards">
          {services.map((service) => <ServiceCard key={service.id} service={service} lang={lang} rate={rate} details />)}
        </div>
        <RateNote rate={rate} lang={lang} />
      </section>
    </PageFrame>
  );
}

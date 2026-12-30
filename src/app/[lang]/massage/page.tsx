import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isProcedure, listServices } from '@/lib/catalog';
import { getDb } from '@/lib/db';
import { dict } from '@/lib/dict';
import { isLang } from '@/lib/i18n';
import { usdRate } from '@/lib/pricing';
import { pageMetadata } from '@/lib/seo';
import { ServiceCard } from '../../cards';
import { PageFrame } from '../../page-frame';
import { RateNote } from '../../price';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: PageProps<'/[lang]/massage'>): Promise<Metadata> {
  const { lang } = await params;
  return isLang(lang) ? pageMetadata(lang, '/massage', dict(lang).seo.massage) : {};
}

export default async function Massage({ params }: PageProps<'/[lang]/massage'>) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = dict(lang);
  const massage = (await listServices(await getDb())).filter((service) => service.category === 'massage');
  const general = massage.find((service) => service.id === 'massage');
  const types = massage.filter(isProcedure);
  const rate = usdRate();

  return (
    <PageFrame lang={lang} path="/massage" title={t.navMassage} intro={t.reqNotConfirmed}>
      <section className="catalog">
        <h2>{t.massageTypes}</h2>
        {types.length === 0 && <p className="note">{t.massageSoon}</p>}
        <div className="cards">
          {(types.length ? types : general ? [general] : []).map((service) =>
            <ServiceCard key={service.id} service={service} lang={lang} rate={rate} />)}
        </div>
        <RateNote rate={rate} lang={lang} />
      </section>
    </PageFrame>
  );
}

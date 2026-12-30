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

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: PageProps<'/[lang]/spa'>): Promise<Metadata> {
  const { lang } = await params;
  return isLang(lang) ? pageMetadata(lang, '/spa', dict(lang).seo.spa) : {};
}

export default async function Spa({ params }: PageProps<'/[lang]/spa'>) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = dict(lang);
  const spa = (await listServices(await getDb())).filter((service) => service.category === 'spa');
  const overview = spa.find((service) => service.id === 'spa');
  const rate = usdRate();

  return (
    <PageFrame lang={lang} path="/spa" title={overview?.content.name[lang] ?? t.navSpa} intro={overview?.content.description?.[lang]}>
      <section>
        <h2 className="sr-only">{t.navSpa}</h2>
        <div className="cards pair">
          {spa.filter((service) => service.id !== 'spa').map((service) =>
            <ServiceCard key={service.id} service={service} lang={lang} rate={rate} />)}
        </div>
      </section>
    </PageFrame>
  );
}

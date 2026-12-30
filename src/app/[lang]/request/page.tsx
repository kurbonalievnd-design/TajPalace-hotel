import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { today } from '@/lib/bookings';
import { listServices } from '@/lib/catalog';
import { getDb } from '@/lib/db';
import { dict, fill } from '@/lib/dict';
import { isLang } from '@/lib/i18n';
import { usdRate } from '@/lib/pricing';
import { pageMetadata } from '@/lib/seo';
import { PageFrame } from '../../page-frame';
import { RequestForm } from '../../request-form';
import { requestOptions } from '../../request-options';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: PageProps<'/[lang]/request'>): Promise<Metadata> {
  const { lang } = await params;
  return isLang(lang) ? pageMetadata(lang, '/request', dict(lang).seo.request) : {};
}

export default async function Request({ params, searchParams }: PageProps<'/[lang]/request'>) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = dict(lang);
  const services = await listServices(await getDb());
  const all = requestOptions(services, lang);
  const { service, sent } = await searchParams;
  const sentOption = all.find((option) => option.id === sent);
  const chosen = all.find((option) => option.id === service)?.id;
  // Coming from a massage card: the form lists the massages only.
  const massage = services.some((item) => item.id === (sentOption?.id ?? service) && item.category === 'massage');
  const options = massage ? all.filter((option) => option.procedure) : all;

  // The language switch keeps the chosen service.
  const query = sentOption ? `?sent=${sentOption.id}` : chosen ? `?service=${chosen}` : massage ? '?service=massage' : '';

  return (
    <PageFrame lang={lang} path={`/request${query}`} title={massage ? t.massageBooking : t.reqTitle} intro={t.servicesNote}>
      <div className="narrow">
        {sentOption ? (
          <>
            <p className="note" role="status">{fill(t.reqSent, { service: sentOption.name })}</p>
            <p><Link href={`/${lang}/${massage ? 'massage' : 'services'}`}>{massage ? t.allMassages : t.allServices}</Link></p>
          </>
        ) : (
          <section className="panel">
            <RequestForm key={chosen ?? ''} lang={lang} todayDate={today()} services={options} rate={usdRate()}
              initialService={chosen} massage={massage} />
          </section>
        )}
      </div>
    </PageFrame>
  );
}

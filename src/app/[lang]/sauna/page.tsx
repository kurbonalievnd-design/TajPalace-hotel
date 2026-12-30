import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { today } from '@/lib/bookings';
import { findService } from '@/lib/catalog';
import { getDb } from '@/lib/db';
import { dict, fill } from '@/lib/dict';
import { isLang } from '@/lib/i18n';
import { saunaTotal, usdRate } from '@/lib/pricing';
import { pageMetadata } from '@/lib/seo';
import { PageFrame } from '../../page-frame';
import { Photo } from '../../photo';
import { Price, RateNote } from '../../price';
import { RequestForm } from '../../request-form';
import { requestOptions } from '../../request-options';
import { ServicePrice } from '../../cards';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: PageProps<'/[lang]/sauna'>): Promise<Metadata> {
  const { lang } = await params;
  return isLang(lang) ? pageMetadata(lang, '/sauna', dict(lang).seo.sauna) : {};
}

export default async function Sauna({ params }: PageProps<'/[lang]/sauna'>) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = dict(lang);
  const sauna = await findService(await getDb(), 'sauna');
  if (!sauna) notFound();
  const rate = usdRate();
  const { name, description, conditions } = sauna.content;
  const options = requestOptions([sauna], lang);
  const group = options[0].group;

  return (
    <PageFrame lang={lang} path="/sauna" title={name[lang]} intro={description?.[lang]}>
      <div className="columns">
        <section>
          <Photo name="sauna" alt={name[lang]} lang={lang} />
          <h2>{t.price}</h2>
          <p><ServicePrice service={sauna} lang={lang} rate={rate} /></p>
          {group && (
            <table className="prices">
              <tbody>
                {[0, 1, 2, 3].map((extra) => {
                  const people = group.includedPeople + extra;
                  return (
                    <tr key={people}>
                      <th scope="row">{fill(t.saunaTotal, { n: extra === 0 ? `1–${people}` : people })}</th>
                      <td><Price tjs={saunaTotal(people, group)} rate={rate} lang={lang} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
          <RateNote rate={rate} lang={lang} />
          <h2>{t.conditions}</h2>
          <ul>{conditions.map((condition) => <li key={condition.en}>{condition[lang]}</li>)}</ul>
        </section>
        <section className="panel" id="order">
          <h2>{t.actSauna}</h2>
          <RequestForm lang={lang} todayDate={today()} services={options} rate={rate} fixed />
        </section>
      </div>
    </PageFrame>
  );
}

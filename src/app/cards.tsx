import Link from 'next/link';
import { isProcedure, type Room, type Service } from '@/lib/catalog';
import { dict, fill } from '@/lib/dict';
import type { Lang } from '@/lib/i18n';
import { formatAmount } from '@/lib/pricing';
import { Photo } from './photo';
import { Price } from './price';

export const bookHref = (lang: Lang, room: string) => `/${lang}?room=${room}#book`;

export function RoomCard({ room, lang, rate }: { room: Room; lang: Lang; rate: number | null }) {
  const t = dict(lang);
  const { name, description, features } = room.content;
  return (
    <article className="card">
      <Photo name={room.id} alt={name[lang]} lang={lang} />
      <div className="card-body">
        <h3>{name[lang]}</h3>
        <Price tjs={room.priceTjs} rate={rate} lang={lang} unit={t.perNight} />
        <p className="muted">{fill(t.upTo, { n: room.capacity })}</p>
        <p>{description[lang]}</p>
        <ul className="tags" aria-label={t.amenities}>
          {features.map((feature) => <li key={feature.en}>{feature[lang]}</li>)}
        </ul>
        <div className="actions">
          <Link className="button" href={bookHref(lang, room.id)}>{t.bookRoom}</Link>
          <Link className="button quiet" href={`/${lang}/rooms/${room.id}`}>{t.details}</Link>
        </div>
      </div>
    </article>
  );
}

export function ServicePrice({ service, lang, rate }: { service: Service; lang: Lang; rate: number | null }) {
  const t = dict(lang);
  const { includedInStay, includedPeople, extraPersonTjs } = service.content;
  if (includedInStay) return <>{t.included}</>;
  if (service.priceTjs === null) return <span className="tba">{t.tba}</span>;
  return (
    <>
      <Price tjs={service.priceTjs} rate={rate} lang={lang} />
      {includedPeople !== undefined && (
        <span className="rule">{fill(t.saunaRule, {
          base: formatAmount(service.priceTjs, lang), n: includedPeople, extra: formatAmount(extraPersonTjs ?? 0, lang),
        })}</span>
      )}
    </>
  );
}

/** Where the button of a service leads, and what it says. */
export function serviceAction(service: Service, lang: Lang): { href: string; label: string } {
  const t = dict(lang);
  const request = `/${lang}/request?service=${service.id}`;
  switch (service.category) {
    case 'massage': return { href: request, label: t.actMassage };
    case 'spa': return service.id === 'spa' ? { href: `/${lang}/spa`, label: t.details } : { href: request, label: t.actSpa };
    case 'sauna': return { href: `/${lang}/sauna#order`, label: t.actSauna };
    default: return { href: request, label: t.actInfo };
  }
}

const PAGE_OF: Record<string, string> = { 'dry-spa': '/spa', 'wet-spa': '/spa', sauna: '/sauna', breakfast: '/dining', restaurant: '/dining' };

/** A card of the massage catalog: only what the hotel has confirmed, with no "to be announced" lines. */
function MassageCard({ service, lang, rate, details }: {
  service: Service; lang: Lang; rate: number | null; details: boolean;
}) {
  const t = dict(lang);
  const { name, description, duration, conditions, priceToTjs } = service.content;
  const action = serviceAction(service, lang);
  return (
    <article className="card massage" id={service.id}>
      <Photo name={service.id} alt={name[lang]} lang={lang} />
      <div className="card-body">
        <h3>{name[lang]}</h3>
        {service.priceTjs !== null && <Price tjs={service.priceTjs} to={priceToTjs} rate={rate} lang={lang} />}
        {description && <p>{description[lang]}</p>}
        {duration && <dl className="facts"><dt>{t.duration}</dt><dd>{duration[lang]}</dd></dl>}
        {conditions.length > 0 && <ul>{conditions.map((condition) => <li key={condition.en}>{condition[lang]}</li>)}</ul>}
        <div className="actions">
          <Link className="button" href={action.href}>{action.label}</Link>
          {details && !isProcedure(service) && <Link className="button quiet" href={`/${lang}/massage`}>{t.details}</Link>}
        </div>
      </div>
    </article>
  );
}

export function ServiceCard({ service, lang, rate, details = false }: {
  service: Service; lang: Lang; rate: number | null; details?: boolean;
}) {
  const t = dict(lang);
  const { name, description, duration, schedule, conditions } = service.content;
  const action = serviceAction(service, lang);
  if (service.category === 'massage') return <MassageCard service={service} lang={lang} rate={rate} details={details} />;
  return (
    <article className="card" id={service.id}>
      <Photo name={service.id} alt={name[lang]} lang={lang} />
      <div className="card-body">
        <h3>{name[lang]}</h3>
        {description && <p>{description[lang]}</p>}
        {/* The SPA overview has no price of its own: the two SPA services do. */}
        {service.id !== 'spa' && (
          <dl className="facts">
            <dt>{t.price}</dt><dd><ServicePrice service={service} lang={lang} rate={rate} /></dd>
            <dt>{t.duration}</dt><dd>{duration?.[lang] ?? <span className="tba">{t.tba}</span>}</dd>
            <dt>{t.conditions}</dt>
            <dd>{conditions.length
              ? <ul>{conditions.map((condition) => <li key={condition.en}>{condition[lang]}</li>)}</ul>
              : <span className="tba">{t.tba}</span>}</dd>
            {schedule && <><dt>{t.schedule}</dt><dd>{schedule[lang]}</dd></>}
          </dl>
        )}
        <div className="actions">
          <Link className="button" href={action.href}>{action.label}</Link>
          {details && PAGE_OF[service.id] && <Link className="button quiet" href={`/${lang}${PAGE_OF[service.id]}`}>{t.details}</Link>}
        </div>
      </div>
    </article>
  );
}

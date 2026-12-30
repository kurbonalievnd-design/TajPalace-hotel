import Link from 'next/link';
import { dict } from '@/lib/dict';
import { HOTEL, telHref } from '@/lib/hotel';
import type { Lang } from '@/lib/i18n';
import { sections } from './site-header';

export function SiteFooter({ lang }: { lang: Lang }) {
  const t = dict(lang);
  return (
    <footer id="contacts">
      <div className="wrap contacts">
        <div>
          <h2>{t.contacts}</h2>
          <p className="brand">{HOTEL.name}</p>
          <p>{t.category}</p>
        </div>
        <dl>
          <dt>{t.address}</dt><dd>{HOTEL.address[lang]}</dd>
          <dt>{t.mobile}</dt><dd><a href={telHref(HOTEL.mobile)}>{HOTEL.mobile}</a></dd>
          <dt>{t.landline}</dt><dd><a href={telHref(HOTEL.landline)}>{HOTEL.landline}</a></dd>
          <dt>{t.email}</dt><dd><a href={`mailto:${HOTEL.email}`}>{HOTEL.email}</a></dd>
        </dl>
        <nav aria-label={t.menuLabel}>
          {sections(lang).map(([section, label]) => <Link key={section} href={`/${lang}${section}`}>{label}</Link>)}
        </nav>
      </div>
      <div className="wrap copyright">© {HOTEL.name}</div>
    </footer>
  );
}

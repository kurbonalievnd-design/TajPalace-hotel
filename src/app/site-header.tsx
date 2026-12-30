import { cookies } from 'next/headers';
import Link from 'next/link';
import { dict } from '@/lib/dict';
import { LANGS, type Lang } from '@/lib/i18n';
import { usdRate } from '@/lib/pricing';
import { CurrencySwitch } from './currency-switch';

export const sections = (lang: Lang) => {
  const t = dict(lang);
  return [
    ['/rooms', t.navRooms], ['/spa', t.navSpa], ['/massage', t.navMassage], ['/sauna', t.navSauna],
    ['/dining', t.navDining], ['/services', t.navServices],
  ] as const;
};

export async function SiteHeader({ lang, path = '' }: { lang: Lang; path?: string }) {
  const t = dict(lang);
  const currency = (await cookies()).get('currency')?.value === 'usd' ? 'usd' : 'tjs';
  return (
    <>
      <div className="wrap bar">
        <Link className="brand" href={`/${lang}`}>Taj Palace Hotel &amp; Spa</Link>
        <div className="switches">
          {usdRate() && <CurrencySwitch initial={currency} label={t.currency} />}
          <nav className="langs">
            {LANGS.map((other) => (
              <Link key={other} href={`/${other}${path}`} hrefLang={other} lang={other}
                aria-current={other === lang ? 'page' : undefined}>
                {dict(other).langName}
              </Link>
            ))}
          </nav>
        </div>
      </div>
      <nav className="wrap sections" aria-label={t.menuLabel}>
        {sections(lang).map(([section, label]) => (
          <Link key={section} href={`/${lang}${section}`} aria-current={path.startsWith(section) ? 'page' : undefined}>
            {label}
          </Link>
        ))}
        <a href="#contacts">{t.navContacts}</a>
      </nav>
    </>
  );
}

'use client';

import Link from 'next/link';
import { useParams, usePathname } from 'next/navigation';
import { dict } from '@/lib/dict';
import { DEFAULT_LANG, isLang } from '@/lib/i18n';

// One language at a time: the one in the address.
export default function NotFound() {
  const { lang: segment } = useParams();
  const lang = isLang(segment) ? segment : DEFAULT_LANG;
  const t = dict(lang);
  return (
    <main className="wrap stack" lang={lang}>
      <h1>{usePathname().includes('/booking/') ? t.notFound : t.pageNotFound}</h1>
      <p><Link href={`/${lang}`}>{t.home}</Link></p>
    </main>
  );
}

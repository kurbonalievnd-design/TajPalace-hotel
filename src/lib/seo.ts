import type { Metadata } from 'next';
import { siteUrl } from './config';
import { HOTEL } from './hotel';
import { DEFAULT_LANG, LANGS, type Lang } from './i18n';

/** Title, description, canonical address and the same page in the other languages. */
export function pageMetadata(lang: Lang, path: string, { title, description }: { title: string; description: string }): Metadata {
  return {
    title,
    description,
    alternates: {
      canonical: siteUrl(`/${lang}${path}`),
      languages: {
        ...Object.fromEntries(LANGS.map((l) => [l, siteUrl(`/${l}${path}`)])),
        'x-default': siteUrl(`/${DEFAULT_LANG}${path}`),
      },
    },
    openGraph: { title, description, url: siteUrl(`/${lang}${path}`), siteName: HOTEL.name, type: 'website' },
  };
}

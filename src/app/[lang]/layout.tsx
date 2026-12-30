import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { siteUrl } from '@/lib/config';
import { DEFAULT_LANG, isLang } from '@/lib/i18n';
import { shownCurrency, usdRate } from '@/lib/pricing';
import { sans, serif } from '../fonts';
import '../globals.css';

export const metadata: Metadata = { metadataBase: new URL(siteUrl()) };

export default async function Layout({ children, params }: LayoutProps<'/[lang]'>) {
  const { lang } = await params;
  const currency = shownCurrency((await cookies()).get('currency')?.value, usdRate());
  return (
    <html lang={isLang(lang) ? lang : DEFAULT_LANG} data-currency={currency} className={`${sans.variable} ${serif.variable}`}>
      <body>{children}</body>
    </html>
  );
}

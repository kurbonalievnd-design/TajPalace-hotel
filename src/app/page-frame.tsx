import type { ReactNode } from 'react';
import type { Lang } from '@/lib/i18n';
import { SiteFooter } from './site-footer';
import { SiteHeader } from './site-header';

/** An inner page: header with the page title, the content, contacts. */
export function PageFrame({ lang, path, title, intro, children }: {
  lang: Lang; path: string; title: string; intro?: string; children: ReactNode;
}) {
  return (
    <>
      <header className="top">
        <SiteHeader lang={lang} path={path} />
        <div className="wrap page-head">
          <h1>{title}</h1>
          {intro && <p>{intro}</p>}
        </div>
      </header>
      <main className="wrap flow">{children}</main>
      <SiteFooter lang={lang} />
    </>
  );
}

/** Absolute URL on this site. The origin comes from NEXT_PUBLIC_SITE_URL. */
export function siteUrl(path = ''): string {
  const origin = (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/+$/, '');
  return origin + path;
}

/** True only for the public production domain: search engines must not index anything else. */
export function isProductionSite(): boolean {
  return new URL(siteUrl()).hostname === 'tajpalacehotel.tj';
}

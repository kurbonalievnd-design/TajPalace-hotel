import type { MetadataRoute } from 'next';
import { isProductionSite, siteUrl } from '@/lib/config';

export default function robots(): MetadataRoute.Robots {
  if (!isProductionSite()) return { rules: { userAgent: '*', disallow: '/' } };
  return {
    rules: { userAgent: '*', allow: '/', disallow: '/*/booking/' },
    sitemap: siteUrl('/sitemap.xml'),
  };
}

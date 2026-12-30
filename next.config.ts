import type { NextConfig } from 'next';

const DOMAIN = 'tajpalacehotel.tj';

const nextConfig: NextConfig = {
  serverExternalPackages: ['@electric-sql/pglite'],
  poweredByHeader: false,

  async redirects() {
    return [
      // www -> canonical apex domain
      {
        source: '/:path*',
        has: [{ type: 'host', value: `www.${DOMAIN}` }],
        destination: `https://${DOMAIN}/:path*`,
        permanent: true,
      },
      { source: '/', destination: '/ru', permanent: false },
    ];
  },

  async headers() {
    const common = [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    ];
    if (process.env.NODE_ENV === 'production') {
      common.push({ key: 'Strict-Transport-Security', value: 'max-age=31536000' });
    }
    return [
      { source: '/:path*', headers: common },
      // The booking link contains a secret token: never pass it on to other sites.
      { source: '/:lang/booking/:token', headers: [{ key: 'Referrer-Policy', value: 'no-referrer' }] },
    ];
  },
};

export default nextConfig;

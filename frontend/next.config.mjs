import createNextIntlPlugin from 'next-intl/plugin';

// Points the plugin at the request config that loads message catalogs. Without it,
// `getRequestConfig` is never wired up and every translated page renders raw message keys.
const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  images: {
    localPatterns: [
      {
        pathname: '/images/**',
        search: '?v=2',
      },
      {
        pathname: '/welluna-logo-primary.png',
      },
    ],
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=31536000; includeSubDomains',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Permissions-Policy',
            value: [
              'accelerometer=()',
              'autoplay=()',
              'bluetooth=()',
              'camera=()',
              'display-capture=()',
              'encrypted-media=()',
              'fullscreen=(self)',
              'geolocation=()',
              'gyroscope=()',
              'hid=()',
              'local-fonts=()',
              'magnetometer=()',
              'microphone=()',
              'midi=()',
              'payment=()',
              'serial=()',
              'usb=()',
            ].join(', '),
          },
        ],
      },
    ];
  },
};

export default withNextIntl(nextConfig);

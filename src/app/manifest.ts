import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Driver Delivery App — PT Armstrong Industri Indonesia',
    short_name: 'Armstrong Driver',
    description:
      'Aplikasi mobile operasional driver untuk tracking pengiriman, scan QR shipping, laporan kendala, dan bukti POD PT Armstrong Industri Indonesia.',
    start_url: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#f4f6fa',
    theme_color: '#eff6ff',
    lang: 'id',
    icons: [
      {
        src: '/icons/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}

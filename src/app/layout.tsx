import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import { SwRegister } from '@/components/pwa/sw-register';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  viewportFit: 'cover',
  themeColor: '#eff6ff',
};

export const metadata: Metadata = {
  title: 'Driver Delivery App — PT Armstrong Industri Indonesia',
  description:
    'Aplikasi mobile operasional driver untuk pengiriman, update status real-time, dan bukti serah terima (POD).',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Armstrong Driver',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={inter.variable}>
      <body className="min-h-dvh bg-slate-200 font-sans text-slate-900 antialiased">
        <SwRegister />
        <div className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col bg-[#f4f6fa] shadow-sm sm:border-x sm:border-slate-300/80">
          {children}
        </div>
      </body>
    </html>
  );
}

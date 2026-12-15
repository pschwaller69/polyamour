import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { headScript } from '@/lib/theme-script';
import { Providers } from './providers';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'Polyamour · Aimer à plusieurs : rencontres polyamoureuses, trouples et communauté', template: '%s · Polyamour' },
  description:
    'L’espace francophone des relations multiples honnêtes, consenties et durables. Profils validés par des humains, communauté bienveillante.',
  applicationName: 'Polyamour',
  appleWebApp: { capable: true, title: 'Polyamour', statusBarStyle: 'default' },
  formatDetection: { telephone: false },
  icons: { icon: '/icons/icon.svg', apple: '/icons/apple-touch-icon.png' },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: '#77326f',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: headScript }} />
      </head>
      <body className="antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}

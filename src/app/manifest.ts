import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Polyamour',
    short_name: 'Polyamour',
    description: 'Rencontres et communauté pour les personnes polyamoureuses',
    lang: 'fr',
    start_url: '/decouvrir',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#faf8fb',
    theme_color: '#77326f',
    categories: ['social', 'lifestyle'],
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}

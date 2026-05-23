import type { Metadata, Viewport } from 'next';

export const metadata: Metadata = {
  title: 'Plant Care 植物养护',
  description: 'Smart plant care tracker with AI recommendations',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: '植物养护',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  themeColor: '#534ab7',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="apple-touch-icon" href="/icon-192.png" />
      </head>
      <body style={{ margin: 0, fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif", background: '#fafaf8', color: '#1a1a1a' }}>
        {children}
      </body>
    </html>
  );
}

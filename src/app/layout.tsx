import type { Metadata, Viewport } from 'next';
import { Figtree } from 'next/font/google';
import { connection } from 'next/server';
import './globals.css';

// Downloaded at build time and served from this site, never from Google.
const figtree = Figtree({ subsets: ['latin'], variable: '--font-figtree' });

export const metadata: Metadata = {
  title: 'Gift Registry',
  description: 'A private place for family gift lists.',
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  colorScheme: 'light dark',
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#131316' },
  ],
};

interface RootLayoutProps {
  children: React.ReactNode;
}

export default async function RootLayout({ children }: RootLayoutProps) {
  // Each response needs its own security nonce, so no page may be prerendered.
  await connection();

  return (
    <html lang="en" className={figtree.variable}>
      <body className="bg-background text-foreground font-sans antialiased">{children}</body>
    </html>
  );
}

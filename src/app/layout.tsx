import type { Metadata, Viewport } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Квест-трекер',
  manifest: '/manifest.json',
  appleWebApp: { capable: true, title: 'Квесты', statusBarStyle: 'black-translucent' },
  icons: { apple: '/apple-touch-icon.png' },
}

export const viewport: Viewport = {
  themeColor: '#09090b',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <body className="min-h-screen bg-zinc-950 text-zinc-100 antialiased">
        <main className="mx-auto max-w-md px-4 pb-16 pt-[max(5rem,calc(env(safe-area-inset-top)+1.5rem))]">
          {children}
        </main>
      </body>
    </html>
  )
}

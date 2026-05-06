import type { Metadata } from 'next'
import { Geist } from 'next/font/google'
import './globals.css'
import '@/lib/env'

const geist = Geist({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'HCC Shop',
  description: 'Pre-order HCC cycling apparel — manufactured by Gobik.',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className="dark">
      <body className={`${geist.className} bg-hcc-bg text-hcc-text antialiased`}>
        <header className="sticky top-0 z-50 border-b border-hcc-border bg-hcc-bg/90 backdrop-blur-sm">
          <div className="max-w-6xl mx-auto px-4 md:px-8 h-14 flex items-center justify-between">
            <a
              href="/"
              className="font-bold tracking-widest uppercase text-hcc-text hover:text-hcc-accent transition-colors text-sm"
            >
              ////HCC
            </a>
            <nav className="flex items-center gap-6">
              <a href="/" className="hcc-label hover:text-hcc-text transition-colors">
                Shop
              </a>
            </nav>
          </div>
        </header>
        {children}
      </body>
    </html>
  )
}

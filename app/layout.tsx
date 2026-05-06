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
      <body className={`${geist.className} bg-[#0a0a0a] text-[#f5f5f5] antialiased`}>
        <header className="border-b border-[#2a2a2a]">
          <div className="max-w-6xl mx-auto px-4 md:px-8 h-14 flex items-center justify-between">
            <a
              href="/"
              className="font-bold tracking-widest uppercase text-[#f5f5f5] hover:text-[#e8a0a0] transition-colors"
            >
              ////HCC
            </a>
            <nav className="flex items-center gap-6">
              <a
                href="/"
                className="text-xs uppercase tracking-widest text-[#888888] hover:text-[#f5f5f5] transition-colors"
              >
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

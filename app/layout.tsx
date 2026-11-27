import type { Metadata } from 'next'
import { Geist } from 'next/font/google'
import './globals.css'
import '@/lib/env'
import { getLocale } from 'next-intl/server'

const geist = Geist({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'HCC Shop',
  description: 'Pre-order HCC cycling apparel — manufactured by Gobik.',
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const locale = await getLocale()

  return (
    <html lang={locale} className="dark">
      <body className={`${geist.className} bg-hcc-bg text-hcc-text antialiased`}>
        {children}
      </body>
    </html>
  )
}

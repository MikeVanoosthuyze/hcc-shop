import { NextIntlClientProvider } from 'next-intl'
import { getMessages, getTranslations } from 'next-intl/server'
import { routing } from '@/i18n/routing'
import { notFound } from 'next/navigation'
import { LocaleSwitcher } from '@/components/shop/LocaleSwitcher'
import { Footer } from '@/components/shop/Footer'
import { SmoothScroll } from '@/components/shop/SmoothScroll'
import { MobileNav } from '@/components/shop/MobileNav'
import { Link } from '@/i18n/navigation'

type Props = {
  children: React.ReactNode
  params: Promise<{ locale: string }>
}

export default async function LocaleLayout({ children, params }: Props) {
  const { locale } = await params

  if (!(routing.locales as readonly string[]).includes(locale)) {
    notFound()
  }

  const messages = await getMessages()
  const t = await getTranslations({ locale, namespace: 'Header' })

  return (
    <NextIntlClientProvider messages={messages}>
      <SmoothScroll />
      <header className="sticky top-0 z-50 border-b border-hcc-border bg-hcc-bg/90 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto px-4 md:px-8 h-14 flex items-center justify-between">
          <Link
            href="/"
            className="font-bold tracking-widest uppercase text-hcc-text hover:text-hcc-accent transition-colors text-sm"
          >
            ////HCC
          </Link>
          <nav className="hidden md:flex items-center gap-6">
            <Link href="/shop" className="hcc-label hover:text-hcc-text transition-colors">
              {t('shop')}
            </Link>
            <Link href="/calendar" className="hcc-label hover:text-hcc-text transition-colors">
              {t('calendar')}
            </Link>
            <LocaleSwitcher />
          </nav>
          <MobileNav />
        </div>
      </header>
      {children}
      <Footer />
    </NextIntlClientProvider>
  )
}

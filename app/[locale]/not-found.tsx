import { getTranslations } from 'next-intl/server'
import { Link } from '@/i18n/navigation'

export default async function NotFound() {
  const t = await getTranslations('NotFound')

  return (
    <main className="min-h-screen bg-hcc-bg flex items-center justify-center px-4">
      <div className="text-center">
        <p className="text-hcc-accent text-xs uppercase tracking-widest mb-4">{t('code')}</p>
        <h1 className="text-2xl font-bold uppercase tracking-wide text-hcc-text mb-3">
          {t('title')}
        </h1>
        <p className="text-sm text-hcc-muted mb-8">
          {t('description')}
        </p>
        <Link
          href="/shop"
          className="text-xs uppercase tracking-widest text-hcc-accent hover:text-hcc-accent-hover transition-colors"
        >
          {t('back')}
        </Link>
      </div>
    </main>
  )
}

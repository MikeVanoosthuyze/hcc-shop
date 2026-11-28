import { Suspense } from 'react'
import { getTranslations } from 'next-intl/server'
import { getProducts } from '@/lib/db/queries'
import { ProductCard } from '@/components/shop/ProductCard'
import { ErrorNotice } from '@/components/shop/ErrorNotice'
import { isBatchActive } from '@/lib/utils'

export const revalidate = 60

export default async function ShopPage() {
  const t = await getTranslations('Home')
  const productsWithVariants = await getProducts()
  // Flatten to variant-level cards, active batches first
  const allVariantCards = productsWithVariants.flatMap(product =>
    product.variants.map(variant => ({ product, variant, active: variant.batches.some(isBatchActive) }))
  )
  const productsToShow = [
    ...allVariantCards.filter(c => c.active),
    ...allVariantCards.filter(c => !c.active),
  ]

  return (
    <main className="min-h-screen bg-hcc-bg">
      {/* Gradient at viewport bottom — masks peeking second row, hints at more content */}
      <div className="fixed bottom-0 inset-x-0 h-28 bg-linear-to-t from-hcc-bg to-transparent pointer-events-none z-10" />
      <div className="max-w-6xl mx-auto px-4 md:px-8 py-12">

        <Suspense fallback={null}>
          <ErrorNotice />
        </Suspense>

        <div className="mb-12 border-b border-hcc-border pb-8">
          <p className="hcc-label mb-3">{t('collection')}</p>
          <h1 className="text-4xl md:text-5xl font-bold uppercase tracking-widest text-hcc-text">
            {t('title')}
          </h1>
          <p className="mt-4 text-sm text-hcc-muted max-w-md leading-relaxed">
            {t('description')}
          </p>
        </div>

        {productsToShow.length === 0 ? (
          <div className="text-center py-24">
            <p className="text-hcc-muted uppercase tracking-widest text-sm">
              {t('empty')}
            </p>
            <p className="text-hcc-border text-sm mt-2">
              {t('emptySubtext')}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {productsToShow.map(({ product, variant }) => (
              <ProductCard
                key={variant.id}
                product={product}
                variant={variant}
              />
            ))}
          </div>
        )}
      </div>
    </main>
  )
}

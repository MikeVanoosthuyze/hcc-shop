import { Suspense } from 'react'
import { getTranslations } from 'next-intl/server'
import { getProducts } from '@/lib/db/queries'
import { ProductCard } from '@/components/shop/ProductCard'
import { ErrorNotice } from '@/components/shop/ErrorNotice'
import { COLLECTIONS, isCollectionId, type CollectionId } from '@/lib/collections'

export const revalidate = 60

export default async function ShopPage() {
  const [t, tCollections] = await Promise.all([
    getTranslations('Home'),
    getTranslations('Shop.collections'),
  ])
  const products = await getProducts()

  // One block per collection (newest first); within a block the catalog order
  // (products.sortOrder) with one card per variant. Unknown ids fall back to
  // the last collection so a product is never silently hidden.
  const fallback: CollectionId = COLLECTIONS[COLLECTIONS.length - 1]
  const sections = COLLECTIONS.map(id => ({
    id,
    cards: products
      .filter(product => (isCollectionId(product.collection) ? product.collection : fallback) === id)
      .flatMap(product => product.variants.map(variant => ({ product, variant }))),
  })).filter(section => section.cards.length > 0)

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

        {sections.length === 0 ? (
          <div className="text-center py-24">
            <p className="text-hcc-muted uppercase tracking-widest text-sm">
              {t('empty')}
            </p>
            <p className="text-hcc-border text-sm mt-2">
              {t('emptySubtext')}
            </p>
          </div>
        ) : (
          <div className="space-y-20">
            {sections.map(section => (
              <section key={section.id} id={section.id} aria-labelledby={`collection-${section.id}`}>
                <div className="mb-8">
                  <p className="hcc-label mb-2 text-hcc-accent">{tCollections(`${section.id}.label`)}</p>
                  <h2
                    id={`collection-${section.id}`}
                    className="text-2xl md:text-3xl font-bold uppercase tracking-widest text-hcc-text"
                  >
                    {tCollections(`${section.id}.title`)}
                  </h2>
                  <p className="mt-3 text-sm text-hcc-muted max-w-xl leading-relaxed">
                    {tCollections(`${section.id}.description`)}
                  </p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {section.cards.map(({ product, variant }) => (
                    <ProductCard key={variant.id} product={product} variant={variant} />
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </main>
  )
}

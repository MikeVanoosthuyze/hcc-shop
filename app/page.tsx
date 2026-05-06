import { getProducts } from '@/lib/db/queries'
import { ProductCard } from '@/components/shop/ProductCard'

export const revalidate = 60

export default async function HomePage() {
  const productsWithVariants = await getProducts()

  const productsToShow = productsWithVariants.filter(
    p => p.variants.length > 0
  )

  return (
    <main className="min-h-screen bg-hcc-bg">
      <div className="max-w-6xl mx-auto px-4 md:px-8 py-12">

        <div className="mb-12 border-b border-hcc-border pb-8">
          <p className="hcc-label mb-3">Hombres Cycling Community — 2025 Collection</p>
          <h1 className="text-4xl md:text-5xl font-bold uppercase tracking-widest text-hcc-text">
            Pre-orders
          </h1>
          <p className="mt-4 text-sm text-hcc-muted max-w-md leading-relaxed">
            Select a size, authorize your card, and your order is placed.
            Payment is only collected when the batch reaches its minimum.
          </p>
        </div>

        {productsToShow.length === 0 ? (
          <div className="text-center py-24">
            <p className="text-hcc-muted uppercase tracking-widest text-sm">
              No pre-orders open right now.
            </p>
            <p className="text-hcc-border text-sm mt-2">
              Check back soon or follow us for updates.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {productsToShow.flatMap(product =>
              product.variants.map(variant => (
                <ProductCard
                  key={variant.id}
                  product={product}
                  variant={variant}
                />
              ))
            )}
          </div>
        )}
      </div>
    </main>
  )
}

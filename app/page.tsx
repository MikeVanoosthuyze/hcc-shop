import { getProducts } from '@/lib/db/queries'
import { ProductCard } from '@/components/shop/ProductCard'

export const revalidate = 60

export default async function HomePage() {
  const productsWithVariants = await getProducts()

  const productsToShow = productsWithVariants.filter(
    p => p.variants.length > 0
  )

  return (
    <main className="min-h-screen bg-[#0a0a0a]">
      <div className="max-w-6xl mx-auto px-4 md:px-8 py-12">

        <div className="mb-10">
          <h2 className="text-xs uppercase tracking-widest text-[#888888] mb-2">
            Hombres Cycling Community
          </h2>
          <h1 className="text-3xl md:text-4xl font-bold uppercase tracking-widest text-[#f5f5f5]">
            Current pre-orders
          </h1>
        </div>

        {productsToShow.length === 0 ? (
          <div className="text-center py-24">
            <p className="text-[#888888] uppercase tracking-widest text-sm">
              No pre-orders open right now.
            </p>
            <p className="text-[#555] text-sm mt-2">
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

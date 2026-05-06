import Link from 'next/link'
import Image from 'next/image'
import { formatPrice, isBatchActive } from '@/lib/utils'
import type { Product, ProductVariant, Batch } from '@/lib/db/schema'

type BatchWithCount = Batch & { orderCount: number }
type VariantWithBatches = ProductVariant & { batches: BatchWithCount[] }

type ProductCardProps = {
  product: Product
  variant: VariantWithBatches
}

export function ProductCard({ product, variant }: ProductCardProps) {
  const openBatches = variant.batches.filter(isBatchActive)
  const lowestPrice = openBatches.length > 0
    ? Math.min(...openBatches.map(b => b.price))
    : null

  return (
    <Link href={`/products/${product.slug}`} className="group block">
      <div className="rounded-xl border border-[#2a2a2a] bg-[#141414] overflow-hidden transition-colors group-hover:border-[#3a3a3a] group-hover:bg-[#1a1a1a]">

        <div className="aspect-[3/4] relative bg-gradient-to-br from-[#1e1e1e] to-[#0a0a0a]">
          {variant.imageUrls && variant.imageUrls.length > 0 ? (
            <Image
              src={variant.imageUrls[0]}
              alt={`${product.name} — ${variant.name}`}
              fill
              className="object-cover"
              sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="text-[#2a2a2a] text-4xl font-bold">HCC</span>
            </div>
          )}

          {openBatches.length > 0 && (
            <div className="absolute top-3 right-3">
              <span className="bg-[#e8a0a0] text-[#0a0a0a] text-xs font-bold uppercase tracking-wide px-2 py-1 rounded-full">
                {openBatches.length} size{openBatches.length > 1 ? 's' : ''} open
              </span>
            </div>
          )}
        </div>

        <div className="p-4">
          <p className="text-xs uppercase tracking-widest text-[#888888] mb-0.5">
            {variant.name}
          </p>
          <p className="font-bold uppercase tracking-wide text-[#f5f5f5]">
            {product.name}
          </p>
          {lowestPrice !== null && (
            <p className="text-sm text-[#888888] mt-1">
              From {formatPrice(lowestPrice)}
            </p>
          )}
          {openBatches.length === 0 && (
            <p className="text-xs text-[#555] mt-1 uppercase tracking-wide">
              No open batches
            </p>
          )}
        </div>
      </div>
    </Link>
  )
}

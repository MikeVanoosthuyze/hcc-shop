import { getTranslations } from 'next-intl/server'
import Image from 'next/image'
import { formatPrice, isBatchActive, cn } from '@/lib/utils'
import { Link } from '@/i18n/navigation'
import type { Product, ProductVariant, Batch } from '@/lib/db/schema'

type BatchWithCount = Batch & { orderCount: number }
type VariantWithBatches = ProductVariant & { batches: BatchWithCount[] }

type ProductCardProps = {
  product: Product
  variant: VariantWithBatches
}

export async function ProductCard({ product, variant }: ProductCardProps) {
  const t = await getTranslations('ProductCard')
  const openBatches = variant.batches.filter(isBatchActive)
  const lowestPrice = openBatches.length > 0
    ? Math.min(...openBatches.map(b => b.price))
    : null

  return (
    <Link href={`/products/${product.slug}?variant=${variant.id}`} className="group block">
      <article className={cn(
        'rounded-xl border overflow-hidden transition-all duration-200',
        'border-hcc-border bg-hcc-surface',
        'group-hover:border-[#3a3a3a] group-hover:bg-hcc-elevated'
      )}>

        <div className="aspect-square relative overflow-hidden bg-linear-to-br from-hcc-elevated to-hcc-bg">
          {variant.imageUrls?.[0] ? (
            <Image
              src={variant.imageUrls[0]}
              alt={`${product.name} — ${variant.name}`}
              fill
              className="object-cover transition-transform duration-500 group-hover:scale-[1.02]"
              sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="text-hcc-border text-4xl font-bold tracking-widest">HCC</span>
            </div>
          )}

          <div className="absolute inset-x-0 bottom-0 h-16 bg-linear-to-t from-black/50 to-transparent" />

          {openBatches.length > 0 && (
            <div className="absolute top-3 right-3">
              <span className="bg-hcc-accent text-hcc-bg text-xs font-bold uppercase tracking-wide px-2.5 py-1 rounded-full">
                {t('sizesOpen', { count: openBatches.length })}
              </span>
            </div>
          )}
        </div>

        <div className="p-4">
          <p className="hcc-label mb-0.5">{variant.name}</p>
          <p className="font-bold uppercase tracking-wide text-hcc-text leading-tight">
            {product.name}
          </p>
          {lowestPrice !== null ? (
            <p className="text-sm text-hcc-muted mt-1.5">
              {t('from')}{' '}
              <span className="font-mono text-hcc-text">{formatPrice(lowestPrice)}</span>
            </p>
          ) : (
            <p className="text-xs text-hcc-border mt-1.5 uppercase tracking-wide">
              {t('noBatches')}
            </p>
          )}
        </div>
      </article>
    </Link>
  )
}

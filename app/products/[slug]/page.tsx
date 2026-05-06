import { notFound } from 'next/navigation'
import { getProductBySlug } from '@/lib/db/queries'
import { SizePicker } from '@/components/shop/SizePicker'
import Image from 'next/image'

export const revalidate = 30

type Props = {
  params: Promise<{ slug: string }>
}

export default async function ProductDetailPage({ params }: Props) {
  const { slug } = await params
  const product = await getProductBySlug(slug)

  if (!product) notFound()

  const variant = product.variants[0]
  if (!variant) notFound()

  const heroImage = variant.imageUrls?.[0] ?? null

  return (
    <main className="min-h-screen bg-hcc-bg">
      <div className="max-w-5xl mx-auto px-4 md:px-8 py-12">

        <a
          href="/"
          className="inline-flex items-center gap-1.5 hcc-label hover:text-hcc-text transition-colors mb-8"
        >
          ← All pre-orders
        </a>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-10 mt-4">

          <div className="aspect-3/4 relative rounded-xl overflow-hidden bg-linear-to-br from-hcc-elevated to-hcc-bg">
            {heroImage ? (
              <Image
                src={heroImage}
                alt={`${product.name} — ${variant.name}`}
                fill
                className="object-cover"
                priority
                sizes="(max-width: 768px) 100vw, 50vw"
              />
            ) : (
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-hcc-border text-5xl font-bold">HCC</span>
              </div>
            )}
          </div>

          <div className="flex flex-col">
            {product.variants.length > 1 && (
              <div className="flex gap-2 mb-6 flex-wrap">
                {product.variants.map((v) => (
                  <a
                    key={v.id}
                    href={`/products/${slug}?variant=${v.id}`}
                    className={`text-xs uppercase tracking-wide px-3 py-1.5 rounded-full border transition-colors ${
                      v.id === variant.id
                        ? 'border-hcc-accent text-hcc-accent'
                        : 'border-hcc-border text-hcc-muted hover:border-[#3a3a3a]'
                    }`}
                  >
                    {v.name}
                  </a>
                ))}
              </div>
            )}

            <div className="mb-6">
              <p className="text-xs text-hcc-accent uppercase tracking-widest font-bold mb-1">
                * Pre-order *
              </p>
              <h1 className="text-3xl md:text-4xl font-bold uppercase tracking-widest text-hcc-text">
                {product.name}
              </h1>
              {product.description && (
                <p className="mt-3 text-sm text-hcc-muted leading-relaxed">
                  {product.description}
                </p>
              )}
            </div>

            <div className="rounded-xl border border-hcc-accent/20 bg-hcc-accent/5 p-4 mb-6">
              <p className="hcc-label mb-1.5 text-hcc-accent">How it works</p>
              <p className="text-sm text-hcc-muted leading-relaxed">
                Select your size below. Your card is authorized (held) but not charged.
                Once this batch reaches its minimum of 5 orders, payment is collected
                and your order goes to Gobik for production.
              </p>
            </div>

            <div>
              <p className="hcc-label mb-3">Select size</p>
              <SizePicker batches={variant.batches} />
            </div>
          </div>
        </div>
      </div>
    </main>
  )
}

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
    <main className="min-h-screen bg-[#0a0a0a]">
      <div className="max-w-5xl mx-auto px-4 md:px-8 py-12">

        <a
          href="/"
          className="text-xs uppercase tracking-widest text-[#888888] hover:text-[#e8a0a0] transition-colors mb-8 inline-block"
        >
          ← Back to shop
        </a>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-10 mt-4">

          <div className="aspect-[3/4] relative rounded-xl overflow-hidden bg-gradient-to-br from-[#1e1e1e] to-[#0a0a0a]">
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
                <span className="text-[#2a2a2a] text-5xl font-bold">HCC</span>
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
                        ? 'border-[#e8a0a0] text-[#e8a0a0]'
                        : 'border-[#2a2a2a] text-[#888888] hover:border-[#3a3a3a]'
                    }`}
                  >
                    {v.name}
                  </a>
                ))}
              </div>
            )}

            <div className="mb-6">
              <p className="text-xs uppercase tracking-widest text-[#888888] mb-1">
                {variant.name}
              </p>
              <h1 className="text-3xl font-bold uppercase tracking-wide text-[#f5f5f5]">
                {product.name}
              </h1>
              {product.description && (
                <p className="mt-3 text-sm text-[#888888] leading-relaxed">
                  {product.description}
                </p>
              )}
            </div>

            <div className="rounded-xl border border-[#2a2a2a] bg-[#141414] p-4 mb-6">
              <p className="text-xs uppercase tracking-widest text-[#888888] mb-1">
                How pre-orders work
              </p>
              <p className="text-sm text-[#888888] leading-relaxed">
                Select a size and place your pre-order. Your card is authorized but
                not charged. Payment is only collected when this batch reaches its
                minimum of 5 orders.
              </p>
            </div>

            <div>
              <p className="text-xs uppercase tracking-widest text-[#888888] mb-3">
                Select size
              </p>
              <SizePicker batches={variant.batches} />
            </div>
          </div>
        </div>
      </div>
    </main>
  )
}

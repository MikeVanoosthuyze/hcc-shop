'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useFormatter, useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { createBatch } from '@/lib/actions/batches'
import { ALLOWED_SIZES } from '@/lib/db/schema'
import { expectedStandardRefund, shopPrice } from '@/lib/pricing'

type ProductOption = {
  id: string
  name: string
  // What HCC must receive per item (euro-cents), set via scripts/seed.ts
  defaultSellingPrice: number | null
  variants: { id: string; name: string }[]
}

export default function CreateBatchPage() {
  const router = useRouter()
  const t = useTranslations('Admin.newBatch')
  const format = useFormatter()
  const [products, setProducts] = useState<ProductOption[]>([])
  const [selectedProductId, setSelectedProductId] = useState('')
  const [selectedVariantId, setSelectedVariantId] = useState('')
  const [size, setSize] = useState('')
  const [sellingPriceEur, setSellingPriceEur] = useState('')
  const [minQuantity, setMinQuantity] = useState('5')
  const [deadline, setDeadline] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [fetched, setFetched] = useState(false)

  function ensureProductsFetched() {
    if (!fetched) {
      setFetched(true)
      fetch('/api/admin/products').then(r => r.json()).then(setProducts)
    }
  }

  const selectedProduct = products.find(p => p.id === selectedProductId)
  const variants = selectedProduct?.variants ?? []

  // NaN while the field is empty or invalid
  const sellingPriceCents = Math.round(parseFloat(sellingPriceEur) * 100)
  const validSellingPrice = Number.isFinite(sellingPriceCents) && sellingPriceCents > 0
  const euro = (cents: number) => format.number(cents / 100, { style: 'currency', currency: 'EUR' })

  function selectProduct(productId: string) {
    setSelectedProductId(productId)
    setSelectedVariantId('')
    // Pre-fill the product's selling price; the admin can still change it
    const defaultSellingPrice = products.find(p => p.id === productId)?.defaultSellingPrice
    if (defaultSellingPrice) setSellingPriceEur((defaultSellingPrice / 100).toFixed(2))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)

    try {
      if (!validSellingPrice) throw new Error(t('invalidPrice'))

      const minimum = Number(minQuantity)
      if (!Number.isInteger(minimum) || minimum < 1 || minimum > 100) {
        throw new Error(t('invalidMinQuantity'))
      }

      await createBatch({
        variantId: selectedVariantId,
        size,
        sellingPrice: sellingPriceCents,
        minQuantity: minimum,
        deadline: new Date(deadline),
      })

      router.push('/admin/batches')
      router.refresh()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t('createFailed'))
      setLoading(false)
    }
  }

  return (
    <div className="p-6 max-w-lg">
      <h1 className="text-xl font-bold uppercase tracking-wide text-[#f5f5f5] mb-6">
        {t('title')}
      </h1>

      <form onSubmit={handleSubmit} className="space-y-5" onFocus={ensureProductsFetched}>
        <div className="space-y-1.5">
          <Label className="text-xs uppercase tracking-widest text-hcc-muted">{t('product')}</Label>
          <select
            required
            value={selectedProductId}
            onChange={e => selectProduct(e.target.value)}
            className="w-full rounded-lg border border-[#2a2a2a] bg-[#141414] text-[#f5f5f5] px-3 py-2 text-sm"
          >
            <option value="">{t('selectProduct')}</option>
            {products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs uppercase tracking-widest text-hcc-muted">{t('variant')}</Label>
          <select
            required
            value={selectedVariantId}
            onChange={e => setSelectedVariantId(e.target.value)}
            disabled={!selectedProductId}
            className="w-full rounded-lg border border-[#2a2a2a] bg-[#141414] text-[#f5f5f5] px-3 py-2 text-sm disabled:opacity-50"
          >
            <option value="">{t('selectVariant')}</option>
            {variants.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
          </select>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs uppercase tracking-widest text-hcc-muted">{t('size')}</Label>
          <select
            required
            value={size}
            onChange={e => setSize(e.target.value)}
            className="w-full rounded-lg border border-[#2a2a2a] bg-[#141414] text-[#f5f5f5] px-3 py-2 text-sm"
          >
            <option value="">{t('selectSize')}</option>
            {ALLOWED_SIZES.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs uppercase tracking-widest text-hcc-muted">{t('sellingPrice')}</Label>
          <Input
            type="number" step="0.01" min="0.01" required
            value={sellingPriceEur} onChange={e => setSellingPriceEur(e.target.value)}
            placeholder="51.00"
            className="bg-[#141414] border-[#2a2a2a] text-[#f5f5f5]"
          />
          <p className="text-xs text-[#888888]">{t('sellingPriceHint')}</p>
          {validSellingPrice && (
            <p className="text-xs text-[#f5f5f5]">
              {t('shopPriceHint', {
                shopPrice: euro(shopPrice(sellingPriceCents)),
                refund: euro(expectedStandardRefund(shopPrice(sellingPriceCents), sellingPriceCents)),
              })}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs uppercase tracking-widest text-hcc-muted">{t('minQuantity')}</Label>
          <Input
            type="number" step="1" min="1" max="100" required
            value={minQuantity} onChange={e => setMinQuantity(e.target.value)}
            className="bg-[#141414] border-[#2a2a2a] text-[#f5f5f5]"
          />
          <p className="text-xs text-[#888888]">{t('minQuantityHint')}</p>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs uppercase tracking-widest text-hcc-muted">{t('deadline')}</Label>
          <Input
            type="datetime-local" required
            value={deadline} onChange={e => setDeadline(e.target.value)}
            className="bg-[#141414] border-[#2a2a2a] text-[#f5f5f5]"
          />
          <p className="text-xs text-[#888888]">{t('deadlineHint')}</p>
        </div>

        {error && <p className="text-sm text-[#f87171]">{error}</p>}

        <div className="flex gap-3">
          <Button type="submit" disabled={loading} className="bg-[#e8a0a0] hover:bg-[#d48080] text-[#0a0a0a] font-bold uppercase tracking-wide">
            {loading ? t('submitting') : t('submit')}
          </Button>
          <Button type="button" variant="outline" onClick={() => router.back()} className="border-[#2a2a2a] text-[#888888]">
            {t('cancel')}
          </Button>
        </div>
      </form>
    </div>
  )
}

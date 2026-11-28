'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { ArrowRight } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'

export default function AdminLoginPage() {
  const router = useRouter()
  const t = useTranslations('Admin.login')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)

    const res = await fetch('/api/admin/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    }).catch(() => null)

    if (res?.ok) {
      router.push('/admin')
      router.refresh()
    } else {
      setError(t('error'))
      setLoading(false)
    }
  }

  return (
    <main className="min-h-screen bg-hcc-bg text-hcc-text relative overflow-hidden flex items-center justify-center px-4 py-12">

      {/* Background watermark — same big HCC as landing */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none select-none">
        <span className="text-[18rem] md:text-[28rem] font-black tracking-tighter text-hcc-border opacity-30 leading-none">
          HCC
        </span>
      </div>

      {/* Decorative slashes top-left */}
      <div className="absolute top-6 left-6 hcc-label opacity-50">
        ////
      </div>
      {/* Date stamp top-right */}
      <div className="absolute top-6 right-6 hcc-label opacity-50 font-mono">
        SECURE / 2026
      </div>

      {/* Card */}
      <div className="relative w-full max-w-md">

        {/* Editorial label */}
        <p className="text-center hcc-label text-hcc-accent mb-3">
          {t('label')}
        </p>

        {/* Title */}
        <h1 className="text-center text-4xl md:text-5xl font-black uppercase tracking-widest text-hcc-text mb-3">
          {t('title')}
        </h1>

        {/* Subtitle */}
        <p className="text-center text-sm text-hcc-muted max-w-sm mx-auto leading-relaxed mb-10">
          {t('subtitle')}
        </p>

        {/* Form card */}
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-hcc-border bg-hcc-surface/80 backdrop-blur-sm p-7 space-y-5 shadow-2xl shadow-black/40"
        >
          <div className="space-y-1.5">
            <Label className="text-xs uppercase tracking-widest text-hcc-muted">
              {t('password')}
            </Label>
            <Input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
              autoFocus
              className="bg-hcc-bg border-hcc-border text-hcc-text h-11 text-base focus-visible:border-hcc-accent focus-visible:ring-hcc-accent/30"
            />
          </div>

          {error && (
            <p className="text-sm text-hcc-failed flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-hcc-failed animate-pulse" />
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading || !password}
            className={cn(
              'w-full group flex items-center justify-center gap-2 rounded-lg px-5 h-12',
              'bg-hcc-accent hover:bg-hcc-accent-hover text-hcc-bg font-bold uppercase tracking-widest text-sm',
              'transition-all disabled:opacity-50 disabled:cursor-not-allowed'
            )}
          >
            {loading ? t('submitting') : t('submit')}
            {!loading && (
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
            )}
          </button>
        </form>

        {/* Footnote */}
        <p className="text-center text-[11px] uppercase tracking-widest text-hcc-muted mt-8">
          {t('footnote')}
        </p>

        {/* Back to site link */}
        <div className="text-center mt-3">
          <a
            href="/"
            className="text-xs text-hcc-muted hover:text-hcc-accent transition-colors"
          >
            {t('backToShop')}
          </a>
        </div>
      </div>
    </main>
  )
}

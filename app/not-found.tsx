import Link from 'next/link'

export default function NotFound() {
  return (
    <main className="min-h-screen bg-[#0a0a0a] flex items-center justify-center px-4">
      <div className="text-center">
        <p className="text-[#e8a0a0] text-xs uppercase tracking-widest mb-4">404</p>
        <h1 className="text-2xl font-bold uppercase tracking-wide text-[#f5f5f5] mb-3">
          Page not found
        </h1>
        <p className="text-sm text-[#888888] mb-8">
          The page you're looking for doesn't exist.
        </p>
        <Link
          href="/"
          className="text-xs uppercase tracking-widest text-[#e8a0a0] hover:text-[#d48080] transition-colors"
        >
          ← Back to shop
        </Link>
      </div>
    </main>
  )
}

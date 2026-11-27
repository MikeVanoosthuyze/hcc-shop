import Link from 'next/link'

export default function NotFound() {
  return (
    <main className="min-h-screen bg-hcc-bg flex items-center justify-center px-4">
      <div className="text-center">
        <p className="text-hcc-accent text-xs uppercase tracking-widest mb-4">404</p>
        <h1 className="text-2xl font-bold uppercase tracking-wide text-hcc-text mb-3">
          Page not found
        </h1>
        <p className="text-sm text-hcc-muted mb-8">
          The page you&apos;re looking for doesn&apos;t exist.
        </p>
        <Link
          href="/"
          className="text-xs uppercase tracking-widest text-hcc-accent hover:text-hcc-accent-hover transition-colors"
        >
          ← Back to shop
        </Link>
      </div>
    </main>
  )
}

'use client'

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <main className="min-h-screen bg-[#0a0a0a] flex items-center justify-center px-4">
      <div className="text-center">
        <p className="text-[#f87171] text-xs uppercase tracking-widest mb-4">Error</p>
        <h1 className="text-2xl font-bold uppercase tracking-wide text-[#f5f5f5] mb-3">
          Something went wrong
        </h1>
        <p className="text-sm text-[#888888] mb-8">
          An unexpected error occurred. Please try again.
        </p>
        <button
          onClick={reset}
          className="text-xs uppercase tracking-widest text-[#e8a0a0] hover:text-[#d48080] transition-colors"
        >
          Try again
        </button>
      </div>
    </main>
  )
}

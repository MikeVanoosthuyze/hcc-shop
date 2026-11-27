'use client'

import { useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'

// Maps the ?error= values set by /order/confirm to a message key.
const MESSAGE_KEYS = {
  confirm_failed: 'confirmFailed',
  batch_closed: 'batchClosed',
  payment_failed: 'paymentFailed',
} as const

type ErrorCode = keyof typeof MESSAGE_KEYS

function isErrorCode(value: string | null): value is ErrorCode {
  return value !== null && value in MESSAGE_KEYS
}

/**
 * Shows why the customer was sent back after checkout. Reads the query string
 * on the client so statically rendered pages (like /shop) stay static —
 * wrap it in <Suspense> there.
 */
export function ErrorNotice() {
  const t = useTranslations('Notices')
  const error = useSearchParams().get('error')

  if (!isErrorCode(error)) return null

  return (
    <div
      role="alert"
      className="rounded-xl border border-hcc-failed/40 bg-hcc-failed/10 px-4 py-3 mb-8 text-sm text-hcc-text leading-relaxed"
    >
      {t(MESSAGE_KEYS[error])}
    </div>
  )
}

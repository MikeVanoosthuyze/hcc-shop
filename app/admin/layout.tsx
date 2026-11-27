import { NextIntlClientProvider } from 'next-intl'
import { getMessages } from 'next-intl/server'

// Top-level admin layout: just provides translations to all admin routes
// (including login). The sidebar lives in (authed)/layout.tsx so the
// login page renders without it.
export default async function AdminRootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const messages = await getMessages()

  return (
    <NextIntlClientProvider messages={messages}>
      {children}
    </NextIntlClientProvider>
  )
}

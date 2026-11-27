import { getRequestConfig } from 'next-intl/server'
import { cookies } from 'next/headers'
import { routing } from './routing'

export default getRequestConfig(async ({ requestLocale }) => {
  let locale = await requestLocale

  if (!locale || !(routing.locales as readonly string[]).includes(locale)) {
    // For admin routes (no locale in URL), check the admin_locale cookie
    const cookieStore = await cookies()
    const adminLocale = cookieStore.get('admin_locale')?.value
    if (adminLocale && (routing.locales as readonly string[]).includes(adminLocale)) {
      locale = adminLocale
    } else {
      locale = routing.defaultLocale
    }
  }

  return {
    locale,
    messages: (await import(`../messages/${locale}.json`)).default,
  }
})

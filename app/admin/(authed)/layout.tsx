import Link from 'next/link'
import { LayoutDashboard, Package, ShoppingBag, CalendarDays, LogOut } from 'lucide-react'
import { getTranslations } from 'next-intl/server'
import { AdminLocaleSwitcher } from '@/components/admin/AdminLocaleSwitcher'

// Sidebar layout — only wraps the authenticated admin pages.
export default async function AdminAuthedLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const [tNav, tEvents] = await Promise.all([
    getTranslations('Admin.nav'),
    getTranslations('Admin.events'),
  ])

  const navItems = [
    { href: '/admin', label: tNav('dashboard'), icon: LayoutDashboard },
    { href: '/admin/batches', label: tNav('batches'), icon: Package },
    { href: '/admin/orders', label: tNav('orders'), icon: ShoppingBag },
    { href: '/admin/events', label: tEvents('navLabel'), icon: CalendarDays },
  ]

  return (
    <div className="min-h-screen bg-[#111111] flex">

      <aside className="w-52 border-r border-hcc-border flex flex-col shrink-0">
        <div className="h-14 flex items-center px-4 border-b border-hcc-border justify-between">
          <Link
            href="/admin"
            className="font-bold tracking-widest uppercase text-hcc-text text-sm"
          >
            ////HCC
          </Link>
          <AdminLocaleSwitcher />
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-hcc-muted hover:text-hcc-text hover:bg-hcc-elevated transition-colors"
            >
              <Icon className="w-4 h-4" />
              {label}
            </Link>
          ))}
        </nav>

        <div className="p-3 border-t border-hcc-border">
          <a
            href="/api/admin/logout"
            className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-hcc-muted hover:text-hcc-failed hover:bg-hcc-elevated transition-colors"
          >
            <LogOut className="w-4 h-4" />
            {tNav('logout')}
          </a>
        </div>
      </aside>

      <div className="flex-1 overflow-auto">
        {children}
      </div>
    </div>
  )
}

import Link from 'next/link'
import { LayoutDashboard, Package, ShoppingBag, LogOut } from 'lucide-react'

const navItems = [
  { href: '/admin', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/admin/batches', label: 'Batches', icon: Package },
  { href: '/admin/orders', label: 'Orders', icon: ShoppingBag },
]

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="min-h-screen bg-[#111111] flex">

      {/* Sidebar */}
      <aside className="w-52 border-r border-[#2a2a2a] flex flex-col shrink-0">
        <div className="h-14 flex items-center px-4 border-b border-[#2a2a2a]">
          <Link
            href="/admin"
            className="font-bold tracking-widest uppercase text-[#f5f5f5] text-sm"
          >
            ////HCC Admin
          </Link>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-[#888888] hover:text-[#f5f5f5] hover:bg-[#1e1e1e] transition-colors"
            >
              <Icon className="w-4 h-4" />
              {label}
            </Link>
          ))}
        </nav>

        <div className="p-3 border-t border-[#2a2a2a]">
          <a
            href="/api/admin/logout"
            className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-[#888888] hover:text-[#f87171] hover:bg-[#1e1e1e] transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Sign out
          </a>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 overflow-auto">
        {children}
      </div>
    </div>
  )
}

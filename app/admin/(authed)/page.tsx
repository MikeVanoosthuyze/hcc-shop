import { getAdminStats } from '@/lib/db/queries'
import { formatPrice } from '@/lib/utils'
import { getTranslations } from 'next-intl/server'

export const dynamic = 'force-dynamic'

type StatCardProps = { label: string; value: string | number; sub?: string }

function StatCard({ label, value, sub }: StatCardProps) {
  return (
    <div className="rounded-xl border border-[#2a2a2a] bg-[#141414] p-5">
      <p className="text-xs uppercase tracking-widest text-[#888888] mb-2">{label}</p>
      <p className="text-2xl font-bold text-[#f5f5f5]">{value}</p>
      {sub && <p className="text-xs text-[#888888] mt-1">{sub}</p>}
    </div>
  )
}

export default async function AdminDashboardPage() {
  const [stats, t] = await Promise.all([getAdminStats(), getTranslations('Admin.dashboard')])

  const orderStatusKeys = ['authorized', 'captured', 'cancelled', 'failed'] as const
  const statusLabels = {
    authorized: t('statusAuthorized'),
    captured: t('statusCaptured'),
    cancelled: t('statusCancelled'),
    failed: t('statusFailed'),
  }

  return (
    <div className="p-6">
      <h1 className="text-xl font-bold uppercase tracking-wide text-[#f5f5f5] mb-6">
        {t('title')}
      </h1>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        <StatCard label={t('openBatches')} value={stats.openBatches} sub={t('openBatchesSub')} />
        <StatCard label={t('pending')} value={formatPrice(stats.authorizedAmount)} sub={t('pendingSub')} />
        <StatCard label={t('captured')} value={formatPrice(stats.capturedAmount)} sub={t('capturedSub')} />
      </div>

      <div>
        <h2 className="text-sm uppercase tracking-widests text-[#888888] mb-3">
          {t('byStatus')}
        </h2>
        <div className="rounded-xl border border-[#2a2a2a] overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#2a2a2a] bg-[#141414]">
                <th className="text-left px-4 py-3 text-xs uppercase tracking-widests text-[#888888] font-medium">{t('colStatus')}</th>
                <th className="text-left px-4 py-3 text-xs uppercase tracking-widests text-[#888888] font-medium">{t('colCount')}</th>
              </tr>
            </thead>
            <tbody>
              {orderStatusKeys.map(key => (
                <tr key={key} className="border-b border-[#2a2a2a] last:border-0">
                  <td className="px-4 py-3 text-[#f5f5f5]">{statusLabels[key]}</td>
                  <td className="px-4 py-3 text-[#888888]">{stats.ordersByStatus[key] ?? 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

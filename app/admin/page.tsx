import { getAdminStats } from '@/lib/db/queries'
import { formatPrice } from '@/lib/utils'

export const dynamic = 'force-dynamic'

type StatCardProps = {
  label: string
  value: string | number
  sub?: string
}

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
  const stats = await getAdminStats()

  const orderStatusLabels: Record<string, string> = {
    authorized: 'Pending (authorized)',
    captured: 'Captured',
    cancelled: 'Cancelled',
    failed: 'Failed',
  }

  return (
    <div className="p-6">
      <h1 className="text-xl font-bold uppercase tracking-wide text-[#f5f5f5] mb-6">
        Dashboard
      </h1>

      {/* Stats grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        <StatCard
          label="Open batches"
          value={stats.openBatches}
          sub="Currently accepting pre-orders"
        />
        <StatCard
          label="Pending amount"
          value={formatPrice(stats.authorizedAmount)}
          sub="Authorized, not yet captured"
        />
        <StatCard
          label="Captured amount"
          value={formatPrice(stats.capturedAmount)}
          sub="Successfully charged"
        />
      </div>

      {/* Orders by status */}
      <div>
        <h2 className="text-sm uppercase tracking-widest text-[#888888] mb-3">
          Orders by status
        </h2>
        <div className="rounded-xl border border-[#2a2a2a] overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#2a2a2a] bg-[#141414]">
                <th className="text-left px-4 py-3 text-xs uppercase tracking-widest text-[#888888] font-medium">Status</th>
                <th className="text-left px-4 py-3 text-xs uppercase tracking-widest text-[#888888] font-medium">Count</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(orderStatusLabels).map(([key, label]) => (
                <tr key={key} className="border-b border-[#2a2a2a] last:border-0">
                  <td className="px-4 py-3 text-[#f5f5f5]">{label}</td>
                  <td className="px-4 py-3 text-[#888888]">
                    {stats.ordersByStatus[key] ?? 0}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

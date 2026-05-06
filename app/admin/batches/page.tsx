import Link from 'next/link'
import { Plus } from 'lucide-react'
import { getAllBatchesWithCounts } from '@/lib/db/queries'
import { formatPrice, formatDeadline } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { BatchAdminActions } from '@/components/admin/BatchAdminActions'
import type { BatchStatus } from '@/lib/db/schema'

export const dynamic = 'force-dynamic'

function StatusBadge({ status }: { status: BatchStatus }) {
  const styles: Record<BatchStatus, string> = {
    open: 'bg-[#e8a0a0]/20 text-[#e8a0a0]',
    confirmed: 'bg-[#4ade80]/20 text-[#4ade80]',
    failed: 'bg-[#f87171]/20 text-[#f87171]',
  }
  return (
    <span className={`text-xs uppercase tracking-wide font-bold px-2 py-0.5 rounded-full ${styles[status]}`}>
      {status}
    </span>
  )
}

export default async function AdminBatchesPage() {
  const batches = await getAllBatchesWithCounts()

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-bold uppercase tracking-wide text-[#f5f5f5]">
          Batches
        </h1>
        <Link href="/admin/batches/new">
          <Button
            size="sm"
            className="bg-[#e8a0a0] hover:bg-[#d48080] text-[#0a0a0a] font-bold uppercase tracking-wide"
          >
            <Plus className="w-4 h-4 mr-1" />
            New batch
          </Button>
        </Link>
      </div>

      {batches.length === 0 ? (
        <p className="text-[#888888] text-sm">No batches yet. Create one to get started.</p>
      ) : (
        <div className="rounded-xl border border-[#2a2a2a] overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#2a2a2a] bg-[#141414]">
                {['Product', 'Variant', 'Size', 'Price', 'Orders', 'Deadline', 'Status', 'Actions'].map(h => (
                  <th key={h} className="text-left px-4 py-3 text-xs uppercase tracking-widest text-[#888888] font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {batches.map(batch => (
                <tr key={batch.id} className="border-b border-[#2a2a2a] last:border-0 hover:bg-[#1a1a1a] transition-colors">
                  <td className="px-4 py-3 text-[#f5f5f5] font-medium">
                    <Link href={`/admin/batches/${batch.id}`} className="hover:text-[#e8a0a0]">
                      {batch.variant.product.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-[#888888]">{batch.variant.name}</td>
                  <td className="px-4 py-3 text-[#f5f5f5] font-mono">{batch.size}</td>
                  <td className="px-4 py-3 text-[#f5f5f5]">{formatPrice(batch.price)}</td>
                  <td className="px-4 py-3">
                    <span className={batch.orderCount >= batch.minQuantity ? 'text-[#4ade80]' : 'text-[#f5f5f5]'}>
                      {batch.orderCount}
                    </span>
                    <span className="text-[#888888]"> / {batch.minQuantity}</span>
                  </td>
                  <td className="px-4 py-3 text-[#888888] text-xs">
                    {formatDeadline(new Date(batch.deadline))}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={batch.status} />
                  </td>
                  <td className="px-4 py-3">
                    {batch.status === 'open' && (
                      <BatchAdminActions batchId={batch.id} />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

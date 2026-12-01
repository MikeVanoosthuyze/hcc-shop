import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import type { Batch, BatchStatus, OrderStatus } from '@/lib/db/schema'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatPrice(cents: number): string {
  return new Intl.NumberFormat('nl-BE', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
  }).format(cents / 100)
}

export function formatDeadline(deadline: Date): string {
  const now = new Date()
  const diffMs = deadline.getTime() - now.getTime()
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24))

  if (diffMs <= 0) return 'Deadline passed'
  if (diffDays === 1) return 'Closes tomorrow'
  if (diffDays <= 6) return `Closes in ${diffDays} days`

  return `Closes ${deadline.toLocaleDateString('en-BE', {
    day: 'numeric',
    month: 'long',
  })}`
}

export function getBatchProgressLabel(
  orderCount: number,
  minQuantity: number,
  status: BatchStatus
): string {
  if (status === 'confirmed') return 'Confirmed — going to production'
  if (status === 'failed') return 'Batch failed — authorization released'

  const remaining = minQuantity - orderCount
  if (remaining <= 0) return 'Minimum reached — confirming soon'
  if (remaining === 1) return `1 more order needed`
  return `${remaining} more orders needed`
}

export function getBatchStatusBadgeLabel(status: BatchStatus): string {
  const labels: Record<BatchStatus, string> = {
    open: 'Open',
    confirmed: 'Confirmed',
    failed: 'Failed',
  }
  return labels[status]
}

export function getOrderStatusLabel(status: OrderStatus): string {
  const labels: Record<OrderStatus, string> = {
    authorized: 'Pre-order confirmed',
    captured: 'Payment collected',
    cancelled: 'Pre-order cancelled',
    failed: 'Payment failed',
  }
  return labels[status]
}

export function getOrderStatusMessage(status: OrderStatus): string {
  const messages: Record<OrderStatus, string> = {
    authorized:
      'Your pre-order is confirmed. Your card has been authorized but not charged. Payment is only collected after the deadline, and only if this batch reaches its minimum.',
    captured:
      'Your payment has been collected. This batch reached its minimum and your order is going to production with Gobik.',
    cancelled:
      'This batch did not reach its minimum before the deadline. Your card authorization has been released. No charge was made.',
    failed:
      'There was a problem with your payment. No charge was made. Please contact us if you have questions.',
  }
  return messages[status]
}

export function isBatchActive(batch: Pick<Batch, 'status' | 'deadline'>): boolean {
  return batch.status === 'open' && new Date(batch.deadline) > new Date()
}

export function getBatchProgressPercent(orderCount: number, minQuantity: number): number {
  if (minQuantity <= 0) return 100
  return Math.min(100, Math.round((orderCount / minQuantity) * 100))
}

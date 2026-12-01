// E-mail to HCC when a batch is confirmed: what to order at Gobik and who
// ordered it. Sent once per batch: batches.notified_at is claimed atomically
// before sending and released when sending fails, so the cron
// (processExpiredBatches) tries again next run. Never throws.

import { createHash } from 'node:crypto'
import { and, eq, isNull } from 'drizzle-orm'
import { db } from '@/lib/db'
import { batches } from '@/lib/db/schema'
import type { Order } from '@/lib/db/schema'
import { getBatchById, getOrdersForBatch } from '@/lib/db/queries'
import { adminRecipients, escapeHtml, isEmailConfigured, sendEmail } from '@/lib/email'
import { formatPrice } from '@/lib/utils'

export type NotifyResult = 'sent' | 'skipped' | 'failed'

type BatchWithProduct = NonNullable<Awaited<ReturnType<typeof getBatchById>>>

const ORDER_STATE: Record<Order['status'], string> = {
  captured: 'betaald',
  authorized: 'betaling nog bezig',
  failed: 'NIET betaald (kaartautorisatie verlopen)',
  cancelled: 'geannuleerd',
}

/** The e-mail for a confirmed batch, in Dutch (it goes to HCC). */
export function batchConfirmedEmail(batch: BatchWithProduct, batchOrders: Order[]) {
  const item = `${batch.variant.product.name}, kleur ${batch.variant.name}, maat ${batch.size}`
  const listed = batchOrders.filter(o => o.status !== 'cancelled')
  const paid = listed.filter(o => o.status === 'captured').length
  const pending = listed.filter(o => o.status === 'authorized').length
  const unpaid = listed.filter(o => o.status === 'failed').length
  const adminUrl = process.env.APP_URL ? `${process.env.APP_URL.replace(/\/$/, '')}/admin/batches/${batch.id}` : null

  const warnings = [
    pending > 0 &&
      `${pending} betaling(en) zijn nog niet afgerond. De site probeert ze elk uur opnieuw; kijk in de admin of ze gelukt zijn voor je bestelt.`,
    unpaid > 0 &&
      `${unpaid} bestelling(en) zijn niet betaald, omdat de kaartautorisatie verlopen was. Bestel die niet bij Gobik.`,
  ].filter((w): w is string => Boolean(w))

  const received =
    batch.sellingPrice !== null
      ? `HCC ontvangt ${formatPrice(batch.sellingPrice * paid)} (${paid} × ${formatPrice(batch.sellingPrice)}, de Stripe-kosten zijn al verrekend).`
      : null

  const subject = `Bestellen bij Gobik: ${paid} × ${batch.variant.product.name} ${batch.variant.name} maat ${batch.size}`

  const text = [
    `De batch ${batch.variant.product.name} — ${batch.variant.name} — maat ${batch.size} is bevestigd.`,
    '',
    `Te bestellen bij Gobik: ${paid} × ${item}.`,
    ...warnings.map(w => `LET OP: ${w}`),
    '',
    `Bestellingen (${listed.length}):`,
    ...listed.map((o, i) => `${i + 1}. ${o.customerName} <${o.customerEmail}> — ${ORDER_STATE[o.status]}`),
    '',
    ...(received ? [received] : []),
    ...(adminUrl ? [`Admin: ${adminUrl}`] : []),
  ].join('\n')

  const html = `<!doctype html>
<html><body style="font-family:Arial,sans-serif;color:#111;line-height:1.5">
<p>De batch <strong>${escapeHtml(batch.variant.product.name)} — ${escapeHtml(batch.variant.name)} — maat ${escapeHtml(batch.size)}</strong> is bevestigd.</p>
<p style="font-size:18px">Te bestellen bij Gobik: <strong>${paid} × ${escapeHtml(item)}</strong></p>
${warnings.map(w => `<p style="color:#b45309"><strong>Let op:</strong> ${escapeHtml(w)}</p>`).join('\n')}
<table cellpadding="6" style="border-collapse:collapse;border:1px solid #ddd">
<tr style="background:#f3f3f3"><th align="left">#</th><th align="left">Naam</th><th align="left">E-mail</th><th align="left">Status</th></tr>
${listed
  .map(
    (o, i) =>
      `<tr><td>${i + 1}</td><td>${escapeHtml(o.customerName)}</td><td>${escapeHtml(o.customerEmail)}</td><td>${escapeHtml(ORDER_STATE[o.status])}</td></tr>`
  )
  .join('\n')}
</table>
${received ? `<p>${escapeHtml(received)}</p>` : ''}
${adminUrl ? `<p><a href="${escapeHtml(adminUrl)}">Open de batch in de admin</a></p>` : ''}
</body></html>`

  return { subject, text, html }
}

/** E-mails HCC about a confirmed batch, once. */
export async function notifyBatchConfirmed(batchId: string): Promise<NotifyResult> {
  if (!isEmailConfigured()) return 'skipped'

  let claimed = false
  try {
    const rows = await db
      .update(batches)
      .set({ notifiedAt: new Date() })
      .where(and(eq(batches.id, batchId), eq(batches.status, 'confirmed'), isNull(batches.notifiedAt)))
      .returning({ id: batches.id })
    // Not confirmed, already sent, or being sent by a concurrent call
    if (rows.length === 0) return 'skipped'
    claimed = true

    const batch = await getBatchById(batchId)
    if (!batch) throw new Error(`Batch not found: ${batchId}`)
    const email = batchConfirmedEmail(batch, await getOrdersForBatch(batchId))

    await sendEmail({
      to: adminRecipients(),
      ...email,
      // Same content within 24 hours is sent once, even if a retry follows a
      // timeout of a send that actually went through
      idempotencyKey: `batch-confirmed-${batchId}-${createHash('sha256').update(email.text).digest('hex').slice(0, 16)}`,
    })
    return 'sent'
  } catch (err) {
    console.error(`[notify] Could not e-mail HCC about confirmed batch ${batchId} — will retry:`, err)
    if (claimed) {
      await db
        .update(batches)
        .set({ notifiedAt: null })
        .where(eq(batches.id, batchId))
        .catch(resetErr => console.error(`[notify] Could not release batch ${batchId}:`, resetErr))
    }
    return 'failed'
  }
}

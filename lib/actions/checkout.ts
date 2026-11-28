'use server'

// Customer-facing Server Action. Public by design (no login), so it accepts
// unknown input and only acts on a PaymentIntent whose client secret the
// caller holds — see saveCustomerDetails.

import { saveCustomerDetails } from '@/lib/domain/orders'

export type SaveCheckoutDetailsResult = 'ok' | 'batch_closed' | 'error'

export async function saveCheckoutDetails(input: {
  clientSecret: string
  customerName: string
  customerEmail: string
}): Promise<SaveCheckoutDetailsResult> {
  try {
    return await saveCustomerDetails({
      clientSecret: input?.clientSecret,
      customerName: input?.customerName,
      customerEmail: input?.customerEmail,
    })
  } catch (err) {
    console.error('[checkout] Failed to save customer details:', err)
    return 'error'
  }
}

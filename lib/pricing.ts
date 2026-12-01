// How HCC prices an item so that it makes neither a profit nor a loss on the
// Stripe fees. Pure functions: used by the admin form, the server, the shop
// and scripts/seed.ts. All amounts are euro-cents.
//
// Stripe's fee depends on the card (https://stripe.com/en-be/pricing):
//   standard EEA cards (consumer cards)   1.5%  + €0.25
//   UK cards                               2.5%  + €0.25
//   premium EEA cards (business cards)     2.8%  + €0.25
//   international cards                    3.15% + €0.25
// (+2% only for currency conversion, which never applies: we charge and are
// paid out in euro.) Belgian law forbids charging more for a more expensive
// card, so every customer is charged the same shop price, which covers the
// most expensive card. Once the batch is confirmed and the payment captured,
// the surplus above the selling price and the actual Stripe fee is refunded
// (lib/domain/batches.ts). HCC ends up with exactly the selling price.

export const STRIPE_FIXED_FEE = 25
export const STRIPE_STANDARD_RATE = 0.015
/** The most expensive card Stripe accepts for us: international cards */
export const STRIPE_MAX_RATE = 0.0315

/**
 * The price a customer pays up front: the selling price plus the Stripe fee
 * of the most expensive card, rounded up to the cent.
 */
export function shopPrice(sellingPrice: number): number {
  return Math.ceil((sellingPrice + STRIPE_FIXED_FEE) / (1 - STRIPE_MAX_RATE))
}

/**
 * What is refunded after capture: everything above the selling price and the
 * fee Stripe actually charged. Never negative: if Stripe charged more than
 * the buffer (should not happen), HCC bears the difference.
 */
export function feeSurplus(captured: number, sellingPrice: number, actualFee: number): number {
  return Math.max(0, captured - sellingPrice - actualFee)
}

/** The refund a customer with a standard EEA card can expect (for display). */
export function expectedStandardRefund(price: number, sellingPrice: number): number {
  const fee = Math.round(price * STRIPE_STANDARD_RATE) + STRIPE_FIXED_FEE
  return feeSurplus(price, sellingPrice, fee)
}

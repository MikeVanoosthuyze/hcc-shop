# HCC Shop — How the payment flow works

This document explains the pre-order payment model in plain language.
It exists to keep this concept clear across implementation sessions and
to serve as the source of truth for any copy written for the shop UI.

---

## The core idea in one sentence

Everyone pays for their own item — but only if enough people order the same thing.

---

## The problem it solves

HCC orders custom apparel through Gobik. Gobik requires a minimum of **5 units per
size per variant** before they will produce anything. In the past, one person from
HCC had to front the full amount for all items, then chase everyone for repayment.
This was a financial risk and did not scale.

The pre-order model removes that risk entirely. Nobody fronts anything.
The community funds itself.

---

## What "authorization" means

When you place a pre-order, your card is not immediately charged.
Instead, your bank **reserves** the amount — similar to how a hotel holds a deposit.
The money is blocked on your card but has not left your account.

This is called a **payment authorization** (or card hold).

- You will see it on your bank statement as "pending" or "reserved"
- It does not appear as a completed transaction
- It will be either **captured** (converted to a real charge) or **released**
  (cancelled without any charge), depending on whether the batch reaches its minimum

---

## A concrete example

**Scenario:** 5 people from the HCC community each order a Short Sleeve Jersey in size M (€51).
They do not know each other. They order on different days.

```
Day 1 — Sarah orders size M
        → Her card is authorized for €51
        → Batch count: 1 of 5

Day 2 — Thomas orders size M
        → His card is authorized for €51
        → Batch count: 2 of 5

Day 3 — Lena orders size M
        → Her card is authorized for €51
        → Batch count: 3 of 5

Day 4 — Pieter orders size M
        → His card is authorized for €51
        → Batch count: 4 of 5

Day 5 — Jonas orders size M
        → His card is authorized for €51
        → Batch count: 5 of 5  ← minimum reached!

        ↓  All five cards are captured immediately

        Sarah  → charged €51
        Thomas → charged €51
        Lena   → charged €51
        Pieter → charged €51
        Jonas  → charged €51

        HCC places the order with Gobik for 5 jerseys in size M.
```

**Each person pays only for their own jersey.**
Nobody pays for anyone else. Nobody fronts anything.

---

## If the minimum is NOT reached

**Scenario:** Only 3 people order size M before the deadline expires.

```
Sarah  → authorized €51
Thomas → authorized €51
Lena   → authorized €51

Deadline passes. 3 of 5 minimum. Not enough.

↓  All three authorizations are cancelled

Sarah  → €51 reservation released. No charge.
Thomas → €51 reservation released. No charge.
Lena   → €51 reservation released. No charge.

HCC does not place an order with Gobik for this size.
```

No money changes hands. No one is charged. The reserved amounts are
simply released back to each person's available balance.

---

## Timeline summary

```
Order placed          Card authorized (hold placed, no charge)
                      ↓
Batch fills up        All cards in the batch are captured (charged)
                      → HCC orders from Gobik
        OR
Deadline passes       All cards in the batch are released (no charge)
without minimum       → No production order placed
```

---

## Key rules

| Rule | Detail |
|---|---|
| Each person pays for themselves | No one is charged for anyone else's item |
| Payment only on confirmation | Money is only taken when the batch reaches minimum |
| No charge if minimum fails | All holds are released automatically — no manual refunds needed |
| Deadline is maximum 6 days | Stripe card holds expire after 7 days, so batches close within 6 |
| Minimum quantity is 5 | Set by Gobik — their minimum production run per size per variant |

---

## How this appears in the shop UI

On the product page, each size shows a progress bar:

```
3 of 5 minimum — 2 more orders needed     Closes in 4 days
[======-------]
```

When the minimum is reached:
```
5 of 5 minimum                            ✓ Confirmed
[=============]
Confirmed — going to production
```

If the deadline passes without enough orders:
```
3 of 5 minimum
[=============]
Batch failed — authorization released
```

---

## Copy for the shop UI

These are the approved plain-language strings for use in the interface.
Do not rewrite them per-page — reference this document.

**How it works blurb (product detail page):**
> Select your size and place your pre-order. Your card is authorized but not charged.
> Payment is only collected when this batch reaches its minimum of 5 orders.
> If the minimum is not reached before the deadline, your authorization is released
> and no charge is made.

**Below the payment button (order form):**
> Your card will not be charged until this batch is confirmed.

**Order status — authorized:**
> Your pre-order is confirmed. Your card has been authorized but not charged.
> Payment will only be collected when this batch reaches its minimum.

**Order status — captured:**
> Your payment has been collected. This batch reached its minimum and your
> order is going to production with Gobik.

**Order status — cancelled:**
> This batch did not reach its minimum before the deadline. Your card
> authorization has been released. No charge was made.

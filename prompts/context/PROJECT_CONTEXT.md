# HCC Shop — Project Context

> Reference this file at the start of every implementation session.
> It defines what we are building, why, and every decision that must stay consistent.

---

## What we are building

A **pre-order webshop** for Hombres Cycling Community (HCC). HCC sells custom cycling
apparel manufactured by Gobik. Orders are currently managed manually, with one person
fronting all money before production begins. This shop removes that risk.

The core mechanic: payment is **authorized** (card hold), not **captured** (actual charge).
Money is only taken when a minimum number of orders is reached. If the minimum is not reached
before a deadline, all holds are released automatically. Nobody fronts anything.

---

## Core constraints

| Constraint | Detail |
|---|---|
| Gobik MOQ | Minimum **5 units** per product + variant + size combination |
| Stripe auth window | Card authorizations expire in **7 days** — batch deadlines must be ≤ 6 days from creation |
| Free tiers only | Vercel free, Supabase free, Stripe (pay per transaction only) |
| No servers | Vercel functions + Supabase managed Postgres |
| Solo developer | No CI/CD pipeline, no staging environment (Vercel preview serves that role) |
| MVP scope | Small feature set, no overengineering |

---

## Tech stack (mandatory — do not substitute)

| Layer | Technology |
|---|---|
| Framework | **Next.js 15** with App Router |
| Language | **TypeScript** (strict mode) |
| Styling | **Tailwind CSS** |
| Components | **shadcn/ui** (new-york style) + **lucide-react** |
| Database host | **Supabase** (PostgreSQL) |
| ORM | **Drizzle ORM** + drizzle-kit |
| DB driver | **postgres** npm package (not the Supabase JS client) |
| Payments | **Stripe** — PaymentIntents with `capture_method: 'manual'` |
| Browser payments | **@stripe/stripe-js** + **@stripe/react-stripe-js** |
| Hosting | **Vercel** (free tier) |
| Cron | **Vercel Cron** (built-in, free, configured in vercel.json) |
| Image storage | **Supabase Storage** (product images, uploaded via admin) |

---

## Architecture

```
Vercel
└── Next.js App (App Router)
    ├── Server Components     → read data from Supabase via Drizzle
    ├── Server Actions        → mutate data, create Stripe PaymentIntents
    ├── /api/webhooks/stripe  → handle Stripe events (payment failure, cancellation)
    └── /api/cron/batches     → called hourly by Vercel Cron, processes expired batches

Supabase PostgreSQL   ← Drizzle ORM (direct postgres connection string)
Stripe API            ← stripe npm package (server only)
Stripe.js             ← @stripe/react-stripe-js (browser, Payment Element)
```

**Key rule:** The Supabase JS client (`@supabase/supabase-js`) is NOT used for DB queries.
We connect directly to Postgres via `DATABASE_URL` using the `postgres` npm package.
Supabase JS client is only used for Storage uploads in the admin panel.

---

## Pre-order & MOQ concept

### The batch

A **batch** is the unit that tracks pre-orders. It represents:
`product_variant + size`

Each batch has:
- `min_quantity`: 5 (always)
- `deadline`: UTC timestamp, max 6 days from creation
- `status`: `open` → `confirmed` or `failed`
- `price`: fixed in euro-cents for this batch

### Payment flow

```
1. Customer selects variant + size → goes to order form
2. Server action creates Stripe PaymentIntent (capture_method: manual)
3. Stripe.js confirms PI in browser (handles 3DS automatically)
4. Stripe redirects to /order/confirm with ?payment_intent=pi_xxx
5. Server component verifies PI status = 'requires_capture' via Stripe API
6. Server action saves order to DB (status: authorized)
7. Server action checks: does batch now have >= 5 orders?
   → YES: call confirmBatch() immediately (capture all PIs in batch)
   → NO:  leave open; cron processes the deadline later
```

### Batch confirmation

```
confirmBatch(batchId):
  for each authorized order in batch:
    stripe.paymentIntents.capture(pi_id)
    set order.status = 'captured'
  set batch.status = 'confirmed'
```

### Batch failure

```
failBatch(batchId):
  for each authorized order in batch:
    stripe.paymentIntents.cancel(pi_id)
    set order.status = 'cancelled'
  set batch.status = 'failed'
```

### Cron processing

Every hour, Vercel Cron calls `/api/cron/batches`.
That endpoint finds all `open` batches past their deadline and processes each:
- `order_count >= min_quantity` → `confirmBatch`
- `order_count < min_quantity` → `failBatch`

---

## Data model

### `products`
```
id          uuid PK
name        text          "Short Sleeve Jersey"
slug        text unique   "short-sleeve-jersey"
description text
created_at  timestamp
```

### `product_variants`
```
id          uuid PK
product_id  uuid FK → products
name        text          "Grey/Black/White"
image_urls  text[]        hosted in Supabase Storage
created_at  timestamp
```

### `batches`
```
id            uuid PK
variant_id    uuid FK → product_variants
size          text          "XS" | "S" | "M" | "L" | "XL" | ...
price         integer       euro-cents (5100 = €51.00)
min_quantity  integer       default 5
deadline      timestamp     max 6 days from creation
status        text          "open" | "confirmed" | "failed"
created_at    timestamp
```

Order count: computed at query time as `count(*) WHERE batch_id = X AND status IN ('authorized','captured')`

### `orders`
```
id                        uuid PK   (customer-facing reference)
batch_id                  uuid FK → batches
customer_name             text
customer_email            text
amount                    integer   euro-cents, snapshot of batch.price at order time
stripe_payment_intent_id  text unique
status                    text      "authorized" | "captured" | "cancelled" | "failed"
created_at                timestamp
```

### Relationships
```
products ──< product_variants ──< batches ──< orders
```

---

## Repository structure

```
hcc-shop/
├── app/
│   ├── layout.tsx
│   ├── page.tsx                          # Product grid
│   ├── products/[slug]/page.tsx          # Product detail
│   ├── order/
│   │   ├── new/page.tsx                  # Order form (Stripe Elements)
│   │   ├── confirm/page.tsx              # Post-Stripe redirect handler
│   │   └── [id]/page.tsx                 # Order status
│   ├── admin/
│   │   ├── layout.tsx                    # Auth gate
│   │   ├── login/page.tsx
│   │   ├── page.tsx                      # Dashboard
│   │   ├── batches/
│   │   │   ├── page.tsx
│   │   │   ├── new/page.tsx
│   │   │   └── [id]/page.tsx
│   │   └── orders/page.tsx
│   └── api/
│       ├── admin/auth/route.ts
│       ├── admin/logout/route.ts
│       ├── webhooks/stripe/route.ts
│       └── cron/batches/route.ts
├── components/
│   ├── ui/                               # shadcn/ui generated
│   ├── shop/
│   │   ├── ProductCard.tsx
│   │   ├── BatchProgress.tsx
│   │   └── SizePicker.tsx
│   └── admin/
│       ├── BatchTable.tsx
│       └── OrderTable.tsx
├── lib/
│   ├── db/
│   │   ├── index.ts                      # Drizzle client
│   │   ├── schema.ts                     # Table definitions
│   │   ├── queries.ts                    # Typed query helpers
│   │   └── migrations/
│   ├── stripe.ts                         # Stripe singleton
│   ├── env.ts                            # Env var validation
│   ├── actions/
│   │   ├── orders.ts
│   │   └── batches.ts
│   └── utils.ts
├── scripts/seed.ts
├── prompts/                              # This folder
├── drizzle.config.ts
├── vercel.json
├── middleware.ts
└── .env.local.example
```

---

## Key decisions (do not relitigate these)

| Decision | Reason |
|---|---|
| One item per order — no cart | Avoids partial-capture complexity for MVP |
| Save order only after PI confirmed | No ghost orders from abandoned checkouts |
| Check MOQ immediately after each order | Customers see confirmation faster than waiting for cron |
| Cron as safety net, not primary path | Cron handles deadlines; immediate check handles happy path |
| No Supabase Auth | Zero users to manage; admin is a single env var check |
| Drizzle over Supabase client | Full SQL control, type-safe, portable |
| Stripe Payment Element (not Checkout) | Keeps the user on-site, matches brand |
| Dark theme throughout | Matches HCC lookbook aesthetic |

---

## Environment variables

```
DATABASE_URL=                          # Supabase direct Postgres connection string
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=    # Stripe publishable key (browser-safe)
STRIPE_SECRET_KEY=                     # Stripe secret key (server only)
STRIPE_WEBHOOK_SECRET=                 # From Stripe webhook dashboard
CRON_SECRET=                           # Random string, sent as Bearer token by Vercel Cron
ADMIN_PASSWORD=                        # Single admin password for the admin panel
```

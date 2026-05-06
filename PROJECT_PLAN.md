# HCC Shop — Project Plan

> Pre-order webshop for Hombres Cycling Community  
> Stack: Next.js · TypeScript · Tailwind · shadcn/ui · Supabase · Drizzle ORM · Stripe · Vercel

---

## Project Summary

HCC (Hombres Cycling Community) is a cycling community that designs and sells custom cycling apparel manufactured by Gobik. Orders are currently tracked manually, with one person fronting all money before Gobik production begins. This does not scale and creates financial risk.

This webshop solves that by implementing a **pre-order with minimum order quantity (MOQ) model**:
- Customers place orders and their payment is **authorized but not captured**
- Payment is only **captured when a batch reaches 5+ orders**
- If the minimum is not reached before a deadline, all authorizations are **automatically cancelled**
- Nobody fronts money. The community funds itself.

Expected volume: dozens of orders per month. Infrastructure must be simple and free-tier-compatible.

---

## Product Vision

- A clean, community-feel storefront that reflects the HCC brand
- Customers can browse products, see live batch progress (X of 5 minimum), and place a pre-order
- Stripe handles payment authorization; capture happens automatically when MOQ is reached
- An admin dashboard gives the HCC team visibility into batches and orders
- No user accounts required — customers get an order reference and email contact if needed

---

## Core Constraints

| Constraint | Detail |
|---|---|
| No upfront budget | Free tiers only (Vercel, Supabase, Stripe) |
| No own servers | Vercel for compute, Supabase for database |
| Gobik MOQ | Minimum 5 units per product + variant + size combination |
| Stripe auth window | Card authorizations expire after 7 days — batch deadlines must be ≤ 6 days |
| Solo developer | No team processes, no CI/CD complexity, no microservices |
| MVP only | Small scope, no overengineering |

---

## High-Level Architecture

```
┌─────────────────────────────────────────────────────┐
│                     Vercel                           │
│                                                      │
│  ┌──────────────────────────────────────────────┐   │
│  │           Next.js App (App Router)            │   │
│  │                                               │   │
│  │  Server Components  →  fetch from Supabase    │   │
│  │  Server Actions     →  mutate via Drizzle     │   │
│  │  Route Handlers     →  /api/webhooks/stripe   │   │
│  │                         /api/cron/batches     │   │
│  └──────────────────────────────────────────────┘   │
│                                                      │
│  Vercel Cron  ──►  /api/cron/batches  (hourly)      │
└───────────────────────────┬─────────────────────────┘
                            │
          ┌─────────────────┼────────────────┐
          │                 │                │
   ┌──────▼──────┐   ┌──────▼──────┐  ┌─────▼──────┐
   │  Supabase   │   │   Stripe    │  │  Stripe.js  │
   │ PostgreSQL  │   │  Payment    │  │  (browser)  │
   │  (Drizzle)  │   │  Intents   │  │             │
   └─────────────┘   └─────────────┘  └────────────┘
```

### Responsibilities

**Frontend (Next.js App Router)**
- Server Components render product listings and batch data — no client-side data fetching overhead
- Client Components handle the Stripe Payment Element and form interactivity
- Server Actions handle all mutations (create order, admin actions)

**Backend (Server Actions + Route Handlers)**
- `lib/actions/orders.ts` — create and confirm orders
- `lib/actions/batches.ts` — confirm or fail a batch, process deadlines
- `/api/webhooks/stripe` — handle Stripe payment failure events
- `/api/cron/batches` — called hourly by Vercel Cron to process expired deadlines

**Database (Supabase PostgreSQL via Drizzle)**
- Single source of truth for all domain data
- Drizzle ORM used directly with the Postgres connection string (not the Supabase JS client)
- Supabase Storage used for product images (uploaded via admin)

**Stripe**
- PaymentIntents with `capture_method: 'manual'` — authorizes card, does not charge
- Capture triggered programmatically when MOQ is reached
- Cancellation triggered programmatically when batch fails

---

## Pre-order & MOQ Logic

### The Batch

A **batch** is the atomic unit of pre-order tracking. It represents a specific combination of:
- Product variant (e.g. Jersey — Grey/Black/White)
- Size (e.g. M)

Each batch has:

| Field | Meaning |
|---|---|
| `min_quantity` | Units required before Gobik can produce (always 5) |
| `deadline` | UTC timestamp — when the batch closes |
| `status` | `open` → `confirmed` or `failed` |
| `price` | Fixed price in euro-cents for this batch |

### Order Flow

```
1. Customer selects product → variant → size (all on same page)
2. Clicks "Pre-order" → goes to order form
3. Enters name + email + card details
4. Server action creates Stripe PaymentIntent (capture_method: manual)
5. Stripe.js confirms PI in-browser (handles 3DS if required)
6. On success, Stripe redirects to /order/[id]?payment_intent=pi_xxx
7. Confirmation page verifies PI status = requires_capture via Stripe API
8. Server action persists the order (status: authorized)
9. Server action checks: does batch now have >= min_quantity orders?
   → YES: call confirmBatch() immediately
   → NO: order is saved, cron will process deadline later
```

### Batch Confirmation (MOQ reached)

```
confirmBatch(batchId):
  orders = all authorized orders for this batch
  for each order:
    stripe.paymentIntents.capture(pi_id)
    update order.status = 'captured'
  update batch.status = 'confirmed'
```

### Batch Failure (deadline passed, MOQ not reached)

```
failBatch(batchId):
  orders = all authorized orders for this batch
  for each order:
    stripe.paymentIntents.cancel(pi_id)
    update order.status = 'cancelled'
  update batch.status = 'failed'
```

### Deadline Processing (Vercel Cron)

- Runs every hour via Vercel Cron → `GET /api/cron/batches`
- Protected by `Authorization: Bearer CRON_SECRET` header
- Queries: `batches WHERE status = 'open' AND deadline < now()`
- For each: if `order_count >= min_quantity` → `confirmBatch`, else `failBatch`
- Cron is the **safety net**; immediate post-order check is the **happy path**

### The 7-Day Stripe Constraint

Stripe card authorizations expire after 7 days. Batch deadlines must be set to **6 days or fewer** from creation. This is an operational rule enforced by the admin — v1 does not enforce it in code but documents it clearly.

---

## MVP Feature Scope

### Pages

| Route | Description |
|---|---|
| `/` | Product grid — all open batches, grouped by product |
| `/products/[slug]` | Product detail — variant/size picker, batch progress, pre-order CTA |
| `/order/new?batchId=xxx` | Order form — name, email, Stripe Payment Element |
| `/order/[id]` | Order confirmation and status |
| `/admin` | Dashboard overview |
| `/admin/batches` | Batch list with counts and actions |
| `/admin/batches/new` | Create a new batch |
| `/admin/batches/[id]` | Batch detail with order list |
| `/admin/orders` | All orders across all batches |
| `/admin/login` | Admin password entry |

### Included in v1

- Product browsing with live batch progress bars
- Pre-order placement (payment authorized, not captured)
- Automatic capture when MOQ is reached
- Automatic cancellation when deadline passes (via cron)
- Admin dashboard to view and manage batches and orders
- Admin can manually confirm or fail any open batch
- Admin can create new batches (no product/variant creation UI — use seed script)
- Stripe webhook for payment failure edge cases
- Password-protected admin (env var, no auth system)

### Explicitly Out of Scope for v1

- User accounts or customer login
- Customer order history (they have an order ID)
- Email notifications (add in v2)
- Shipping address collection (handled manually post-confirmation)
- Cart / multiple items in one checkout
- Discount codes
- Product CMS or content editing UI
- Rich variant/product creation UI (use seed + direct DB for now)
- Internationalization or multi-currency

---

## Data Model

### `products`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `name` | text | e.g. "Short Sleeve Jersey" |
| `slug` | text unique | e.g. "short-sleeve-jersey" |
| `description` | text | |
| `created_at` | timestamp | |

### `product_variants`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `product_id` | uuid FK → products | |
| `name` | text | e.g. "Grey/Black/White" |
| `image_urls` | text[] | Hosted in Supabase Storage |
| `created_at` | timestamp | |

### `batches`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `variant_id` | uuid FK → product_variants | |
| `size` | text | "XS", "S", "M", "L", "XL", etc. |
| `price` | integer | Euro-cents (5100 = €51.00) |
| `min_quantity` | integer | Default 5 |
| `deadline` | timestamp | Max 6 days from creation |
| `status` | text | `open` · `confirmed` · `failed` |
| `created_at` | timestamp | |

Order count is computed at query time:  
`SELECT count(*) FROM orders WHERE batch_id = $1 AND status IN ('authorized', 'captured')`

### `orders`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | Customer-facing reference |
| `batch_id` | uuid FK → batches | |
| `customer_name` | text | |
| `customer_email` | text | |
| `amount` | integer | Euro-cents — snapshot of batch.price at order time |
| `stripe_payment_intent_id` | text unique | |
| `status` | text | `authorized` · `captured` · `cancelled` · `failed` |
| `created_at` | timestamp | |

### Relationships

```
products ──< product_variants ──< batches ──< orders
```

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 15 (App Router) |
| Language | TypeScript |
| Styling | Tailwind CSS |
| Components | shadcn/ui + lucide-react |
| Database host | Supabase (PostgreSQL) |
| ORM | Drizzle ORM |
| Payments | Stripe (PaymentIntents, manual capture) |
| Hosting | Vercel (free tier) |
| Cron | Vercel Cron (built-in, free) |
| Storage | Supabase Storage (product images) |

---

## Design Direction (from Lookbook)

The HCC brand has a strong visual identity that must be reflected in the shop:

### Color Palette

| Role | Value | Usage |
|---|---|---|
| Background | `#0a0a0a` (near-black) | Page background |
| Surface | `#141414` | Cards, panels |
| Surface elevated | `#1e1e1e` | Modals, admin tables |
| Border | `#2a2a2a` | Subtle separators |
| Text primary | `#f5f5f5` | Headlines, body |
| Text muted | `#888888` | Labels, metadata |
| Accent | `#e8a0a0` (salmon/pink) | CTAs, highlights, progress fill |
| Accent hover | `#d48080` | Button hover states |
| Confirmed (green) | `#4ade80` | Confirmed batch status |
| Failed (red) | `#f87171` | Failed batch status |

### Typography

- **Headings**: Bold, uppercase, wide tracking — reflects the lookbook's editorial headers
- **Body**: Clean, readable, regular weight
- **Product names**: Styled with asterisks in labels (e.g. `*THE ORIGINAL*`) for the community feel
- **Recommended font**: Geist (Next.js default) works well; optionally add a condensed display font for headings

### UI Patterns

- Dark theme throughout (matches lookbook photography aesthetic)
- High contrast text on dark backgrounds
- Minimal decoration — let whitespace and typography do the work
- Progress bars are a key trust element — make them prominent and clear
- Batch status badges must be instantly readable (color + text)
- Product images full-bleed where possible
- CTAs are salmon/pink — they should pop against dark backgrounds

### Tone of Voice

- Community first, not a brand store
- Direct and honest ("This batch needs 3 more orders to proceed")
- No marketing fluff on the order pages
- Admin UI can be purely functional

---

## Repository Structure

```
hcc-shop/
│
├── app/
│   ├── layout.tsx
│   ├── page.tsx                        # Product grid
│   ├── products/[slug]/page.tsx        # Product detail
│   ├── order/
│   │   ├── new/page.tsx                # Order form
│   │   └── [id]/page.tsx              # Order status
│   ├── admin/
│   │   ├── layout.tsx                  # Auth gate
│   │   ├── login/page.tsx
│   │   ├── page.tsx                    # Dashboard
│   │   ├── batches/
│   │   │   ├── page.tsx
│   │   │   ├── new/page.tsx
│   │   │   └── [id]/page.tsx
│   │   └── orders/page.tsx
│   └── api/
│       ├── webhooks/stripe/route.ts
│       └── cron/batches/route.ts
│
├── components/
│   ├── ui/                             # shadcn/ui
│   ├── shop/
│   │   ├── ProductCard.tsx
│   │   ├── BatchProgress.tsx
│   │   ├── SizePicker.tsx
│   │   └── OrderForm.tsx              # Client, Stripe Elements
│   └── admin/
│       ├── BatchTable.tsx
│       ├── OrderTable.tsx
│       └── BatchActions.tsx
│
├── lib/
│   ├── db/
│   │   ├── index.ts                    # Drizzle client
│   │   ├── schema.ts                   # Table definitions
│   │   └── migrations/
│   ├── stripe.ts                       # Stripe client singleton
│   ├── actions/
│   │   ├── orders.ts
│   │   └── batches.ts
│   └── utils.ts                        # formatPrice, formatDate, cn
│
├── scripts/
│   └── seed.ts                         # One-time product seed
│
├── drizzle.config.ts
├── vercel.json                         # Cron config
├── middleware.ts                       # Admin route protection
├── PROJECT_PLAN.md                     # This file
└── PHASE_PROMPTS.md                    # Implementation prompts per phase
```

---

## Implementation Phases Overview

| Phase | Name | Goal |
|---|---|---|
| 0 | Project & repo setup | Working Next.js project with all dependencies configured |
| 1 | Database schema | Drizzle schema, Supabase connection, migrations, seed data |
| 2 | Pre-order domain logic | Batch processing, MOQ checks, cron endpoint |
| 3 | Stripe integration | PaymentIntent flow, capture, cancel, webhook |
| 4 | Frontend pages | All shop and admin pages wired to real data |
| 5 | Design & styling | HCC brand applied consistently across all pages |
| 6 | Hardening & deployment | Admin auth, error handling, production deploy, E2E test |

See `PHASE_PROMPTS.md` for the standalone implementation prompt for each phase.

---

## Key Design Decisions

| Decision | Rationale |
|---|---|
| One item per order (no cart) | Eliminates partial-capture complexity for MVP |
| Save order only after PI confirmed | Prevents ghost orders from abandoned checkouts |
| Check MOQ immediately after each order | Customers get instant feedback; cron is just a safety net |
| No Supabase Auth | Zero users to manage; admin is a single env var check |
| Drizzle over Supabase client | Full SQL control, type-safe, portable |
| Batch deadlines ≤ 6 days | Stripe auth window is 7 days — hard constraint |
| Dark theme | Matches HCC lookbook aesthetic; salmon accent for CTAs |
| Vercel Cron (hourly) | Free, built-in, no external queue or worker needed |

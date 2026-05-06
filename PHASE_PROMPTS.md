# HCC Shop — Phase Implementation Prompts

Each prompt below is standalone and can be copy-pasted to start a fresh implementation session.
Always open `PROJECT_PLAN.md` alongside for full context when needed.

---

## PHASE 0 PROMPT

```text
You are a senior full-stack engineer helping me build a pre-order webshop called HCC Shop.

## Project context
HCC Shop is a pre-order webshop for a cycling community (Hombres Cycling Community).
Customers place pre-orders, payment is authorized (not captured), and capture only happens
when a minimum of 5 orders is reached per product/variant/size batch.
Full architecture is documented in PROJECT_PLAN.md in the repo root.

## Your task for this phase: Project & repo setup (Phase 0)

Set up the project from scratch so it is ready for development. The repo already exists
with only a .gitignore, LICENSE, PROJECT_PLAN.md, and PHASE_PROMPTS.md. Do not touch those files.

### Required stack (mandatory — do not substitute)
- Next.js 15 with App Router
- TypeScript (strict mode)
- Tailwind CSS
- shadcn/ui (new-york style)
- lucide-react
- drizzle-orm + drizzle-kit
- postgres (npm package — for Drizzle's Postgres client)
- stripe (server SDK)
- @stripe/stripe-js + @stripe/react-stripe-js (browser SDK)
- Vercel deployment target

### Tasks to complete

1. Initialize Next.js 15 with TypeScript and Tailwind into the current directory.
   Use App Router. Do not use the src/ directory. Import alias: @/*.

2. Install all required dependencies:
   - drizzle-orm, drizzle-kit, postgres
   - stripe, @stripe/stripe-js, @stripe/react-stripe-js
   - lucide-react
   Initialize shadcn/ui with new-york style, base color slate, CSS variables enabled.
   Add these shadcn components: button, card, badge, input, label, select, separator, table, form, toast.

3. Create the complete folder structure as defined in PROJECT_PLAN.md:
   - app/ with all route segments (empty placeholder pages are fine)
   - components/ui/, components/shop/, components/admin/
   - lib/db/, lib/actions/
   - scripts/

4. Create a .env.local.example file (never .env.local itself) with all required variables:
   DATABASE_URL=
   NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=
   STRIPE_SECRET_KEY=
   STRIPE_WEBHOOK_SECRET=
   CRON_SECRET=
   ADMIN_PASSWORD=

5. Create vercel.json with the Vercel Cron configuration:
   - Path: /api/cron/batches
   - Schedule: every hour (0 * * * *)

6. Create drizzle.config.ts pointing to lib/db/schema.ts and lib/db/migrations/.

7. Create next.config.ts. No special configuration needed yet, just a clean base.

8. Verify the project builds without errors: run `next build` or at minimum `tsc --noEmit`.

### What NOT to do
- Do not create any real pages yet (placeholders returning null are fine)
- Do not configure Supabase yet (that is Phase 1)
- Do not add Stripe logic yet (that is Phase 3)
- Do not add any CMS, Redis, queues, or services not in the stack

### Definition of done
- `npm run dev` starts without errors
- `npm run build` completes without TypeScript errors
- All folders from PROJECT_PLAN.md exist
- vercel.json and drizzle.config.ts are in place
- .env.local.example documents all required variables
```

---

## PHASE 1 PROMPT

```text
You are a senior full-stack engineer helping me build a pre-order webshop called HCC Shop.

## Project context
HCC Shop is a pre-order webshop for a cycling community (Hombres Cycling Community).
Full architecture is documented in PROJECT_PLAN.md in the repo root.
Phase 0 is complete: Next.js 15 project is initialized with the full folder structure,
Tailwind, shadcn/ui, drizzle-kit, and all dependencies are installed.

## Your task for this phase: Database schema & Supabase setup (Phase 1)

Wire up the database layer: Drizzle schema, Supabase connection, migrations, and seed data.

### Stack
- Supabase (PostgreSQL) — connection via DATABASE_URL (direct postgres string, not Supabase JS client)
- Drizzle ORM with drizzle-kit for migrations
- postgres npm package as the Drizzle driver

### Tasks to complete

1. Write the Drizzle schema in lib/db/schema.ts.
   Define exactly these four tables (refer to PROJECT_PLAN.md for full column definitions):

   - products: id (uuid pk), name, slug (unique), description, created_at
   - product_variants: id (uuid pk), product_id (fk → products), name, image_urls (text[]), created_at
   - batches: id (uuid pk), variant_id (fk → product_variants), size, price (integer, euro-cents),
     min_quantity (integer default 5), deadline (timestamp), status (text default 'open'), created_at
   - orders: id (uuid pk), batch_id (fk → batches), customer_name, customer_email,
     amount (integer, euro-cents), stripe_payment_intent_id (text unique), status (text default 'authorized'), created_at

   Use pgTable from drizzle-orm/pg-core. Export each table and export a merged `schema` object.
   Add TypeScript inferred types: export type Product = typeof products.$inferSelect, etc.
   Add a const for batch status and order status as string union types.

2. Write the Drizzle client in lib/db/index.ts.
   - Use the `postgres` npm package with DATABASE_URL from process.env
   - Export `db` as the Drizzle instance
   - Throw a clear error at startup if DATABASE_URL is not set

3. Generate the initial migration:
   Run: npx drizzle-kit generate
   Commit the generated migration file.

4. Write a one-time seed script in scripts/seed.ts.
   Seed exactly this data (based on the HCC lookbook — do NOT hardcode prices,
   these are placeholders the admin will update):

   Products and variants:
   - Product: "Short Sleeve Jersey" (slug: short-sleeve-jersey)
     - Variant: "Grey/Black/White"
     - Variant: "White/Grey"
   - Product: "Bib Shorts" (slug: bib-shorts)
     - Variant: "Black"
   - Product: "Bib Tights" (slug: bib-tights)
     - Variant: "Black"
   - Product: "Long Sleeve Jersey" (slug: long-sleeve-jersey)
     - Variant: "Black"
   - Product: "Windvest" (slug: windvest)
     - Variant: "Pink"

   Do NOT seed batches or orders — those will be created through the admin UI.
   The script must be idempotent: check if a product with the slug already exists before inserting.
   Run with: npx tsx scripts/seed.ts

5. Write a lib/db/queries.ts file with these typed query helper functions:
   - getProducts(): returns all products with their variants
   - getProductBySlug(slug): returns one product with variants, each variant
     with its open batches and order count per batch
   - getBatchById(id): returns one batch with its variant and product
   - getOrderById(id): returns one order with its batch, variant, and product
   - getOrderCountForBatch(batchId): returns integer count of authorized + captured orders

   Use Drizzle's query builder (not raw SQL). All functions must be async and typed.

6. Write a migration runner note in the README (or a comment in drizzle.config.ts):
   - Development: npx drizzle-kit migrate
   - Production: run the same command in Vercel build or manually via Supabase dashboard

### What NOT to do
- Do not use the Supabase JS client (@supabase/supabase-js) for database queries
- Do not write raw SQL strings — use Drizzle's query builder
- Do not add any Stripe logic yet
- Do not create any page components yet

### Definition of done
- lib/db/schema.ts exports all four tables and their TypeScript types
- lib/db/index.ts exports `db` and handles missing DATABASE_URL gracefully
- lib/db/queries.ts exports all five helper functions with correct types
- A migration file exists in lib/db/migrations/
- scripts/seed.ts runs without errors against a real Supabase database
- `npx drizzle-kit generate` produces no schema drift warnings
```

---

## PHASE 2 PROMPT

```text
You are a senior full-stack engineer helping me build a pre-order webshop called HCC Shop.

## Project context
HCC Shop is a pre-order webshop for a cycling community (Hombres Cycling Community).
Full architecture is documented in PROJECT_PLAN.md in the repo root.
Phases 0 and 1 are complete: Next.js project is set up, Drizzle schema is defined,
Supabase is connected, query helpers exist in lib/db/queries.ts.

## Your task for this phase: Pre-order domain logic (Phase 2)

Implement the core batch processing logic — the engine of the pre-order system.
No Stripe calls yet (those come in Phase 3). Use placeholder Stripe calls that you
will fill in during Phase 3.

### Key concepts (from PROJECT_PLAN.md)
- A batch = one product variant + one size, with a minimum quantity (5), deadline, and status
- Status transitions: open → confirmed (MOQ reached) or failed (deadline passed, MOQ not reached)
- When confirmed: all authorized orders get captured (Stripe call — placeholder for now)
- When failed: all authorized orders get cancelled (Stripe call — placeholder for now)
- Check MOQ immediately after each new order is saved
- Vercel Cron processes expired deadlines hourly

### Tasks to complete

1. Create lib/actions/batches.ts with these server actions / functions:

   a) confirmBatch(batchId: string): Promise<void>
      - Fetch all orders for this batch with status 'authorized'
      - For each: call capturePaymentIntent(order.stripePaymentIntentId) — stub this as
        `async function capturePaymentIntent(piId: string) { /* TODO Phase 3 */ }`
      - Update each order status to 'captured'
      - Update batch status to 'confirmed'
      - Wrap all DB updates in a transaction
      - Throw if batch is not in 'open' status

   b) failBatch(batchId: string): Promise<void>
      - Fetch all orders for this batch with status 'authorized'
      - For each: call cancelPaymentIntent(order.stripePaymentIntentId) — stub as above
      - Update each order status to 'cancelled'
      - Update batch status to 'failed'
      - Wrap all DB updates in a transaction
      - Throw if batch is not in 'open' status

   c) checkAndProcessBatch(batchId: string): Promise<'confirmed' | 'pending' | 'deadline_passed'>
      - Get the batch
      - Get the order count for this batch
      - If count >= min_quantity: call confirmBatch, return 'confirmed'
      - If deadline has passed (deadline < now): call failBatch, return 'deadline_passed'
      - Otherwise: return 'pending'

   d) processExpiredBatches(): Promise<{ confirmed: number; failed: number }>
      - Query all batches where status = 'open' AND deadline < now()
      - For each: count orders
        → count >= min_quantity: confirmBatch (confirmed++)
        → count < min_quantity: failBatch (failed++)
      - Return summary counts
      - This function is called by the cron endpoint

   e) createBatch(input: { variantId, size, price, minQuantity, deadline }): Promise<Batch>
      - Validate deadline is not more than 6 days from now — throw if violated
      - Validate deadline is in the future
      - Validate size is one of the allowed values: 3XS 2XS XS S M L XL 2XL 3XL 4XL
      - Insert and return the batch
      - This is a server action used by the admin UI

2. Create /app/api/cron/batches/route.ts:
   - Accept GET requests only
   - Verify Authorization header: `Bearer ${process.env.CRON_SECRET}`
   - Return 401 if missing or wrong
   - Call processExpiredBatches()
   - Return JSON: { ok: true, confirmed: N, failed: N, timestamp: ISO string }
   - Wrap in try/catch, return 500 with error message on failure
   - Log the result to console (Vercel captures this in function logs)

3. Create lib/actions/orders.ts with a stub for later phases:
   - Export an empty/stub `createOrderAction` server action
   - Export a `getOrderStatus` function that fetches an order by ID with full relations
   - These will be completed in Phase 3

4. Write unit-testable pure functions in lib/utils.ts:
   - formatPrice(cents: number): string → "€51.00"
   - formatDeadline(deadline: Date): string → "3 days left" or "Closes May 8"
   - getBatchStatusLabel(status: string, orderCount: number, minQuantity: number): string
     → "Confirmed", "Failed", "3 of 5 minimum — 2 more needed", "Minimum reached!"
   - isBatchOpen(batch: { status: string; deadline: Date }): boolean

### What NOT to do
- Do not call real Stripe APIs yet — use stubs/placeholders
- Do not build any UI yet
- Do not use setTimeout or setInterval — Vercel Cron handles scheduling
- Do not add optimistic locking or complex concurrency handling (not needed at this volume)

### Definition of done
- lib/actions/batches.ts exports all four functions with correct TypeScript types
- /api/cron/batches responds correctly to authorized and unauthorized requests
- processExpiredBatches() correctly identifies open+expired batches and transitions them
- checkAndProcessBatch() correctly triggers confirmation when count >= minQuantity
- lib/utils.ts exports all four utility functions
- No TypeScript errors in the affected files
```

---

## PHASE 3 PROMPT

```text
You are a senior full-stack engineer helping me build a pre-order webshop called HCC Shop.

## Project context
HCC Shop is a pre-order webshop for a cycling community (Hombres Cycling Community).
Full architecture is documented in PROJECT_PLAN.md in the repo root.
Phases 0–2 are complete: project is set up, database schema and queries exist,
batch domain logic (confirmBatch, failBatch, processExpiredBatches) exists with Stripe stubs.

## Your task for this phase: Stripe integration (Phase 3)

Wire up Stripe end-to-end: PaymentIntent creation, client-side confirmation,
order persistence after confirmation, capture/cancel, and webhook handling.
Replace all Stripe stubs from Phase 2 with real Stripe calls.

### Stripe rules (from PROJECT_PLAN.md)
- PaymentIntents use capture_method: 'manual' — authorizes only, does not charge
- Save order to DB only AFTER the PaymentIntent status is 'requires_capture'
  (i.e. only after client-side Stripe.js confirmation succeeds)
- Check MOQ immediately after saving the order — call checkAndProcessBatch()
- Webhook handles payment failure edge cases only

### Tasks to complete

1. Create lib/stripe.ts:
   - Server-side Stripe instance: `new Stripe(process.env.STRIPE_SECRET_KEY!, { apiVersion: '2024-12-18.acacia' })`
   - Export `stripe` singleton
   - Export `STRIPE_PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY!`
   - Throw at import time if STRIPE_SECRET_KEY is missing

2. Replace stubs in lib/actions/batches.ts:
   - capturePaymentIntent(piId): call stripe.paymentIntents.capture(piId)
   - cancelPaymentIntent(piId): call stripe.paymentIntents.cancel(piId)
   Both functions should throw if the Stripe call returns an error.

3. Complete lib/actions/orders.ts with these server actions:

   a) initializeOrder(batchId: string): Promise<{ clientSecret: string; paymentIntentId: string }>
      - Fetch the batch. Throw if not 'open' or deadline passed.
      - Call stripe.paymentIntents.create({
          amount: batch.price,
          currency: 'eur',
          capture_method: 'manual',
          metadata: { batchId, batchSize: batch.size }
        })
      - Return { clientSecret: pi.client_secret, paymentIntentId: pi.id }
      - Do NOT save anything to DB at this point

   b) confirmOrder(input: { paymentIntentId, customerName, customerEmail, batchId }): Promise<{ orderId: string }>
      - Fetch the PaymentIntent from Stripe: stripe.paymentIntents.retrieve(paymentIntentId)
      - Throw if status is not 'requires_capture' (payment was not actually authorized)
      - Check if an order with this stripe_payment_intent_id already exists — if yes, return its id (idempotent)
      - Insert the order into DB with status 'authorized'
      - Call checkAndProcessBatch(batchId) — this may immediately capture if MOQ is reached
      - Return { orderId: order.id }
      This is called server-side from the order confirmation page, not from the browser.

   c) getOrderWithDetails(orderId: string): returns order joined with batch, variant, product
      Use the query helper from lib/db/queries.ts.

4. Create /app/api/webhooks/stripe/route.ts:
   - Accept POST requests only
   - Read raw body (do not let Next.js parse it — use request.text())
   - Verify Stripe signature: stripe.webhooks.constructEvent(body, sig, STRIPE_WEBHOOK_SECRET)
   - Return 400 if signature fails
   - Handle these events:
     - payment_intent.payment_failed:
       Find order by stripe_payment_intent_id, set status = 'failed'. If not found, log and return 200.
     - payment_intent.canceled:
       Find order by stripe_payment_intent_id, set status = 'cancelled'. If not found, log and return 200.
   - Return 200 for all other event types (Stripe requires a 200 response)
   - All errors must return appropriate status codes, not throw unhandled exceptions

5. Create app/order/new/page.tsx as a client component (mark with 'use client'):
   - Accept searchParams: { batchId: string }
   - On mount: call initializeOrder(batchId) via a fetch/action to get clientSecret
   - Wrap with <Elements stripe={stripePromise} options={{ clientSecret }}>
   - Render a form: customer name input, customer email input, <PaymentElement />, submit button
   - On submit: call stripe.confirmPayment({
       elements,
       confirmParams: { return_url: `${window.location.origin}/order/confirm` }
     })
   - Show error messages from Stripe inline (not toast)

6. Create app/order/confirm/page.tsx as a Server Component:
   - Read searchParams: payment_intent, payment_intent_client_secret, redirect_status
   - If redirect_status !== 'succeeded': show error state with a retry link
   - Also read customerName and customerEmail from searchParams
     (set these as hidden inputs in the form, they will be passed via return_url)
   - Call confirmOrder({ paymentIntentId: payment_intent, customerName, customerEmail, batchId })
   - Redirect to /order/[id] on success

   Note: passing customer name/email via return_url query params is acceptable for MVP.
   The confirmOrder action validates the PI with Stripe before saving anything.

7. Create app/order/[id]/page.tsx as a Server Component:
   - Fetch order with details using getOrderWithDetails(id)
   - Show: order ID, product name, variant, size, customer name, amount
   - Show order status with appropriate messaging:
     - authorized: "Your pre-order is confirmed. Payment will be collected when the batch reaches minimum."
     - captured: "Payment collected. Your order is going to production."
     - cancelled: "This batch did not reach minimum. Your payment authorization has been released."
     - failed: "There was an issue with your payment. No charge was made."
   - Show the BatchProgress component for the relevant batch

### What NOT to do
- Do not use Stripe Checkout (use Payment Element only)
- Do not store raw card details anywhere
- Do not capture payment synchronously at order time
- Do not skip signature verification on the webhook

### Definition of done
- initializeOrder creates a Stripe PI with capture_method: manual
- confirmOrder only saves to DB after verifying PI status = requires_capture
- confirmOrder calls checkAndProcessBatch after saving
- capturePaymentIntent and cancelPaymentIntent make real Stripe API calls
- Webhook handles payment_intent.payment_failed and payment_intent.canceled
- A test order flow works end-to-end with Stripe test card 4242 4242 4242 4242
- No TypeScript errors
```

---

## PHASE 4 PROMPT

```text
You are a senior full-stack engineer helping me build a pre-order webshop called HCC Shop.

## Project context
HCC Shop is a pre-order webshop for a cycling community (Hombres Cycling Community).
Full architecture is documented in PROJECT_PLAN.md in the repo root.
Phases 0–3 are complete: project setup, database, domain logic, and Stripe integration are done.
Server actions for orders and batches exist. Pages exist as stubs.

## Your task for this phase: Frontend pages (Phase 4)

Build all functional pages. Focus on correctness and data wiring.
Design polish comes in Phase 5 — use minimal Tailwind for layout only.

### Pages to build

1. app/page.tsx — Product grid (Server Component)
   - Call getProducts() to fetch all products with their variants
   - For each variant, query open batches (status = 'open', deadline in future)
   - Only show products that have at least one open batch
   - Render a ProductCard per variant
   - ProductCard shows: product name, variant name, sizes with open batches,
     smallest available price, a "View product" link to /products/[slug]

2. app/products/[slug]/page.tsx — Product detail (Server Component)
   - Call getProductBySlug(slug) — throw notFound() if null
   - Show product name, description
   - Render variant tabs (if multiple variants)
   - For the selected variant (default: first), show a size grid
   - Each size shows: size label, price, batch status (open/confirmed/failed),
     order count vs minimum, deadline countdown
   - Open sizes have a "Pre-order" button linking to /order/new?batchId=[id]
   - Confirmed/failed sizes are non-clickable with status badge
   - Use the BatchProgress component here

3. app/order/new/page.tsx — Order form
   Already built in Phase 3. Verify it renders correctly here.
   Add: show product + variant + size + price summary above the form.
   Fetch batch details (getBatchById) server-side, pass to client component.

4. app/order/confirm/page.tsx — Order confirmation handler
   Already built in Phase 3. Verify redirect works correctly.

5. app/order/[id]/page.tsx — Order status page
   Already built in Phase 3. Add: link back to the product page.

6. Admin pages (all Server Components with admin layout auth gate):

   a) app/admin/layout.tsx
      - Check for a cookie `admin_token` that matches ADMIN_PASSWORD env var
      - If missing or wrong, redirect to /admin/login
      - Wrap children in a simple sidebar layout with nav links:
        Dashboard · Batches · Orders

   b) app/admin/login/page.tsx (Client Component)
      - Simple form: password input + submit
      - On submit: POST to /api/admin/auth (create this route)
      - /api/admin/auth: verify password, set httpOnly cookie `admin_token`, redirect to /admin

   c) app/admin/page.tsx — Dashboard
      - Total open batches
      - Total authorized (pending) amount in EUR
      - Total captured amount in EUR
      - Count of orders by status (table or list)

   d) app/admin/batches/page.tsx — Batch list
      - Table: product, variant, size, price, deadline, status, orders (N / min_qty), actions
      - Actions for open batches: "Confirm" button, "Fail" button
        Both call server actions (confirmBatch, failBatch) and revalidate the page
      - Filter tabs: All / Open / Confirmed / Failed
      - Link to /admin/batches/[id] for each row

   e) app/admin/batches/new/page.tsx — Create batch (Client Component with server action)
      - Select product (dropdown populated from DB)
      - Select variant (filtered by selected product, populated from DB)
      - Select size (static list: 3XS 2XS XS S M L XL 2XL 3XL 4XL)
      - Price input (in EUR, convert to cents on submit)
      - Deadline date+time picker (warn if > 6 days from now)
      - Submit calls createBatch server action
      - On success, redirect to /admin/batches

   f) app/admin/batches/[id]/page.tsx — Batch detail
      - Batch info: product, variant, size, price, deadline, status, min_quantity
      - BatchProgress component
      - Table of all orders in this batch: name, email, amount, status, created_at
      - Confirm / Fail buttons if status = open

   g) app/admin/orders/page.tsx — All orders
      - Table: order ID (truncated), customer name, email, product+variant+size, amount, status, date
      - Filter by status (tabs)
      - Sort by created_at desc

7. Create components/shop/BatchProgress.tsx:
   - Props: { orderCount: number, minQuantity: number, status: string, deadline: Date }
   - Renders: a progress bar + a label
   - Progress bar fills to (orderCount / minQuantity) * 100%, capped at 100%
   - Label: "5 of 5 — Confirmed!" / "3 of 5 minimum — 2 more needed" / "Failed — Minimum not reached"
   - Color: green when confirmed, red when failed, accent (salmon) when open

8. Create components/shop/SizePicker.tsx:
   - Props: { batches: BatchWithCount[] }
   - Renders size buttons — enabled if open, disabled if confirmed/failed
   - Shows a status dot per size
   - Clicking an open size links to /order/new?batchId=[id]

9. Create an /api/admin/auth/route.ts for the admin login form.

### What NOT to do
- Do not add complex animations or heavy UI in this phase
- Do not add pagination yet (volumes are low)
- Do not add email sending
- Do not add image upload UI (images are seeded or manually set in DB for now)

### Definition of done
- All pages render without errors using real database data
- Product grid shows open batches only
- Size picker correctly shows open/closed states
- Admin can create a batch, see order counts, and manually confirm/fail a batch
- Admin login flow works (cookie set, redirect to /admin, protected routes work)
- BatchProgress component renders correctly for all three states
```

---

## PHASE 5 PROMPT

```text
You are a senior full-stack engineer helping me build a pre-order webshop called HCC Shop.

## Project context
HCC Shop is a pre-order webshop for a cycling community (Hombres Cycling Community).
Full architecture is documented in PROJECT_PLAN.md in the repo root.
Phases 0–4 are complete: all pages are functional and wired to real data.

## Your task for this phase: Design & styling pass (Phase 5)

Apply the HCC brand consistently across all shop-facing pages (not admin).
The admin UI can remain functional/minimal — that is fine.

## Design direction (from HCC lookbook)

### Color palette (configure in Tailwind / CSS variables)
Background (base):   #0a0a0a  (near-black)
Surface:             #141414  (cards, panels)
Surface elevated:    #1e1e1e  (hover states, table rows)
Border:              #2a2a2a  (dividers, card borders)
Text primary:        #f5f5f5  (headlines, body)
Text muted:          #888888  (labels, metadata, secondary info)
Accent:              #e8a0a0  (salmon/pink — CTAs, progress bar fill, highlights)
Accent hover:        #d48080  (button hover)
Confirmed green:     #4ade80  (confirmed batch badge + progress)
Failed red:          #f87171  (failed batch badge + progress)

Configure these as Tailwind CSS custom colors in tailwind.config.ts and as CSS variables
in globals.css so shadcn/ui components inherit them correctly.

### Typography
- Font: Geist Sans (already included in Next.js 15 default) — use it
- Page headings: font-bold tracking-widest uppercase (editorial lookbook feel)
- Product names in hero/card: add asterisks in the display label: *THE ORIGINAL*
  (this is only a display convention — do not store asterisks in the database)
- Subtext/metadata: text-muted, text-sm, tracking-wide uppercase
- Prices: font-mono or tabular-nums, so digits align

### UI patterns
- All shop pages: dark background (#0a0a0a), no white pages
- Cards: Surface background (#141414), border (#2a2a2a), no heavy shadows
- Hover states: lift card slightly with Surface elevated (#1e1e1e) background change
- Buttons (primary): salmon accent background, near-black text, uppercase, tracking-wide
- Buttons (secondary/ghost): transparent with border, accent text color on hover
- Progress bar: thin (h-1.5 or h-2), rounded-full, accent fill on open, green on confirmed, red on failed
- Status badges: small, uppercase, color-coded: open=accent, confirmed=green, failed=red
- Images: full-bleed where possible (hero on product page), with subtle overlay for text contrast

### Pages to restyle

1. app/layout.tsx
   - Set background to #0a0a0a globally
   - Add a minimal header: HCC logo text (////HCC in the brand font style) + nav link "Shop"
   - No footer for MVP

2. app/page.tsx (product grid)
   - Full-width layout with padding
   - Section heading: "CURRENT PRE-ORDERS" in uppercase, bold, wide tracking
   - ProductCard: dark surface card, product name bold/uppercase, variant name muted,
     show open size count, accent price, CTA button in salmon

3. app/products/[slug]/page.tsx (product detail)
   - Product name as large uppercase heading
   - Variant name in muted text below
   - If images exist: show one full-bleed image at top (or left column on desktop)
   - Size grid: pills/buttons, accent border when selected, muted when unavailable
   - BatchProgress: prominent below each size, with deadline countdown
   - CTA: "Pre-order this size" — large salmon button, full width on mobile

4. app/order/new/page.tsx (order form)
   - Show a summary card at top: product, variant, size, price — dark surface card
   - Form on dark background, labels uppercase muted
   - Stripe Payment Element — pass appearance object to match dark theme:
     { theme: 'night', variables: { colorPrimary: '#e8a0a0' } }
   - Submit button: full-width salmon, uppercase "Authorize Pre-order"
   - Small note below button: "Your card will not be charged until the batch is confirmed."

5. app/order/[id]/page.tsx (order status)
   - Center the content, max-w-lg
   - Large status icon (lucide): CheckCircle (captured), Clock (authorized), XCircle (cancelled/failed)
   - Status heading in appropriate color
   - Order details in a dark surface card
   - BatchProgress component below

6. components/shop/BatchProgress.tsx
   - Label: "N of M minimum" in text-muted, small, uppercase
   - Progress bar: thin, rounded, with smooth fill
   - Deadline: "Closes in X days" in text-muted
   - On confirmed: "✓ Confirmed — going to production" in green
   - On failed: "✗ Batch failed — authorization released" in red

7. components/shop/ProductCard.tsx
   - Aspect-ratio image area (placeholder gradient if no image)
   - Dark overlay at bottom for text
   - Product name + variant + open size count
   - Price + CTA on hover or always visible

### What NOT to do
- Do not restyle admin pages
- Do not add animations beyond simple Tailwind transitions (transition-colors, transition-opacity)
- Do not add a custom font that requires a paid license
- Do not add a hero banner or marketing copy — keep it community/direct

### Definition of done
- All shop pages have the dark theme applied
- Color palette and CSS variables are configured in Tailwind and globals.css
- Accent (salmon) color is used consistently for CTAs and progress
- Stripe Payment Element has the dark night theme applied
- BatchProgress component is clearly readable in all three states
- Pages are responsive (mobile-first, single column on mobile, 2-3 cols on desktop)
- No white backgrounds appear on any shop page
- Admin pages are untouched
```

---

## PHASE 6 PROMPT

```text
You are a senior full-stack engineer helping me build a pre-order webshop called HCC Shop.

## Project context
HCC Shop is a pre-order webshop for a cycling community (Hombres Cycling Community).
Full architecture is documented in PROJECT_PLAN.md in the repo root.
Phases 0–5 are complete: the app is fully functional and styled.

## Your task for this phase: Hardening & deployment (Phase 6)

Make the app production-ready. No new features — only correctness, safety, and deployment.

### Tasks to complete

1. Environment validation at startup
   Create lib/env.ts that validates all required environment variables at module load time.
   Throw a descriptive error if any are missing. Import this file in app/layout.tsx so it
   fails fast at startup rather than at runtime per-request.
   Required vars: DATABASE_URL, STRIPE_SECRET_KEY, NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY,
   STRIPE_WEBHOOK_SECRET, CRON_SECRET, ADMIN_PASSWORD

2. Error boundaries
   - Create app/error.tsx — global error boundary for unexpected errors
     Show a minimal dark-themed error page: "Something went wrong." with a "Try again" button.
   - Create app/not-found.tsx — 404 page
     Show "Page not found." with a link back to the shop.
   - Wrap the cron endpoint and webhook endpoint in try/catch — they already should be,
     but verify both return JSON error responses and never return HTML error pages.

3. Input validation
   Add Zod validation to all server actions that accept user input:
   - createBatch: validate variantId is UUID, size is in allowed list, price > 0,
     deadline is a valid future date within 6 days
   - confirmOrder: validate paymentIntentId matches Stripe PI format (pi_...),
     customerName is non-empty string, customerEmail is valid email format, batchId is UUID
   - Admin login: validate password is a non-empty string
   Return typed validation errors to the form (not thrown exceptions) so the UI can display them.

4. Rate limiting on order creation
   Implement simple in-memory rate limiting on the initializeOrder action:
   - Max 3 PaymentIntent creations per email address per hour
   - Store in a Map<email, { count, resetAt }> — this resets on server restart which is fine for MVP
   - Return a clear error if limit exceeded: "Too many requests. Please try again later."
   Note: Vercel functions are stateless — this only protects against abuse within a single
   function instance. Real rate limiting requires a persistent store — acceptable for MVP volumes.

5. Idempotency review
   - confirmOrder is already idempotent (checks if order exists before inserting) — verify this.
   - confirmBatch: wrap in a check — if batch.status is already 'confirmed', return early.
   - failBatch: wrap in a check — if batch.status is already 'failed', return early.
   - Webhook handler: each event should be safe to process twice. Verify all handlers are idempotent.

6. Admin security hardening
   - The admin password cookie must be httpOnly, sameSite: 'strict', secure: true (in production)
   - Add a logout route: GET /api/admin/logout clears the cookie and redirects to /admin/login
   - Add a logout button in the admin layout
   - The CRON_SECRET must be checked with a constant-time comparison to prevent timing attacks.
     Use crypto.timingSafeEqual() instead of ===

7. Stripe test-mode verification
   Before switching to live mode, run through this checklist manually:
   a. Place a pre-order using test card 4242 4242 4242 4242
   b. Verify order appears in admin with status 'authorized'
   c. Verify Stripe Dashboard shows PI with status 'requires_capture'
   d. Place 4 more orders on the same batch — verify 5th order triggers capture
   e. Verify all 5 orders show status 'captured' in admin
   f. Verify Stripe Dashboard shows all 5 PIs as 'succeeded'
   g. Create a batch with a deadline 2 minutes in the future, place 1 order, wait for cron
      (or call /api/cron/batches manually with the CRON_SECRET) — verify cancellation
   h. Test the 3DS flow using Stripe test card 4000 0025 0000 3155
   i. Test a payment failure using Stripe test card 4000 0000 0000 9995
   j. Verify webhook receives and handles payment_intent.payment_failed

8. Vercel deployment
   a. Create a Vercel project linked to the GitHub repo
   b. Set all environment variables in Vercel dashboard (Settings → Environment Variables):
      - Set STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET to LIVE values (not test)
      - Set NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY to the live publishable key
      - Set DATABASE_URL to the Supabase production connection string
      - Set CRON_SECRET and ADMIN_PASSWORD to strong random strings
   c. Deploy: git push to main triggers Vercel deploy
   d. After deploy: run the migration against production Supabase:
      DATABASE_URL=[prod_url] npx drizzle-kit migrate
   e. Run the seed script against production:
      DATABASE_URL=[prod_url] npx tsx scripts/seed.ts
   f. Register the Stripe webhook in the Stripe Dashboard:
      URL: https://[your-domain].vercel.app/api/webhooks/stripe
      Events: payment_intent.payment_failed, payment_intent.canceled
      Copy the signing secret to STRIPE_WEBHOOK_SECRET in Vercel

9. Final checks
   - Verify vercel.json cron is active (Vercel Dashboard → Cron Jobs tab)
   - Verify /api/cron/batches returns 401 without CRON_SECRET
   - Verify /api/cron/batches returns 200 with correct CRON_SECRET
   - Verify /admin redirects to /admin/login when not authenticated
   - Verify product page shows live data from production Supabase
   - Place one real pre-order on production with a real card
   - Confirm the authorization appears in Stripe Dashboard as 'requires_capture'

### What NOT to do
- Do not add new features in this phase
- Do not add email sending infrastructure
- Do not add logging services (console.log captured by Vercel is sufficient for MVP)
- Do not add a staging environment (Vercel preview deployments serve as staging)

### Definition of done
- All required env vars are validated at startup
- Server actions validate user input with Zod
- error.tsx and not-found.tsx exist and match the dark theme
- Webhook and cron endpoints are idempotent
- Admin cookie is httpOnly, secure in production
- CRON_SECRET comparison uses timing-safe comparison
- Full test checklist (item 7 above) has been run and passed
- App is deployed to Vercel and accessible at the production URL
- Stripe webhook is registered and receiving events
- Production Supabase has the schema migrated and seed data loaded
```

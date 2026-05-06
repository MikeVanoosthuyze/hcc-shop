# HCC Shop — Design Context

> Reference this file at the start of any phase that touches UI or styling.
> All visual decisions must stay consistent with these rules across every phase.

---

## The lookbook is inspiration, not content

HCC has a lookbook PDF (Lookbook_HombresCC-compressed.pdf) for the 2025 collection.

**What to take from the lookbook:**
- Visual tone and aesthetic feel
- Brand colors (black, white, grey, salmon pink)
- Editorial, community-driven atmosphere
- High-contrast photography style
- Minimal text, bold typography

**What NOT to take from the lookbook:**
- Product names, prices, descriptions (do not hardcode — they come from the database)
- Photography (do not reference or embed lookbook images)
- SKU or size data (comes from the database, not the PDF)
- Copy or marketing text (write neutral placeholder copy instead)

---

## Brand personality

HCC is a **cycling community**, not a brand store. The tone is:
- Direct and honest ("This batch needs 3 more orders")
- Community-first, not sales-first
- Confident and minimal — no marketing fluff
- Editorial and visual — let the product and imagery speak

Apply this tone to all UI copy: buttons, labels, status messages, empty states.

---

## Color palette

Configure these as Tailwind custom colors AND as CSS variables in `globals.css`
so shadcn/ui components inherit them correctly.

| Role | CSS variable | Hex | Usage |
|---|---|---|---|
| Background | `--background` | `#0a0a0a` | Page background (near-black) |
| Surface | `--surface` | `#141414` | Cards, panels, form areas |
| Surface elevated | `--surface-elevated` | `#1e1e1e` | Hover states, table row hover |
| Border | `--border` | `#2a2a2a` | Card borders, dividers, inputs |
| Text primary | `--foreground` | `#f5f5f5` | Headlines, body text |
| Text muted | `--muted-foreground` | `#888888` | Labels, metadata, secondary info |
| Accent | `--accent` | `#e8a0a0` | CTAs, progress fill, highlights |
| Accent hover | `--accent-hover` | `#d48080` | Button hover, active states |
| Confirmed | `--confirmed` | `#4ade80` | Confirmed batch status |
| Failed | `--failed` | `#f87171` | Failed batch status |

**The dark background is non-negotiable for shop pages.**
Admin pages can use a slightly lighter surface as their base, but must not be white.

---

## Typography

### Scale and style
- **Display headings** (page titles, section titles): `font-bold tracking-widest uppercase`
- **Product names** (cards, detail pages): `font-bold uppercase tracking-wide`
- **Labels and metadata**: `text-sm uppercase tracking-wide text-muted`
- **Body text**: regular weight, normal tracking, `text-foreground`
- **Prices**: `font-mono` or `tabular-nums` so digits align

### Font
Use Geist Sans (Next.js 15 default, already included). No additional font installation needed.

### The asterisk convention
In the lookbook, product display names appear as `*THE ORIGINAL*` — this is a display formatting
convention only. In code, apply this only in specific editorial display labels where it fits
(e.g. a featured card header). **Never store asterisks in the database.**

---

## Layout rules

### Dark first
All shop-facing pages start from `bg-[#0a0a0a]`. Cards use `bg-[#141414]`.
Do not introduce white backgrounds anywhere in the shop.

### Spacing
- Consistent section padding: `px-4 md:px-8 lg:px-12` with max-width container
- Card padding: `p-4` or `p-6`
- Generous vertical whitespace between sections — use `py-12` or `py-16` for major sections

### Grid
- Mobile: single column
- Tablet (md): 2 columns for product grids
- Desktop (lg): 3 columns for product grids
- Order and confirmation pages: centered, `max-w-lg mx-auto`

### Cards
- Background: `bg-[#141414]`
- Border: `border border-[#2a2a2a]`
- Rounded: `rounded-xl`
- No heavy box shadows — use border instead
- Hover: transition to `bg-[#1e1e1e]`

---

## Component patterns

### Buttons

**Primary (CTA):**
```
bg-[#e8a0a0] hover:bg-[#d48080] text-[#0a0a0a]
font-bold uppercase tracking-wide rounded-lg
```
Use for: "Pre-order", "Authorize Pre-order", primary actions.

**Secondary / Ghost:**
```
border border-[#2a2a2a] text-[#f5f5f5]
hover:border-[#e8a0a0] hover:text-[#e8a0a0]
uppercase tracking-wide rounded-lg
```
Use for: "View product", "Back", secondary navigation.

**Destructive (admin only):**
Standard shadcn destructive variant — this only appears in admin, not in the shop.

### Badges / Status indicators

| Status | Style |
|---|---|
| `open` | Accent background or accent border + text |
| `confirmed` | `bg-[#4ade80]/20 text-[#4ade80]` |
| `failed` | `bg-[#f87171]/20 text-[#f87171]` |
| `authorized` | Muted style, neutral |
| `captured` | Confirmed green style |
| `cancelled` | Failed red style |

### Progress bar (BatchProgress)

The `BatchProgress` component is the most important trust element on the site.
It must be visually clear and prominent.

Structure:
```
[label: "3 of 5 minimum"]              [deadline: "Closes in 4 days"]
[======-------]                        (progress bar)
[status text below]
```

- Bar height: `h-1.5` or `h-2`, `rounded-full`
- Fill: accent (`#e8a0a0`) when open, confirmed green when confirmed, failed red when failed
- Track: `bg-[#2a2a2a]`
- Always visible — do not hide it even when confirmed or failed

### Forms

- Label: uppercase, small, muted, tracking-wide
- Input: `bg-[#141414] border-[#2a2a2a] text-[#f5f5f5] focus:border-[#e8a0a0]`
- Error messages: small red text below the field
- Submit button: full-width primary CTA style

### Stripe Payment Element

Always apply the dark theme to match the shop:
```typescript
{
  theme: 'night',
  variables: {
    colorPrimary: '#e8a0a0',
    colorBackground: '#141414',
    colorText: '#f5f5f5',
    colorDanger: '#f87171',
    borderRadius: '8px',
  }
}
```

---

## Images

- Product images are stored in Supabase Storage
- Display with `aspect-ratio: 3/4` (portrait, suits cycling apparel)
- If no image is available, show a dark gradient placeholder: `bg-gradient-to-br from-[#1e1e1e] to-[#0a0a0a]`
- Full-bleed images on product detail pages (no white gutters)
- On cards: image fills the top portion, text overlays the bottom

---

## UI do's and don'ts

### Do
- Use generous whitespace — minimal decoration lets content breathe
- Use uppercase tracking for all labels and headings
- Make batch progress visible and prominent on every product-related page
- Use salmon accent consistently for all primary interactive elements
- Keep status communication honest and simple ("2 more orders needed")

### Don't
- Don't use white backgrounds on any shop page
- Don't add gradients or decorative elements not derived from the brand
- Don't use blue (shadcn default accent) — replace all default accents with salmon
- Don't add loading skeletons, complex animations, or micro-interactions in MVP
- Don't add emoji to UI (use lucide-react icons instead)
- Don't use marketing copy ("Shop now!", "Limited time!") — keep it community-direct

---

## Admin UI

The admin is a functional tool, not a branded experience. Rules:
- Can use a slightly lighter background (`#111111`) as its base
- No salmon accent needed — standard shadcn colors are fine in admin
- Table-heavy layout is expected and acceptable
- Density is preferred over spacing — admins want to see more data at once
- Status badges must still follow the same color conventions as the shop

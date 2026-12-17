# Zoom Dental: build plan

## Context
The owner spends his time hand-entering $75-200 consumable orders and sending invoices instead of selling. The current WordPress/WooCommerce site doesn't fix that: purchasing doesn't fully work, listings are outdated, and most products have no photo.

What I found on zoomdental.net:
- 126 products. About 20 are the same zirconia disc (Aconia) listed once per shade, each with block-height options. In the new site this is **one product with shade and height options**.
- Equipment is inconsistent: some machines are info pages only, others can be added to the cart (a $7,400 printer, a $19,000 mill). There is no demo booking.
- "Tools" and "imes-icore" overlap almost entirely, and brands are mixed in with categories.

**Outcome of this step:** a new site, built from scratch in Node.js, that runs on your computer. It has a storefront, working cart, demo booking and an owner admin, all saving to a real database. No outside services are connected.

### Decisions made
- Rentals are left out.
- Each machine has a "can be bought online" switch in the admin, off by default.
- Light, clinical look.
- Guest checkout only. Customer records are still kept, so accounts can come later.

## Do we need a database and other services?
**Database: yes, now.** Products, stock, carts, bookings and site text all need to be saved and edited. We use Postgres from day one, running locally with nothing to sign up for.

| Service | When | Notes |
|---|---|---|
| Hosted Postgres + Node hosting | Launch | About $25-45/month on a host like Render |
| Email (Resend) | Phase 2 | Order and demo confirmations. Free up to 3,000/month, 100/day |
| Authorize.net Accept Hosted | Phase 3 | Cards and ACH on their hosted form, so card data never touches our site. ACH (eCheck) needs separate approval |
| FedEx REST API | Phase 4 | Live rates. Needs weights and box sizes for every product |
| QuickBooks Online | Phase 5 | Sales and stock sync. Inventory needs the Plus plan or higher, or a $40/month add-on |
| Texts (Twilio) | Optional | Needs business verification first. Start with email only |
| Crypto | Skip for now | Not among Authorize.net's listed methods; needs a second provider (BitPay, about 2% + $0.25) |

## Tech
- Next.js 16 (App Router) and TypeScript: one Node.js app for the storefront and admin.
- Postgres with Drizzle. Locally, `npm run dev` starts PGlite (Postgres in an npm package) behind a local socket as the **only** process touching the data folder, because two processes can corrupt it. The app uses the normal Postgres driver, so going live means changing `DATABASE_URL`.
- Tailwind CSS for styling, Motion for animation, Zod for validation, Vitest and Playwright for tests.
- Location: `~/Projects/zoom-dental`, as a local git repo with a commit per stage. Nothing is pushed or deployed.

## Storefront
| Page | What it does |
|---|---|
| Home `/` | Large equipment hero, glass card carousel of featured items, shop-by-category, reorder-friendly consumables row, Miami pickup note |
| Equipment `/equipment`, `/equipment/[category]`, `/equipment/[slug]` | Scanners, mills, 3D printers, furnaces. Description, highlights, specs, brochure slot, sticky **Book a demo** button; add to cart only if switched on |
| Shop `/shop`, `/shop/[slug]` | Search, filters for category, brand and stock, and sorting. Option pickers for shade and height. Quick add from the grid |
| Cart (drawer and `/cart`) | Change quantities, remove items, choose free Miami pickup or shipping ("calculated at checkout"), subtotal. **Checkout button is visible but not connected**; it says online checkout is coming soon |
| Book a demo `/demo` | Pick machine(s), then a date and open time, then practice details and address, then a confirmation page |
| Contact `/contact` | Address, hours, phone |

Header: the four equipment categories, then Shop, a Book a demo button and the cart.

## Admin (`/admin`, behind a login)
Uses the same fonts, components and motion as the storefront. Plain wording, one main action per screen, a clear "Saved" message, and undo or confirmation for anything destructive.

- **Today:** new demo requests, low stock, open carts, recent orders. Each links to the place to fix it.
- **Products:** list with inline price and stock edits; full editor for options, photos, specs, "show price", "can be bought online", and hide/show.
- **Inventory:** one fast table for counts. Every change logs who, when and why.
- **Demos:** calendar and list; confirm, reschedule, complete or cancel. Weekly availability and blocked days.
- **Carts:** view open carts, change quantities, remove items.
- **Orders:** sample orders with separate payment and fulfillment status. Includes "Mark wire received", which works locally without a bank connection.
- **Site content:** hero, announcement bar, featured carousel, contact details, hours, pickup text, with a preview link.

## Look and motion
- Off-white background, near-black text, and one blue taken from the Zoom logo. Red and green only for errors and stock status.
- One distinctive typeface with clear size contrast, left-aligned layouts and thin divider lines.
- Avoiding the usual AI look: no gradients, pill-badge rows, emoji icons, centered "three cards" sections, made-up stats or testimonials.
- **Glass only where something floats over content:** header, carousel cards, cart drawer, and sticky demo bar. It uses blur, an edge highlight and a soft shadow, with bent-light refraction added in Chrome and Edge only. Safari and Firefox get the blur version. Data tables stay solid.
- Motion: spring-based carousel with drag, keyboard and buttons; product image carrying into its detail page; cart drawer and count feedback; light scroll reveals. Only position and opacity animate, and everything respects the reduced-motion setting.
- Placeholder names, prices and simple neutral product drawings, so nothing from the old site is copied.

## Database design
Built so later phases add to it rather than change it:
- `products` (type: equipment or consumable), `variants`, `categories`, `brands`, `product_images`. **SKU, price, stock, weight and dimensions live on the variant**, because QuickBooks and FedEx both need them there.
- `inventory_movements`: a log behind every stock change. Our store owns sellable stock; QuickBooks will be the accounting record.
- `carts`, `cart_items`: saved on the server with a random cookie ID, so the admin can see them.
- `customers`, `orders`, `order_items` (name and price copied at sale time), `payments`. Order, payment and fulfillment statuses are separate, since an ACH payment can bounce after shipping.
- `demo_bookings`, `demo_booking_products`, `demo_availability`, `demo_blocks`: Miami time, and the database blocks double booking.
- `site_content`, `admin_users`, `admin_sessions`, `external_mappings` (future QuickBooks IDs).
- All money is stored in whole cents.

## Key files
- `PLAN.md`, `README.md`
- `src/db/schema.ts`, `src/db/seed.ts`, `scripts/dev.ts`
- `src/lib/{cart,inventory,bookings,auth,content}.ts`: all business rules; pages and server actions call these
- `src/lib/providers/{payment,shipping,email,accounting}.ts`: interfaces with local stand-ins, the plug-in points for later phases
- `src/components/ui/*` (shared by both sides, including `Glass` and `Carousel`), `src/app/(store)/*`, `src/app/admin/*`

## Build order
- [x] 1. Plan written into the project
- [x] 2. Foundation: app setup, database, sample data, design tokens, shared components, home page look
- [ ] 3. Storefront: home, equipment, shop, cart
- [ ] 4. Demo booking
- [ ] 5. Admin: login, products, inventory, demos, carts, orders, site content
- [ ] 6. Polish: mobile, accessibility, empty and error states, code and design review

Later phases, each started on request:
- [ ] Real product import (CSV)
- [ ] Email confirmations
- [ ] Authorize.net cards and ACH, connected checkout
- [ ] FedEx live rates
- [ ] QuickBooks Online sync
- [ ] Launch, with redirects from the old URLs

## How we'll check it
- Unit tests: cart totals, stock limits, stock log, booking slots and double booking, admin access rules.
- Browser tests:
  - Choose options, add to cart, change quantity, reload, and the cart is still there.
  - Book a demo; it appears in the admin, and that time is no longer offered.
  - Change a price, stock count and hero text in the admin; the storefront updates.
  - Turn on "can be bought online" for a machine; its add to cart button appears.
  - Admin pages **and** admin actions are refused when logged out.
- Screenshots at phone, tablet and desktop widths, in Chrome and Safari's engine, with reduced motion on and off.
- Type check, lint and production build all pass, and a fresh install works by following `README.md`.

## Questions for the owner (none block this step)
1. Which QuickBooks Online plan is he on, and does it track inventory today?
2. Is eCheck/ACH approved on his Authorize.net account, and what are its limits?
3. Should ACH orders ship right away or after funds clear? Clearing takes about 7 business days, and payments can bounce later.
4. Does he have a FedEx account number, and what box sizes does he ship in? Are any liquids or resins classed as hazardous?
5. How does he handle sales tax and tax-exempt customers? His accountant should confirm.
6. Who does the demos, on which days, and how far will they travel?
7. Can his father's product list include SKU, options, price, stock, weight and dimensions?

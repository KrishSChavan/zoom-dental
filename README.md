# Zoom Dental

Storefront, demo booking and owner admin, built with Next.js and Postgres. The plan and what comes next are in [PLAN.md](PLAN.md).

## Run it

You need Node.js 22 or newer.

```bash
npm install
npm run dev
```

- Site: http://localhost:3000
- Admin: http://localhost:3000/admin

The first run creates a local database, fills it with sample data, and writes `.env.local` with an admin email and a random password. Open that file to find your login.

All products, prices, people and orders are invented samples.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Runs the site and its local database |
| `npm run reset` | Same, but first **erases local data** and starts with fresh samples |
| `npm run build`, then `npm start` | Runs the faster production version |
| `npm test` | Tests the business rules |
| `npm run test:e2e` | Tests the site in a browser, using its own temporary database |
| `npm run typecheck`, `npm run lint` | Checks the code |
| `npm run db:generate` | Creates a migration after editing `src/db/schema.ts` |

Stop the site with Ctrl+C before starting it again. The local database allows one copy at a time.

## Where things are

- `src/lib`: the rules for carts, stock, bookings, orders and sign-in
- `src/lib/providers`: where payment, FedEx, email and QuickBooks will plug in
- `src/db`: database tables and sample data
- `src/app/(store)`: public pages
- `src/app/admin`: owner pages
- `src/components/ui`: shared buttons, fields, glass and carousel
- `.data`: the local database and uploaded photos (not in git)

## Not connected yet

Checkout, card and ACH payments, FedEx rates, tax, emails and QuickBooks. The Check out button says so, and no page sends anything outside this computer.

## Going live later

In the host's settings, set `DATABASE_URL` to a hosted Postgres database, plus `ADMIN_EMAIL` and `ADMIN_PASSWORD` for the owner login. Then run `npm run build` and `npm start`. The first start creates the tables, the login and the categories, with no sample data. Uploaded photos are stored on disk, so the host needs a permanent disk or file storage. Search engines are blocked in `src/app/layout.tsx` until launch.

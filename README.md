# Trufynd — know the ad before you pay

**A unified Pakistani property and car search with an explainable fraud-check on every listing.**

Trufynd pulls live ads from **Zameen**, **PakWheels** and **OLX**, gives each listing a
0–100 trust score, and shows the evidence behind the score before a buyer sends money
or travels to a site visit.

<p align="center">
  <img src="docs/screenshots/home.jpg" alt="Trufynd home page" width="100%" />
</p>

<p align="center">
  <a href="docs/screenshots/search.jpg"><img src="docs/screenshots/search.jpg" alt="Search results" width="49%" /></a>
  <a href="docs/screenshots/listing.jpg"><img src="docs/screenshots/listing.jpg" alt="Listing trust report" width="49%" /></a>
</p>

<p align="center">
  <a href="docs/screenshots/trust.jpg"><img src="docs/screenshots/trust.jpg" alt="Trust scoring guide" width="32%" /></a>
  <a href="docs/screenshots/watchlist.jpg"><img src="docs/screenshots/watchlist.jpg" alt="Watchlist" width="32%" /></a>
  <a href="docs/screenshots/mobile-listing.jpg"><img src="docs/screenshots/mobile-listing.jpg" alt="Mobile listing" width="20%" /></a>
</p>

---

## What this repository contains

This is the **full web product** for the Trufynd FYP:

| Area | What is built |
|---|---|
| **Unified search** | One query across Zameen property (sale + rent), PakWheels cars and OLX, with category, city, price, bedrooms, source and trust-band filters |
| **Natural-language search** | “3 bed house in F-8 under 5 crore” is parsed into real filters on the server and shown as chips |
| **Voice search** | Browser speech recognition fills the query and runs the search |
| **Trust report** | Five weighted checks with points, reasons, evidence chips, a band word and a colour |
| **Listing detail** | Gallery, specs, price per sqft, seller trust, masked phones, price observations, map and similar listings |
| **Watchlist + alerts** | Save a listing, detect price changes on the next read, receive price/report/band alerts |
| **Buyer reports** | One report per buyer per listing, reasons and comment, score recalculated immediately |
| **Seller verification** | Six-digit OTP (hashed, five-minute expiry, three attempts), verified badge, +15 seller points |
| **Accounts** | Register, login, logout, hashed passwords, httpOnly cookie sessions |
| **Trust guide** | A public explainer for the five checks, bands, fairness rules and FAQ |
| **Responsive UI** | Designed for 360 px phones through wide desktop, with accessible word + colour bands |

The implementation follows the SRDS in `Trufynd_SRDS_Final.docx` (TFR-001 … TFR-040,
NFR-001 … NFR-018).

---

## Design

The visual direction is a **natural editorial trust layer**, not another marketplace clone.
Olive green, oatmeal and clay, a display serif for the editorial voice, and a clear semantic
palette for Safe / Caution / High risk.

- **Olive** `#4A5638` — a natural, leafy primary that feels grown rather than corporate.
- **Oat** `#F2EEE2` — warmth and readability; like unbleached paper, not a bank dashboard.
- **Clay** `#D89A6E` / `#8E4F31` — sun-baked terracotta for verified marks, accents and the one action that needs attention.
- **Sage** `#DDE4CE` — positive surfaces and selected states.
- **Semantic bands** — Safe `#4C7A4B`, Caution `#B07C2C`, High risk `#B1503E`, each paired with a word and icon so colour is never the only signal.
- **Fraunces + Manrope** — an editorial serif for headlines and prices, a geometric sans for dense UI text.

The previous forest-and-gold theme is preserved on the `theme/forest-v1` branch and in
`docs/themes/forest-v1/`. Read the full rationale, contrast checks and Mobbin references in
[`docs/DESIGN.md`](docs/DESIGN.md).

---

## Trust score

| Check | Weight | What it looks at |
|---|---:|---|
| Photo check | 30 | Number of photos, whether a gallery exists, source gallery availability |
| Price check | 25 | Price vs. the median for the same category, city and size |
| Text check | 20 | Scam phrases, advance-payment language, Roman Urdu normalisation (`gari` / `gaari` / `ghari`) |
| Seller check | 15 | Matched seller trust, agency, marketplace verification, phone presence |
| Buyer reports | 10 | Open reports; each open report removes 2.5 points |

```text
score = photos + price + text + seller + reports      // each part stored with its reason
safe  = score >= 70
caution = 40..69
high  = score < 40
```

The bulk score is computed **inside Postgres** for all ~70k listings (fast, one transaction),
and recalculated for a single listing after a report or a seller verification. Factors and
evidence are stored as JSONB, so the UI never re-derives an opinion.

---

## Architecture

```text
                 ┌──────────────────────────────────────────────┐
  Zameen API ───▶│  daily collectors (Cloudflare containers)    │
  PakWheels  ───▶│  Python / Playwright                         │──┐
  OLX        ───▶│                                              │  │
                 └──────────────────────────────────────────────┘  │
                                                                   ▼
                                                    ┌─────────────────────────┐
                                                    │ PostgreSQL 16           │
                                                    │ public: scraped ads     │
                                                    │ trufynd: users, scores, │
                                                    │ watchlist, alerts,      │
                                                    │ reports, verification   │
                                                    └────────────┬────────────┘
                                                                 │  parameterised SQL
                                      ┌──────────────────────────▼──────────────────────────┐
                                      │ Express API (Node 20)                               │
                                      │ /api/listings · /api/home · /api/auth · /api/alerts │
                                      │ /api/watchlist · /api/reports · /api/verify         │
                                      └──────────────────────────┬──────────────────────────┘
                                                                 │  JSON over HTTPS
                                      ┌──────────────────────────▼──────────────────────────┐
                                      │ React 18 + TypeScript + Vite + Tailwind             │
                                      │ Home · Search · Listing · Watchlist · Alerts ·      │
                                      │ Verify · Trust guide · Auth                          │
                                      └─────────────────────────────────────────────────────┘
```

### Database notes

The `zameen-db` connection exposed through MCP is **read-only**. The app
therefore reads the scraped `public` tables and writes its own state into a separate
**`trufynd` schema** on the same Postgres instance, using a normal pooled `pg` connection:

- `trufynd.listings` — a materialised index of the three sources (refreshed daily)
- `trufynd.listing_scores` — score, band and factor JSONB per listing
- `trufynd.users`, `watchlist`, `alerts`, `reports`, `verifications`
- `trufynd.app_cache` — small JSON cache for home/meta payloads

No scraped table is modified by the web app.

---

## Run it locally

### 1. Requirements

- Node.js **20+**
- A PostgreSQL 16 database with the scraped `zameen_ads_sale`, `zameen_ads_rent`,
  `ads`, `ad_images`, `ad_phones`, `sources`, `sellers`, `seller_trust_latest` tables
- The Trufynd scraper database reachable (the FYP tunnel runs on `127.0.0.1:15432`)

### 2. Install

```bash
git clone https://github.com/hammadqazi1027/trufynd.git
cd trufynd
npm run install:all
```

### 3. Configure

```bash
cp server/.env.example server/.env
# edit server/.env
```

```env
PORT=4000
DATABASE_URL=postgresql://USER:PASSWORD@127.0.0.1:15432/zameen
JWT_SECRET=replace-with-a-long-random-string
WEB_ORIGIN=http://localhost:5173
NODE_ENV=development
```

### 4. Build the index and scores

```bash
npm run setup
```

`setup` runs three steps:

1. `migrate` — creates the `trufynd` schema, tables, indexes and the demo account
2. `refresh` — copies the current active ads into `trufynd.listings` (~30 s)
3. `seed:scores` — scores every listing inside Postgres (~3–4 min) and warms caches

Re-run `npm run refresh && npm run seed:scores -- --skip-score` after a new scrape.

### 5. Develop

```bash
npm run dev
```

- Web: http://localhost:5173
- API: http://localhost:4000/api/health

Vite proxies `/api` to the API server, so cookies and sessions work without CORS pain.

### 6. Production

```bash
npm run build     # builds the React app into web/dist
npm start         # Express serves the API + the built SPA on :4000
```

### Demo account

```
email:    demo@trufynd.pk
password: Trufynd@123
```

The demo account has a watchlist, alerts and buyer reports already seeded. Its phone is
pre-verified so the seller-verification screen opens in the “verified” state. To test the
OTP flow on a fresh account, the dev response includes `devCode` (there is no SMS gateway
in the FYP demo).

---

## API overview

| Method | Route | Purpose |
|---|---|---|
| `GET` | `/api/home` | Cached stats, featured picks and risky examples |
| `GET` | `/api/meta` | Cities, categories, sources, bands, price stats |
| `GET` | `/api/parse?q=` | Turn a sentence into filters and chips |
| `GET` | `/api/listings` | Search + filters + pagination |
| `GET` | `/api/listings/:uid` | Full trust report, seller, similar, history |
| `POST` | `/api/auth/register` · `/login` · `/logout` | Session management |
| `GET` | `/api/auth/me` | Current user or `null` |
| `GET/POST/DELETE` | `/api/watchlist` · `/api/watchlist/:uid` | Saved listings |
| `GET` | `/api/alerts` | Alerts feed and unread count |
| `PATCH/POST` | `/api/alerts/:id/read` · `/api/alerts/read-all` | Read state |
| `POST` | `/api/listings/:uid/report` | Report a listing and recalculate |
| `POST` | `/api/verify/start` · `/api/verify/confirm` | Seller OTP |
| `GET` | `/api/verify/status` | Verification state |

Listing IDs are prefixed by source: `z-sale-123`, `z-rent-123`, `ads-123`.

---

## Security & privacy choices

- Passwords: **bcrypt cost 12**, never logged or returned.
- Sessions: signed JWT in an **httpOnly, SameSite=Lax cookie** (7 days).
- SQL: parameterised queries only; search sort fields are whitelisted.
- OTP: **SHA-256 hash**, 5-minute expiry, 3 attempts, rate-limited.
- Phone numbers: stored on the server, **masked on the page** (`0321 ··· ··· 567`).
- Rate limits: auth, reports and verification endpoints.
- No payment data is ever collected. The product never removes or edits a marketplace ad.
- A report is an opinion, not proof. The page says the check is automatic and the seller can
  raise the score by verifying their phone.

---

## Known limitations / next steps

- **Zameen images are private.** The source `zameen-dev` S3 bucket returns 403 to everyone,
  so the UI uses deterministic, category-matched representative photos from Unsplash and
  says so on the listing. PakWheels and OLX photos are shown directly.
- Duplicate-photo detection in this build uses gallery signals; wiring the pHash/CLIP worker
  from the scraper stack into `listing_scores` is the next step.
- The alert engine detects a changed price when the watchlist is read. A production cron
  would scan all saved listings every few minutes and email the buyer.
- There is no admin moderation screen yet; `reports.status` is ready for it.
- SMS is simulated in the FYP demo (the code is returned in the UI/toast only in development).

---

## FYP context

**Trufynd: Agentic AI Fraud Detection and Unified Search**  
Asar Safdar (FA23-BCS-069) · Qazi Hammad Ur Rehman (FA23-BCS-066)  
Supervised by Dr. Javaria Umbreen  
COMSATS University Islamabad, Wah Campus · 2026

The trust score is an automatic information tool. It is not a guarantee, not an accusation,
and not a substitute for inspecting the property or car in person.

Representative photography: [Unsplash](https://unsplash.com) (free to use under the Unsplash License).

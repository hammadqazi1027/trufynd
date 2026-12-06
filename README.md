# Trufynd — know the ad before you pay

**A unified Pakistani property and car search with an explainable fraud-check on every listing.**

Trufynd pulls live ads from **Zameen**, **PakWheels** and **OLX**, gives each listing a
0–100 trust score, and shows the evidence behind the score before a buyer sends money
or travels to a site visit.

> **Live demo:** https://trufynd-frontend.vercel.app  
> **Frontend repo:** https://github.com/hammadqazi1027/trufynd-frontend  
> **Spring Boot repo:** https://github.com/hammadqazi1027/trufynd-backend  
> Pushing to the frontend deploys to Vercel. Pushing to the backend deploys to the EC2 host
> through GitHub Actions and Docker. The API is served through a Cloudflare quick tunnel
> because the EC2 security group only exposes SSH/Postgres.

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
| **Ask Trufynd chat box** | A floating conversational search assistant that understands a full sentence, shows the parsed filters and returns scored listings |
| **Voice search** | Browser speech recognition fills the query and runs the search |
| **Spring Boot backend** | Java 21 / Spring Boot 3 API with JDBC, JWT cookies, BCrypt, rate limiting and admin ETL endpoints |
| **Trust report** | Five weighted checks with points, reasons, evidence chips, a band word and a colour |
| **Listing detail** | Gallery, specs, price per sqft, seller trust, masked phones, price observations, map and similar listings |
| **Watchlist + alerts** | Save a listing, detect price changes on the next read, receive price/report/band alerts |
| **Buyer reports** | One report per buyer per listing, reasons and comment, score recalculated immediately |
| **Gmail verification** | Six-digit email code (hashed, 10-minute expiry, five attempts), verified badge, Gmail SMTP + dev-code fallback |
| **Accounts** | Register, login, logout, hashed passwords, httpOnly cookie sessions |
| **Trust guide** | A public explainer for the five checks, bands, fairness rules and FAQ |
| **Responsive UI** | Designed for 360 px phones through wide desktop, with accessible word + colour bands |

The implementation follows the SRDS in `Trufynd_SRDS_Final.docx` (TFR-001 … TFR-040,
NFR-001 … NFR-018).

---

## Design

The visual direction is a **modern trust product**, not another marketplace clone. Cobalt blue,
quiet white, and one signal-orange accent, with a contemporary sans-serif voice and a clear
semantic palette for Safe / Caution / High risk.

- **Cobalt** `#1D4ED8` — a confident, familiar trust colour used for primary actions and links.
- **Paper** `#F4F6F8` + **white** — calm, high-contrast surfaces that let listing photography do the work.
- **Signal orange** `#FB923C` / `#C2410C` — the one warm accent, used for verified marks and emphasis.
- **Semantic bands** — Safe `#16A34A`, Caution `#D97706`, High risk `#DC2626`, each paired with a word and icon so colour is never the only signal.
- **Sora + Inter** — a geometric display face for headlines and prices, and a highly legible UI face for filters, evidence and tables.

The two earlier themes are preserved on `theme/forest-v1` and `theme/olive-v2`, with token
snapshots in `docs/themes/`. Read the full rationale, contrast checks and Mobbin references in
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
                                      │ Spring Boot API (Java 21)                           │
                                      │ spring-api/ · JdbcTemplate · JWT · BCrypt           │
                                      │ /api/listings · /api/home · /api/auth · /api/alerts │
                                      │ /api/watchlist · /api/reports · /api/verify         │
                                      └──────────────────────────┬──────────────────────────┘
                                                                 │  JSON over HTTPS
                                      ┌──────────────────────────▼──────────────────────────┐
                                      │ React 18 + TypeScript + Vite + Tailwind             │
                                      │ Home · Search · Listing · Watchlist · Alerts ·      │
                                      │ Verify · Trust guide · Auth · Ask Trufynd chat      │
                                      └─────────────────────────────────────────────────────┘
```

### Database notes

The `zameen-db` connection exposed through MCP is **read-only**. The app
therefore reads the scraped `public` tables and writes its own state into a separate
**`trufynd` schema** on the same Postgres instance, using the **Spring Boot API**
(`spring-api/`, JdbcTemplate + HikariCP):

- `trufynd.listings` — a materialised index of the three sources (refreshed daily)
- `trufynd.listing_scores` — score, band and factor JSONB per listing
- `trufynd.users`, `watchlist`, `alerts`, `reports`, `verifications`
- `trufynd.app_cache` — small JSON cache for home/meta payloads

No scraped table is modified by the web app. The legacy Node API in `server/` is kept only
for the one-time data pipeline (`migrate`, `refresh`, `seed:scores`); the running backend is
**Spring Boot**.

---

## Backend — Spring Boot

The API is a real Spring Boot 3 / Java 21 service, not a Node server:

- **Spring Web MVC** controllers under `/api`
- **Spring JDBC + HikariCP** with parameterised SQL
- **JWT in an httpOnly cookie** for sessions
- **BCrypt** password hashing
- **Bean validation**, a global JSON error handler and an in-memory rate limiter
- **Admin ETL endpoints** — `POST /api/admin/refresh` and `POST /api/admin/score`, protected by `X-Admin-Token`
- `schema.sql` creates the `trufynd` schema on first boot
- Maven wrapper included (`spring-api/mvnw`)

```text
spring-api/src/main/java/pk/trufynd/api/
├── config/        CORS, password encoder, rate limiter, error handler
├── security/      JWT service, auth filter, request user
├── service/       listings, home/meta cache, watchlist, alerts, reports, verification, sellers
├── util/          category groups, fallback images, JSON helpers
└── web/           auth, listings, watchlist, alerts, reports, verify, sellers, admin, health
```

---

## Ask Trufynd — chat box

A floating **“Ask Trufynd”** assistant is available on every page. It is a **conversational
search** UI, not a live support agent:

- Type a full sentence such as “3 bed house in F-8 under 5 crore”
- It calls the Spring `/api/listings` parser and shows the interpreted chips
- It returns three scored listings and a link to the full search
- It works for guests; saving still requires an account

<p align="center">
  <a href="docs/screenshots/assistant.jpg"><img src="docs/screenshots/assistant.jpg" alt="Agent Trufynd full-page chat" width="58%" /></a>
  <a href="docs/screenshots/chat.jpg"><img src="docs/screenshots/chat.jpg" alt="Ask Trufynd floating chat box" width="39%" /></a>
</p>

---

## Run it locally

### 1. Requirements

- **Java 21** (Temurin or any JDK 21)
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

The Maven wrapper is committed, so Maven does not need to be installed globally.

### 3. Configure

```bash
cp spring-api/.env.example spring-api/.env
# edit spring-api/.env
```

```env
TRUEFYND_DB_URL=jdbc:postgresql://127.0.0.1:15432/zameen
TRUEFYND_DB_USER=zameen
TRUEFYND_DB_PASSWORD=your-password
TRUEFYND_JWT_SECRET=replace-with-a-long-random-string-at-least-32-chars
TRUEFYND_WEB_ORIGIN=http://localhost:5173
TRUEFYND_EXPOSE_OTP=true
TRUEFYND_ADMIN_TOKEN=dev-admin-token
```

The legacy Node ETL scripts also need `server/.env`:

```bash
cp server/.env.example server/.env
# edit server/.env with DATABASE_URL and JWT_SECRET
```

### 4. Build the data index and scores

```bash
npm run setup
```

`setup` runs the Node ETL pipeline:

1. `migrate` — creates the `trufynd` schema, tables, indexes and the demo account
2. `refresh` — copies the current active ads into `trufynd.listings` (~30 s)
3. `seed:scores` — scores every listing inside Postgres (~3–4 min) and warms caches

After a new scrape, run `npm run refresh && npm run seed:scores -- --skip-score`.

The same ETL is also available from Spring Boot once the app is running:

```bash
curl -X POST localhost:8080/api/admin/refresh -H "X-Admin-Token: dev-admin-token"
curl -X POST localhost:8080/api/admin/score   -H "X-Admin-Token: dev-admin-token"
```

### 5. Develop

```bash
npm run dev
```

- Web: http://localhost:5173
- Spring API: http://localhost:8080/api/health

`npm run dev` starts the Spring Boot API and Vite together. Vite proxies `/api` to
`localhost:8080`, so cookies and sessions work without CORS issues.

### 6. Production

```bash
npm run build          # React → web/dist
npm run build:spring   # Spring Boot jar → spring-api/target/
```

Serve `web/dist` with Nginx (or any static host) and run the Spring Boot jar:

```bash
java -jar spring-api/target/trufynd-api-1.0.0.jar
```

Point the web server's `/api` proxy at the Spring Boot port. The API and the SPA can also
share a host with Nginx doing the split.

### Demo account

```
email:    demo@trufynd.pk
password: Trufynd@123
```

The demo account has a watchlist, alerts and buyer reports already seeded. Its phone is
pre-verified so the seller-verification screen opens in the “verified” state. To test the
Gmail flow on a fresh account, configure Gmail SMTP in `spring-api/.env`; without SMTP credentials the
dev response includes `devCode` for the FYP demo.

---

## API overview

All routes are served by the **Spring Boot** service in `spring-api/`.

| Method | Route | Purpose |
|---|---|---|
| `GET` | `/api/health` | Spring + database health |
| `GET` | `/api/home` | Cached stats, featured picks and risky examples |
| `GET` | `/api/meta` | Cities, categories, sources, bands, price stats |
| `GET` | `/api/parse?q=` | Turn a sentence into filters and chips |
| `GET` | `/api/listings` | Search + filters + pagination |
| `GET` | `/api/listings/:uid` | Full trust report, seller and history |
| `GET` | `/api/listings/:uid/similar` | Similar listings (separate request) |
| `GET` | `/api/sellers/:id` | Seller profile and reviews |
| `POST` | `/api/auth/register` · `/login` · `/logout` | Session management |
| `GET` | `/api/auth/me` | Current user or `null` |
| `GET/POST/DELETE` | `/api/watchlist` · `/api/watchlist/:uid` | Saved listings |
| `GET` | `/api/alerts` | Alerts feed and unread count |
| `PATCH/POST` | `/api/alerts/:id/read` · `/api/alerts/read-all` | Read state |
| `GET` | `/api/reports` | The signed-in buyer's reports |
| `POST` | `/api/listings/:uid/report` | Report a listing and recalculate |
| `POST` | `/api/verify/email/start` · `/api/verify/email/confirm` | Gmail verification |
| `GET` | `/api/verify/email/status` | Email verification state |
| `POST` | `/api/admin/refresh` · `/api/admin/score` | Protected ETL endpoints (`X-Admin-Token`) |

Listing IDs are prefixed by source: `z-sale-123`, `z-rent-123`, `ads-123`.

---

## Security & privacy choices

- Passwords: **bcrypt cost 12**, never logged or returned.
- Sessions: signed JWT in an **httpOnly, SameSite=Lax cookie** (7 days).
- SQL: parameterised queries only; search sort fields are whitelisted.
- Email OTP: **SHA-256 hash**, 10-minute expiry, 5 attempts, rate-limited. Gmail SMTP credentials are configured on the backend; a dev code is returned only when they are absent.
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

import bcrypt from 'bcryptjs';
import { pool, query } from '../src/db.js';
import {
  CREATE_LISTINGS_TABLE,
  DROP_OLD_VIEW,
  ENABLE_TRGM,
  LISTINGS_INDEXES,
} from '../src/sql/listings.js';

const CORE_SCHEMA = `
CREATE SCHEMA IF NOT EXISTS trufynd;

CREATE TABLE IF NOT EXISTS trufynd.users (
  id            bigserial PRIMARY KEY,
  email         text NOT NULL,
  name          text NOT NULL,
  password_hash text NOT NULL,
  phone         text,
  phone_verified_at timestamptz,
  role          text NOT NULL DEFAULT 'buyer',
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS trufynd_users_email_uidx ON trufynd.users (lower(email));

CREATE TABLE IF NOT EXISTS trufynd.watchlist (
  id              bigserial PRIMARY KEY,
  user_id         bigint NOT NULL REFERENCES trufynd.users(id) ON DELETE CASCADE,
  listing_uid     text NOT NULL,
  listing_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  price_at_save   numeric,
  created_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, listing_uid)
);
CREATE INDEX IF NOT EXISTS trufynd_watchlist_user_idx ON trufynd.watchlist (user_id);

CREATE TABLE IF NOT EXISTS trufynd.alerts (
  id          bigserial PRIMARY KEY,
  user_id     bigint NOT NULL REFERENCES trufynd.users(id) ON DELETE CASCADE,
  listing_uid text,
  kind        text NOT NULL DEFAULT 'system',
  title       text NOT NULL,
  message     text NOT NULL,
  is_read     boolean NOT NULL DEFAULT false,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS trufynd_alerts_user_idx ON trufynd.alerts (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS trufynd.reports (
  id          bigserial PRIMARY KEY,
  user_id     bigint NOT NULL REFERENCES trufynd.users(id) ON DELETE CASCADE,
  listing_uid text NOT NULL,
  reason      text NOT NULL,
  comment     text,
  status      text NOT NULL DEFAULT 'open',
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, listing_uid)
);
CREATE INDEX IF NOT EXISTS trufynd_reports_listing_idx ON trufynd.reports (listing_uid, status);

CREATE TABLE IF NOT EXISTS trufynd.verifications (
  id          bigserial PRIMARY KEY,
  user_id     bigint NOT NULL REFERENCES trufynd.users(id) ON DELETE CASCADE,
  phone       text NOT NULL,
  code_hash   text NOT NULL,
  expires_at  timestamptz NOT NULL,
  attempts    integer NOT NULL DEFAULT 0,
  verified    boolean NOT NULL DEFAULT false,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS trufynd_verifications_user_idx ON trufynd.verifications (user_id, phone, created_at DESC);

CREATE TABLE IF NOT EXISTS trufynd.listing_scores (
  listing_uid text PRIMARY KEY,
  score       integer NOT NULL,
  band        text NOT NULL,
  factors     jsonb NOT NULL,
  version     text NOT NULL DEFAULT 'tf-1.0',
  computed_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS trufynd_scores_band_idx ON trufynd.listing_scores (band);
CREATE INDEX IF NOT EXISTS trufynd_scores_score_idx ON trufynd.listing_scores (score DESC);

CREATE TABLE IF NOT EXISTS trufynd.app_cache (
  key        text PRIMARY KEY,
  value      jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
`;

async function main() {
  console.log('[migrate] creating trufynd schema and tables…');
  await pool.query(CORE_SCHEMA);

  console.log('[migrate] preparing the materialised listings index…');
  await pool.query(DROP_OLD_VIEW);
  await pool.query(CREATE_LISTINGS_TABLE);
  try {
    await pool.query(ENABLE_TRGM);
  } catch (err) {
    console.warn('[migrate] pg_trgm unavailable, skipping trigram index:', err.message);
  }
  try {
    await pool.query(LISTINGS_INDEXES);
  } catch (err) {
    console.warn('[migrate] one index could not be created:', err.message);
  }

  const demoEmail = 'demo@trufynd.pk';
  const existing = await query('SELECT id FROM trufynd.users WHERE lower(email) = lower($1)', [demoEmail]);
  if (!existing.rows.length) {
    const hash = await bcrypt.hash('Trufynd@123', 12);
    await query(
      `INSERT INTO trufynd.users (email, name, password_hash, role, phone, phone_verified_at)
       VALUES ($1, $2, $3, 'buyer', '+92 300 0000000', now() - interval '2 days')`,
      [demoEmail, 'Hammad Qazi', hash],
    );
    console.log('[migrate] demo account created: demo@trufynd.pk / Trufynd@123');
  }

  const counts = await query(`
    SELECT (SELECT count(*)::int FROM trufynd.listings) AS listings,
           (SELECT count(*)::int FROM sellers) AS sellers,
           (SELECT count(*)::int FROM trufynd.listing_scores) AS scored
  `);
  console.log('[migrate] ready:', counts.rows[0]);
  console.log('[migrate] next: npm run refresh && npm run seed:scores');
}

main()
  .catch((err) => {
    console.error('[migrate] failed:', err);
    process.exitCode = 1;
  })
  .finally(() => pool.end());

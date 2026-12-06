CREATE SCHEMA IF NOT EXISTS trufynd;

CREATE TABLE IF NOT EXISTS trufynd.users (
  id            bigserial PRIMARY KEY,
  email         text NOT NULL,
  name          text NOT NULL,
  password_hash text NOT NULL,
  phone         text,
  phone_verified_at timestamptz,
  email_verified_at timestamptz,
  role          text NOT NULL DEFAULT 'buyer',
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS trufynd_users_email_uidx ON trufynd.users (lower(email));
ALTER TABLE trufynd.users ADD COLUMN IF NOT EXISTS email_verified_at timestamptz;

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

CREATE TABLE IF NOT EXISTS trufynd.email_verifications (
  id          bigserial PRIMARY KEY,
  user_id     bigint NOT NULL REFERENCES trufynd.users(id) ON DELETE CASCADE,
  email       text NOT NULL,
  code_hash   text NOT NULL,
  expires_at  timestamptz NOT NULL,
  attempts    integer NOT NULL DEFAULT 0,
  verified    boolean NOT NULL DEFAULT false,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS trufynd_email_verifications_idx ON trufynd.email_verifications (user_id, email, created_at DESC);

CREATE TABLE IF NOT EXISTS trufynd.admin_audit (
  id          bigserial PRIMARY KEY,
  action      text NOT NULL,
  actor       text,
  detail      text,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS trufynd.webhook_events (
  id          bigserial PRIMARY KEY,
  provider    text NOT NULL,
  payload     text,
  received_at timestamptz NOT NULL DEFAULT now()
);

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

CREATE TABLE IF NOT EXISTS trufynd.listings (
  uid               text PRIMARY KEY,
  source            text NOT NULL,
  source_label      text NOT NULL,
  source_ad_id      text,
  url               text,
  title             text NOT NULL,
  summary           text,
  description       text,
  price             numeric,
  purpose           text,
  category_slug     text,
  category_name     text,
  city              text,
  location          text,
  lat               double precision,
  lng               double precision,
  area              double precision,
  rooms             integer,
  baths             integer,
  images            jsonb NOT NULL DEFAULT '[]'::jsonb,
  image_count       integer NOT NULL DEFAULT 0,
  contact_name      text,
  agency_name       text,
  is_verified       boolean DEFAULT false,
  phones            jsonb NOT NULL DEFAULT '[]'::jsonb,
  first_seen        timestamptz,
  last_seen         timestamptz,
  attrs             jsonb NOT NULL DEFAULT '{}'::jsonb,
  source_created_at timestamptz,
  source_updated_at timestamptz,
  detail_fetched_at timestamptz
);
CREATE INDEX IF NOT EXISTS tf_listings_source_idx ON trufynd.listings (source);
CREATE INDEX IF NOT EXISTS tf_listings_purpose_idx ON trufynd.listings (purpose);
CREATE INDEX IF NOT EXISTS tf_listings_category_idx ON trufynd.listings (category_slug);
CREATE INDEX IF NOT EXISTS tf_listings_city_idx ON trufynd.listings (lower(city));
CREATE INDEX IF NOT EXISTS tf_listings_price_idx ON trufynd.listings (price);
CREATE INDEX IF NOT EXISTS tf_listings_last_seen_idx ON trufynd.listings (last_seen DESC);
CREATE INDEX IF NOT EXISTS tf_listings_image_count_idx ON trufynd.listings (image_count);
CREATE INDEX IF NOT EXISTS tf_listings_filters_idx ON trufynd.listings (purpose, category_slug, city, price);
CREATE INDEX IF NOT EXISTS tf_listings_similar_idx ON trufynd.listings (category_slug, price);

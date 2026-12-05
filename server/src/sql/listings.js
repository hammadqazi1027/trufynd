export const DROP_OLD_VIEW = `
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_views WHERE schemaname = 'trufynd' AND viewname = 'listings'
  ) THEN
    EXECUTE 'DROP VIEW trufynd.listings';
  END IF;
END $$;
`;

export const CREATE_LISTINGS_TABLE = `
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
`;

export const LISTINGS_INDEXES = `
CREATE INDEX IF NOT EXISTS tf_listings_source_idx ON trufynd.listings (source);
CREATE INDEX IF NOT EXISTS tf_listings_purpose_idx ON trufynd.listings (purpose);
CREATE INDEX IF NOT EXISTS tf_listings_category_idx ON trufynd.listings (category_slug);
CREATE INDEX IF NOT EXISTS tf_listings_city_idx ON trufynd.listings (lower(city));
CREATE INDEX IF NOT EXISTS tf_listings_price_idx ON trufynd.listings (price);
CREATE INDEX IF NOT EXISTS tf_listings_last_seen_idx ON trufynd.listings (last_seen DESC);
CREATE INDEX IF NOT EXISTS tf_listings_image_count_idx ON trufynd.listings (image_count);
CREATE INDEX IF NOT EXISTS tf_listings_filters_idx ON trufynd.listings (purpose, category_slug, city, price);
CREATE INDEX IF NOT EXISTS tf_listings_similar_idx ON trufynd.listings (category_slug, price);
CREATE INDEX IF NOT EXISTS tf_listings_source_filter_idx ON trufynd.listings (source, purpose, price);
CREATE INDEX IF NOT EXISTS tf_listings_title_trgm_idx ON trufynd.listings USING gin (title gin_trgm_ops);
`;

// pg_trgm may not be installed; the index statement is attempted in a savepoint.
export const ENABLE_TRGM = `CREATE EXTENSION IF NOT EXISTS pg_trgm;`;

export const REFRESH_LISTINGS = `
INSERT INTO trufynd.listings (
  uid, source, source_label, source_ad_id, url, title, summary, description,
  price, purpose, category_slug, category_name, city, location, lat, lng,
  area, rooms, baths, images, image_count, contact_name, agency_name,
  is_verified, phones, first_seen, last_seen, attrs,
  source_created_at, source_updated_at, detail_fetched_at
)
SELECT
  'z-sale-' || id,
  'zameen',
  'Zameen',
  source_ad_id,
  url,
  title,
  coalesce(nullif(short_description, ''), nullif(left(description, 700), ''), ''),
  left(description, 1600),
  price,
  'for-sale',
  category_slug,
  category_name,
  city,
  location_path,
  lat,
  lng,
  area,
  rooms,
  baths,
  coalesce(images, '[]'::jsonb),
  coalesce(jsonb_array_length(CASE WHEN jsonb_typeof(images) = 'array' THEN images END), 0),
  contact_name,
  agency->>'name',
  is_verified,
  coalesce(phones, '[]'::jsonb),
  first_seen,
  last_seen,
  coalesce(attrs, '{}'::jsonb),
  source_created_at,
  source_updated_at,
  detail_fetched_at
FROM zameen_ads_sale
WHERE is_active IS NOT FALSE

UNION ALL

SELECT
  'z-rent-' || id,
  'zameen',
  'Zameen',
  source_ad_id,
  url,
  title,
  coalesce(nullif(short_description, ''), nullif(left(description, 700), ''), ''),
  left(description, 1600),
  price,
  'for-rent',
  category_slug,
  category_name,
  city,
  location_path,
  lat,
  lng,
  area,
  rooms,
  baths,
  coalesce(images, '[]'::jsonb),
  coalesce(jsonb_array_length(CASE WHEN jsonb_typeof(images) = 'array' THEN images END), 0),
  contact_name,
  agency->>'name',
  is_verified,
  coalesce(phones, '[]'::jsonb),
  first_seen,
  last_seen,
  coalesce(attrs, '{}'::jsonb),
  source_created_at,
  source_updated_at,
  detail_fetched_at
FROM zameen_ads_rent
WHERE is_active IS NOT FALSE

UNION ALL

SELECT
  'ads-' || a.id,
  s.name,
  CASE s.name WHEN 'olx' THEN 'OLX' WHEN 'pakwheels' THEN 'PakWheels' ELSE initcap(s.name) END,
  a.source_ad_id,
  a.url,
  a.title,
  coalesce(nullif(a.short_description, ''), nullif(left(a.description, 700), ''), ''),
  left(a.description, 1600),
  a.price,
  a.purpose,
  a.category_slug,
  a.category_name,
  a.city,
  a.location_path,
  a.lat,
  a.lng,
  a.area,
  a.rooms,
  a.baths,
  coalesce(
    (SELECT jsonb_agg(jsonb_build_object('url', i.url, 'is_cover', i.is_cover) ORDER BY i.position)
     FROM ad_images i WHERE i.ad_id = a.id),
    '[]'::jsonb
  ),
  (SELECT count(*)::int FROM ad_images i WHERE i.ad_id = a.id),
  a.contact_name,
  NULL::text,
  a.is_verified,
  coalesce(
    (SELECT jsonb_agg(jsonb_build_object('kind', p.kind, 'number', p.number))
     FROM ad_phones p WHERE p.ad_id = a.id),
    '[]'::jsonb
  ),
  a.first_seen,
  a.last_seen,
  coalesce(a.attrs, '{}'::jsonb),
  a.source_created_at,
  a.source_updated_at,
  a.detail_fetched_at
FROM ads a
JOIN sources s ON s.id = a.source_id
WHERE a.state = 'active';
`;

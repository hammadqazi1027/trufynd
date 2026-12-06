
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

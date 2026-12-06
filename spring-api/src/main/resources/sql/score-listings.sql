
WITH
base AS (
  SELECT l.uid, l.title, l.summary,
         left(coalesce(l.title,'') || ' ' || coalesce(l.description,'') || ' ' || coalesce(l.summary,''), 1200) AS txt,
         l.price, l.purpose, l.category_slug, l.category_name, l.city, l.rooms,
         l.image_count, l.agency_name, l.contact_name, l.is_verified,
         coalesce(jsonb_array_length(l.phones), 0) AS phone_count,
         coalesce(l.attrs->>'make', l.attrs->>'brand', '') AS car_make,
         coalesce(l.attrs->>'year', '') AS car_year
  FROM trufynd.listings l
  WHERE l.price > 0
),
prop_stats AS (
  SELECT category_slug, lower(city) AS city, coalesce(rooms,0)::int AS rooms,
         percentile_cont(0.5) WITHIN GROUP (ORDER BY price) AS median,
         count(*)::int AS n
  FROM trufynd.listings
  WHERE price > 0 AND category_slug NOT IN ('used-cars','cars','vehicles')
  GROUP BY 1,2,3
  HAVING count(*) >= 3
),
car_stats AS (
  SELECT lower(coalesce(attrs->>'make', attrs->>'brand','')) AS make,
         coalesce(attrs->>'year','') AS year,
         percentile_cont(0.5) WITHIN GROUP (ORDER BY price) AS median,
         count(*)::int AS n
  FROM ads
  WHERE state = 'active' AND category_slug IN ('used-cars','cars','vehicles') AND price > 0
  GROUP BY 1,2
  HAVING count(*) >= 3
),
seller_map AS (
  SELECT lower(coalesce(nullif(s.agency_name,''), s.name)) AS key,
         max(st.score) AS trust_score,
         bool_or(s.is_verified) AS is_verified
  FROM sellers s
  LEFT JOIN seller_trust_latest st ON st.seller_id = s.id
  WHERE coalesce(nullif(s.agency_name,''), s.name) IS NOT NULL
  GROUP BY 1
),
report_counts AS (
  SELECT listing_uid, count(*)::int AS open_reports
  FROM trufynd.reports WHERE status = 'open' GROUP BY 1
),
text_scan AS (
  SELECT b.*,
         coalesce(t.risk, 0) AS text_risk,
         coalesce(t.hits, '{}'::text[]) AS hits,
         coalesce(t.roman, '{}'::text[]) AS roman
  FROM base b
  CROSS JOIN LATERAL (
    SELECT sum(w) FILTER (WHERE b.txt ~ ('\m' || term || '\M')) AS risk,
           array_agg(term) FILTER (WHERE b.txt ~ ('\m' || term || '\M')) AS hits,
           array_agg(term) FILTER (WHERE b.txt ~ ('\m' || term || '\M') AND kind = 'roman') AS roman
    FROM (VALUES
      ('advance payment', 5, 'high'),
      ('advance', 4, 'high'),
      ('token money', 4, 'high'),
      ('send money', 5, 'high'),
      ('bank transfer', 4, 'high'),
      ('easypaisa', 5, 'high'),
      ('jazzcash', 5, 'high'),
      ('western union', 5, 'high'),
      ('overseas', 4, 'high'),
      ('abroad', 3, 'high'),
      ('no visit', 4, 'high'),
      ('without visit', 4, 'high'),
      ('only whatsapp', 4, 'high'),
      ('whatsapp only', 4, 'high'),
      ('power of attorney', 3, 'high'),
      ('army officer', 3, 'high'),
      ('doctor abroad', 4, 'high'),
      ('booking amount', 4, 'high'),
      ('urgent sale', 2, 'medium'),
      ('urgent', 1, 'medium'),
      ('direct owner', 1, 'medium'),
      ('serious buyer', 1, 'medium'),
      ('first come first serve', 2, 'medium'),
      ('cash only', 2, 'medium'),
      ('no time wasters', 2, 'medium'),
      ('file', 1, 'medium'),
      ('allotment', 1, 'medium'),
      ('registry', 1, 'medium'),
      ('installments', 1, 'medium'),
      ('kiraya', 1, 'medium'),
      ('gari', 0, 'roman'),
      ('gaari', 0, 'roman'),
      ('ghari', 0, 'roman'),
      ('makan', 0, 'roman'),
      ('ghar', 0, 'roman'),
      ('zameen', 0, 'roman'),
      ('plot', 0, 'roman'),
      ('kiraya', 0, 'roman'),
      ('kharid', 0, 'roman'),
      ('bechna', 0, 'roman')
    ) v(term, w, kind)
  ) t
),
calc AS (
  SELECT ts.*,
         coalesce(p.median, c.median, 0) AS median,
         coalesce(p.n, c.n, 0) AS sample_size,
         sm.trust_score,
         sm.is_verified AS seller_verified,
         coalesce(rc.open_reports, 0) AS open_reports,

         CASE WHEN ts.image_count >= 6 THEN 29
              WHEN ts.image_count >= 4 THEN 25
              WHEN ts.image_count >= 2 THEN 18
              WHEN ts.image_count >= 1 THEN 10
              ELSE 0 END AS photos_points,

         CASE
           WHEN coalesce(p.median, c.median, 0) <= 0 THEN 16
           WHEN ts.price / coalesce(p.median, c.median) < 0.35 THEN 2
           WHEN ts.price / coalesce(p.median, c.median) < 0.55 THEN 8
           WHEN ts.price / coalesce(p.median, c.median) < 0.75 THEN 15
           WHEN ts.price / coalesce(p.median, c.median) <= 1.45 THEN 24
           WHEN ts.price / coalesce(p.median, c.median) <= 2.2 THEN 19
           ELSE 12 END AS price_points,

         greatest(0, 20 - least(20,
           ts.text_risk + CASE WHEN array_length(regexp_split_to_array(trim(ts.txt), '\s+'), 1) < 8 THEN 2 ELSE 0 END
         )) AS text_points,

         CASE WHEN sm.trust_score >= 70 THEN 15
              WHEN sm.trust_score >= 40 THEN 11
              WHEN coalesce(ts.agency_name,'') <> '' THEN 9
              WHEN ts.is_verified THEN 8
              WHEN ts.phone_count > 0 THEN 6
              ELSE 3 END AS seller_points,

         greatest(0, 10 - 2.5 * coalesce(rc.open_reports, 0)) AS report_points
  FROM text_scan ts
  LEFT JOIN prop_stats p
    ON p.category_slug = ts.category_slug
   AND p.city = lower(ts.city)
   AND p.rooms = coalesce(ts.rooms, 0)
  LEFT JOIN car_stats c
    ON ts.category_slug IN ('used-cars','cars','vehicles')
   AND c.make = lower(ts.car_make)
   AND c.year = ts.car_year
  LEFT JOIN seller_map sm
    ON sm.key = lower(coalesce(nullif(ts.agency_name,''), nullif(ts.contact_name,''), ''))
  LEFT JOIN report_counts rc ON rc.listing_uid = ts.uid
),
scored AS (
  SELECT *,
         round(photos_points + price_points + text_points + seller_points + report_points)::int AS total
  FROM calc
)
INSERT INTO trufynd.listing_scores (listing_uid, score, band, factors, version, computed_at)
SELECT
  uid,
  total,
  CASE WHEN total >= 70 THEN 'safe' WHEN total >= 40 THEN 'caution' ELSE 'high' END,
  jsonb_build_array(
    jsonb_build_object(
      'key','photos','label','Photo check','max',30,
      'points', round(photos_points, 1),
      'reason', CASE WHEN image_count >= 6 THEN 'A complete gallery with several angles reduces copy-paste risk.'
                     WHEN image_count >= 2 THEN 'Some photos are present, but the gallery is thin. Compare them with other ads.'
                     ELSE 'Very few or no photos. This is a common sign of a copied listing.' END,
      'evidence', jsonb_build_array(
        image_count || ' photo' || CASE WHEN image_count = 1 THEN '' ELSE 's' END || ' on the source listing',
        CASE WHEN image_count >= 4 THEN 'Full gallery available' ELSE 'Thin gallery' END
      ),
      'status', CASE WHEN photos_points/30.0 >= 0.72 THEN 'good' WHEN photos_points/30.0 >= 0.4 THEN 'warn' ELSE 'bad' END,
      'imageCount', image_count
    ),
    jsonb_build_object(
      'key','price','label','Price check','max',25,
      'points', round(price_points, 1),
      'reason', CASE
        WHEN median <= 0 THEN 'Not enough comparable listings to judge this price yet.'
        WHEN price / median < 0.35 THEN 'Asking price is ' || round(abs(1 - price/median) * 100) || '% below the typical price for this group — a classic bait signal.'
        WHEN price / median < 0.55 THEN 'Asking price is ' || round(abs(1 - price/median) * 100) || '% below the median for similar listings. Verify why.'
        WHEN price / median < 0.75 THEN 'Price is ' || round(abs(1 - price/median) * 100) || '% below the median. Could be a genuine deal, but inspect the evidence.'
        WHEN price / median <= 1.45 THEN 'Price sits inside the normal range for comparable listings.'
        WHEN price / median <= 2.2 THEN 'Price is ' || round((price/median - 1) * 100) || '% above the median. Unusual, but not a fraud signal on its own.'
        ELSE 'Price is ' || round((price/median - 1) * 100) || '% above the median. Check the size, location and seller claims.' END,
      'evidence', CASE WHEN median <= 0
        THEN '["Waiting for more comparables"]'::jsonb
        ELSE jsonb_build_array(
          'Listing: PKR ' || round(price)::text,
          'Median: PKR ' || round(median)::text,
          sample_size || ' comparables'
        ) END,
      'status', CASE WHEN price_points/25.0 >= 0.72 THEN 'good' WHEN price_points/25.0 >= 0.4 THEN 'warn' ELSE 'bad' END,
      'median', round(median)::bigint,
      'sampleSize', sample_size
    ),
    jsonb_build_object(
      'key','text','label','Text check','max',20,
      'points', round(text_points, 1),
      'reason', CASE WHEN coalesce(array_length(hits,1),0) >= 3 THEN 'Several phrases used in payment-fraud ads appear in this listing.'
                     WHEN coalesce(array_length(hits,1),0) > 0 THEN 'A few phrases deserve a second look before you contact the seller.'
                     ELSE 'No known scam phrases were found in the title or description.' END,
      'evidence', (CASE WHEN coalesce(array_length(hits,1),0) = 0
                        THEN '["No flagged phrases"]'::jsonb
                        ELSE to_jsonb(hits[1:6]) END)
                  || CASE WHEN coalesce(array_length(roman,1),0) > 0
                          THEN jsonb_build_array('Roman Urdu detected: ' || array_to_string(roman[1:3], ', '))
                          ELSE '[]'::jsonb END,
      'status', CASE WHEN text_points/20.0 >= 0.72 THEN 'good' WHEN text_points/20.0 >= 0.4 THEN 'warn' ELSE 'bad' END,
      'matches', to_jsonb(hits[1:8]),
      'romanUrdu', to_jsonb(roman[1:5])
    ),
    jsonb_build_object(
      'key','seller','label','Seller check','max',15,
      'points', round(seller_points, 1),
      'reason', CASE WHEN trust_score >= 70 THEN 'Seller profile has a strong, explainable trust history on the marketplace.'
                     WHEN trust_score >= 40 THEN 'Seller profile is established but has some gaps.'
                     WHEN coalesce(agency_name,'') <> '' THEN 'Ad is posted through a named agency, which makes the seller easier to trace.'
                     WHEN is_verified THEN 'Marketplace marks this seller as verified.'
                     WHEN phone_count > 0 THEN 'A contact number is present, but no matching marketplace seller profile was found.'
                     ELSE 'No seller profile could be matched. Treat an unknown seller with extra care.' END,
      'evidence', (CASE WHEN trust_score IS NOT NULL THEN jsonb_build_array('Matched seller trust: ' || round(trust_score) || '/100') ELSE '[]'::jsonb END)
                  || (CASE WHEN coalesce(agency_name,'') <> '' THEN jsonb_build_array('Agency: ' || agency_name) ELSE '[]'::jsonb END)
                  || (CASE WHEN coalesce(contact_name,'') <> '' THEN jsonb_build_array('Contact: ' || contact_name) ELSE '[]'::jsonb END)
                  || (CASE WHEN jsonb_array_length(jsonb_build_array(1)) > 0 THEN jsonb_build_array(phone_count || ' phone number(s) on file') ELSE '[]'::jsonb END),
      'status', CASE WHEN seller_points/15.0 >= 0.72 THEN 'good' WHEN seller_points/15.0 >= 0.4 THEN 'warn' ELSE 'bad' END,
      'trustScore', round(trust_score)::int
    ),
    jsonb_build_object(
      'key','reports','label','Buyer reports','max',10,
      'points', round(report_points, 1),
      'reason', CASE WHEN open_reports = 0 THEN 'No open buyer reports on this listing.'
                     ELSE open_reports || ' open buyer report' || CASE WHEN open_reports = 1 THEN '' ELSE 's' END || '. Reports lower the score until reviewed.' END,
      'evidence', jsonb_build_array(CASE WHEN open_reports = 0 THEN 'Clean report history' ELSE open_reports || ' open report(s)' END),
      'status', CASE WHEN report_points/10.0 >= 0.72 THEN 'good' WHEN report_points/10.0 >= 0.4 THEN 'warn' ELSE 'bad' END,
      'openReports', open_reports
    )
  ),
  'tf-1.0',
  now()
FROM scored
ON CONFLICT (listing_uid) DO UPDATE
SET score = EXCLUDED.score, band = EXCLUDED.band, factors = EXCLUDED.factors,
    version = EXCLUDED.version, computed_at = now();

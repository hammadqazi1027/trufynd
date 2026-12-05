import { many, one, query } from '../db.js';
import { CATEGORY_GROUPS, categoryGroup } from '../utils/categories.js';
import { resolveImages } from '../utils/images.js';
import { buildScore, bandFor } from '../services/scoring.js';

const BAND_LABEL = { safe: 'Safe', caution: 'Caution', high: 'High risk' };
const BAND_TONE = { safe: 'safe', caution: 'caution', high: 'high' };

export function stripHtml(value = '') {
  return String(value)
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

export function formatArea(area, group) {
  const a = Number(area);
  if (!a || a <= 0) return null;
  if (group === 'cars') return null;
  if (group === 'plots' || group === 'houses') {
    const marla = a / 25.2929;
    if (marla >= 20) {
      const kanal = marla / 20;
      return `${+kanal.toFixed(2)} Kanal`;
    }
    return `${+marla.toFixed(1)} Marla`;
  }
  return `${Math.round(a * 10.7639).toLocaleString('en-PK')} sqft`;
}

export function maskPhone(value = '') {
  const digits = String(value).replace(/\D/g, '');
  if (digits.length < 6) return 'Hidden';
  const local = digits.startsWith('92') ? `0${digits.slice(2)}` : digits;
  return `${local.slice(0, 4)} ··· ··· ${local.slice(-3)}`;
}

function parseImages(value) {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

function attrsOf(row) {
  if (!row.attrs) return {};
  if (typeof row.attrs === 'object') return row.attrs;
  try {
    return JSON.parse(row.attrs);
  } catch {
    return {};
  }
}

function carDetails(row, attrs) {
  return {
    make: attrs.make || attrs.brand || null,
    model: attrs.model || null,
    year: attrs.year || null,
    mileageKm: attrs.mileage_km || attrs.mileage || null,
    engineCc: attrs.engine_cc || attrs.engine || null,
    fuel: attrs.fuel_type || null,
    transmission: attrs.transmission || null,
    condition: attrs.condition || null,
  };
}

function factorList(raw) {
  if (Array.isArray(raw)) return raw;
  if (raw && Array.isArray(raw.factors)) return raw.factors;
  return [];
}

export function cardColumns(alias = 'l') {
  return `${alias}.uid, ${alias}.source, ${alias}.source_label, ${alias}.source_ad_id,
    ${alias}.url, ${alias}.title, ${alias}.summary, ${alias}.price, ${alias}.purpose,
    ${alias}.category_slug, ${alias}.category_name, ${alias}.city, ${alias}.location,
    ${alias}.lat, ${alias}.lng, ${alias}.area, ${alias}.rooms, ${alias}.baths,
    ${alias}.image_count, ${alias}.contact_name, ${alias}.agency_name,
    ${alias}.is_verified, ${alias}.first_seen, ${alias}.last_seen,
    coalesce(${alias}.images->0->>'url', '') AS cover_url,
    CASE WHEN ${alias}.category_slug IN ('used-cars','cars','vehicles')
      THEN jsonb_build_object(
        'make', ${alias}.attrs->'make', 'brand', ${alias}.attrs->'brand',
        'model', ${alias}.attrs->'model', 'year', ${alias}.attrs->'year',
        'mileage_km', ${alias}.attrs->'mileage_km', 'engine_cc', ${alias}.attrs->'engine_cc',
        'fuel_type', ${alias}.attrs->'fuel_type', 'transmission', ${alias}.attrs->'transmission'
      )
      ELSE '{}'::jsonb END AS car_attrs`;
}

function worstReason(factors, score = 50) {
  if (!factors.length) return 'Trust report is being prepared.';
  const sorted = [...factors].sort((a, b) => a.points / a.max - b.points / b.max);
  const worst = sorted[0];
  if (worst.status === 'bad' || worst.status === 'warn') return worst.reason;
  if (score >= 90) return 'Top-tier trust score — all five checks look healthy.';
  return 'All five checks passed. Still inspect in person before paying.';
}

export function mapListing(row, { detail = false } = {}) {
  const group = categoryGroup(row.category_slug, row.category_name);
  const attrs = row.car_attrs && Object.keys(row.car_attrs).length ? row.car_attrs : attrsOf(row);
  const rawImages = row.images
    ? parseImages(row.images)
    : row.cover_url
      ? [{ url: row.cover_url }]
      : [];
  const imageCount = Number(row.image_count ?? rawImages.length) || 0;
  const resolved = resolveImages({ ...row, images: rawImages, group }, { limit: detail ? 8 : 1 });
  const factors = factorList(row.factors);
  const score = row.score === null || row.score === undefined ? 50 : Number(row.score);
  const band = row.band || bandFor(score).key;
  const car = group === 'cars' ? carDetails(row, attrs) : null;
  const areaLabel = formatArea(row.area, group);
  const phones = parseImages(row.phones).map((p) => ({
    kind: p.kind || 'phone',
    masked: maskPhone(p.number),
  }));

  const specs = [];
  if (group === 'cars') {
    if (car?.year) specs.push({ label: 'Year', value: car.year });
    if (car?.mileageKm) specs.push({ label: 'Mileage', value: `${Number(car.mileageKm).toLocaleString('en-PK')} km` });
    if (car?.engineCc) specs.push({ label: 'Engine', value: `${car.engineCc} cc` });
    if (car?.fuel) specs.push({ label: 'Fuel', value: car.fuel });
    if (car?.transmission) specs.push({ label: 'Transmission', value: car.transmission });
  } else {
    if (row.rooms !== null && row.rooms !== undefined) specs.push({ label: 'Bedrooms', value: row.rooms });
    if (row.baths !== null && row.baths !== undefined) specs.push({ label: 'Bathrooms', value: row.baths });
    if (areaLabel) specs.push({ label: 'Area', value: areaLabel });
    if (row.category_name) specs.push({ label: 'Type', value: row.category_name });
  }

  return {
    uid: row.uid,
    source: row.source,
    sourceLabel: row.source_label,
    sourceAdId: row.source_ad_id,
    url: row.url,
    title: row.title,
    summary: stripHtml(row.summary || row.description || ''),
    description: detail ? stripHtml(row.description || row.summary || '') : undefined,
    price: Number(row.price) || 0,
    currency: 'PKR',
    purpose: row.purpose,
    categorySlug: row.category_slug,
    categoryName: row.category_name,
    group,
    groupLabel: CATEGORY_GROUPS[group]?.label || 'Property',
    city: row.city,
    location: row.location,
    lat: row.lat,
    lng: row.lng,
    area: row.area,
    areaLabel,
    rooms: row.rooms,
    baths: row.baths,
    specs,
    car,
    imageCount,
    representativeImages: resolved.representative,
    imageNote: resolved.note,
    images: resolved.images,
    cover: resolved.images[0],
    isVerified: row.is_verified,
    sellerName: row.contact_name || null,
    agencyName: row.agency_name || null,
    score,
    band,
    bandLabel: BAND_LABEL[band] || 'Caution',
    bandTone: BAND_TONE[band] || 'caution',
    factors,
    topReason: worstReason(factors, score),
    firstSeen: row.first_seen,
    lastSeen: row.last_seen,
    sourceCreatedAt: row.source_created_at,
    sourceUpdatedAt: row.source_updated_at,
    saved: row.saved || false,
    reported: row.reported || false,
    phones: detail ? phones : undefined,
  };
}

function groupSlugs(group) {
  if (!group || group === 'property') return null;
  const cfg = CATEGORY_GROUPS[group];
  return cfg ? cfg.slugs : null;
}

function buildFilters(params, startIndex = 1) {
  const where = [];
  const values = [];
  let i = startIndex;
  let qIndex = null;

  if (params.group && params.group !== 'all' && params.group !== 'property') {
    const slugs = groupSlugs(params.group);
    if (slugs) {
      where.push(`l.category_slug = ANY($${i})`);
      values.push(slugs);
      i += 1;
    }
  }
  if (params.purpose) {
    where.push(`l.purpose = $${i}`);
    values.push(params.purpose);
    i += 1;
  }
  if (params.city) {
    where.push(`lower(l.city) = lower($${i})`);
    values.push(params.city);
    i += 1;
  }
  if (params.q) {
    where.push(
      `(l.title ILIKE $${i} OR coalesce(l.summary,'') ILIKE $${i} OR coalesce(l.location,'') ILIKE $${i} OR coalesce(l.description,'') ILIKE $${i})`,
    );
    values.push(`%${params.q}%`);
    qIndex = i;
    i += 1;
  }
  if (params.minPrice) {
    where.push(`l.price >= $${i}`);
    values.push(params.minPrice);
    i += 1;
  }
  if (params.maxPrice) {
    where.push(`l.price <= $${i}`);
    values.push(params.maxPrice);
    i += 1;
  }
  if (params.beds) {
    where.push(`coalesce(l.rooms,0) >= $${i}`);
    values.push(params.beds);
    i += 1;
  }
  if (params.baths) {
    where.push(`coalesce(l.baths,0) >= $${i}`);
    values.push(params.baths);
    i += 1;
  }
  if (params.source) {
    where.push(`l.source = $${i}`);
    values.push(params.source);
    i += 1;
  }
  if (params.band) {
    where.push(`ls.band = $${i}`);
    values.push(params.band);
    i += 1;
  }
  if (params.minScore) {
    where.push(`ls.score >= $${i}`);
    values.push(params.minScore);
    i += 1;
  }
  if (params.hasImages) {
    where.push(`l.image_count > 0`);
  }

  return { clause: where.length ? `WHERE ${where.join(' AND ')}` : '', values, next: i, qIndex };
}

function orderBy(sort, params) {
  switch (sort) {
    case 'price_asc':
      return 'ORDER BY l.price ASC NULLS LAST, ls.score DESC NULLS LAST';
    case 'price_desc':
      return 'ORDER BY l.price DESC NULLS LAST';
    case 'newest':
      return 'ORDER BY l.last_seen DESC NULLS LAST';
    case 'trust':
      return 'ORDER BY ls.score DESC NULLS LAST, l.last_seen DESC';
    case 'risk':
      return 'ORDER BY ls.score ASC NULLS LAST, l.last_seen DESC';
    default:
      return params.q
        ? `ORDER BY CASE WHEN lower(l.title) LIKE lower($${params.qIndex}) THEN 0 ELSE 1 END, ls.score DESC NULLS LAST, l.last_seen DESC`
        : 'ORDER BY ls.score DESC NULLS LAST, l.last_seen DESC';
  }
}

export async function searchListings(rawParams = {}, userId = null) {
  const params = {
    page: Math.max(1, Number(rawParams.page) || 1),
    pageSize: Math.min(48, Math.max(1, Number(rawParams.pageSize) || 12)),
    q: String(rawParams.q || '').trim().slice(0, 120),
    group: rawParams.group || rawParams.kind || null,
    purpose: rawParams.purpose || null,
    city: rawParams.city || null,
    minPrice: Number(rawParams.minPrice) || null,
    maxPrice: Number(rawParams.maxPrice) || null,
    beds: Number(rawParams.beds) || null,
    baths: Number(rawParams.baths) || null,
    source: rawParams.source || null,
    band: rawParams.band || null,
    minScore: Number(rawParams.minScore) || null,
    hasImages: rawParams.hasImages === 'true' || rawParams.hasImages === true,
    sort: rawParams.sort || 'recommended',
  };

  const startIndex = userId ? 2 : 1;
  const { clause, values, qIndex } = buildFilters(params, startIndex);
  params.qIndex = qIndex;

  const userSelect = userId
    ? `(SELECT EXISTS(SELECT 1 FROM trufynd.watchlist w WHERE w.user_id = $1 AND w.listing_uid = l.uid)) AS saved`
    : `false AS saved`;
  const baseParams = userId ? [userId, ...values] : values;

  const where = clause;
  const rowsSql = `SELECT ${cardColumns('l')}, ls.score, ls.band, ls.factors, ls.computed_at,
      count(*) OVER()::int AS total_count, ${userSelect}
    FROM trufynd.listings l
    LEFT JOIN trufynd.listing_scores ls ON ls.listing_uid = l.uid
    ${where}
    ${orderBy(params.sort, params)}
    LIMIT ${params.pageSize} OFFSET ${(params.page - 1) * params.pageSize}`;

  const rowsResult = await query(rowsSql, baseParams);

  const total = rowsResult.rows[0]?.total_count || 0;
  return {
    items: rowsResult.rows.map((r) => mapListing(r)),
    total,
    page: params.page,
    pageSize: params.pageSize,
    pageCount: Math.max(1, Math.ceil(total / params.pageSize)),
    filters: params,
  };
}

export async function getHomePicks() {
  const sql = `
    WITH top AS (
      SELECT listing_uid, score, band, factors, computed_at
      FROM trufynd.listing_scores
      WHERE score >= 45
      ORDER BY score DESC
      LIMIT 400
    )
    SELECT ${cardColumns('l')}, t.score, t.band, t.factors, t.computed_at, false AS saved
    FROM top t
    JOIN trufynd.listings l ON l.uid = t.listing_uid
    WHERE l.price > 0 AND l.image_count >= 3
    ORDER BY random()
    LIMIT 80`;
  const rows = await many(sql);
  const mapped = rows.map((r) => mapListing(r));
  const picks = [];
  const seen = new Set();
  for (const item of mapped) {
    if (seen.has(item.group) && picks.length < 4) continue;
    seen.add(item.group);
    picks.push(item);
    if (picks.length >= 6) break;
  }
  if (picks.length < 6) {
    for (const item of mapped) {
      if (!picks.find((p) => p.uid === item.uid)) picks.push(item);
      if (picks.length >= 6) break;
    }
  }
  return picks;
}

export async function getRiskyPicks(limit = 4) {
  const rows = await many(
    `SELECT ${cardColumns('l')}, ls.score, ls.band, ls.factors, ls.computed_at, false AS saved
     FROM trufynd.listings l
     JOIN trufynd.listing_scores ls ON ls.listing_uid = l.uid
     WHERE ls.band = 'high'
     ORDER BY ls.score ASC, l.price DESC
     LIMIT $1`,
    [limit],
  );
  return rows.map((r) => mapListing(r));
}

export async function getListingBase(uid) {
  return one(
    `SELECT l.*, ls.score, ls.band, ls.factors, ls.computed_at FROM trufynd.listings l
     LEFT JOIN trufynd.listing_scores ls ON ls.listing_uid = l.uid
     WHERE l.uid = $1`,
    [uid],
  );
}

export async function getListingPageBase(uid, userId = null) {
  const userFields = userId
    ? `EXISTS(SELECT 1 FROM trufynd.watchlist w WHERE w.user_id = $2 AND w.listing_uid = l.uid) AS saved,
       EXISTS(SELECT 1 FROM trufynd.reports r2 WHERE r2.user_id = $2 AND r2.listing_uid = l.uid) AS reported`
    : `false AS saved, false AS reported`;
  return one(
    `SELECT l.*, ls.score, ls.band, ls.factors, ls.computed_at,
            (SELECT count(*)::int FROM trufynd.reports r WHERE r.listing_uid = l.uid AND r.status = 'open') AS open_reports,
            (SELECT coalesce(jsonb_object_agg(reason, c), '{}'::jsonb)
             FROM (SELECT reason, count(*)::int AS c FROM trufynd.reports
                   WHERE listing_uid = l.uid AND status = 'open' GROUP BY reason) rr) AS reports_by_reason,
            ${userFields}
     FROM trufynd.listings l
     LEFT JOIN trufynd.listing_scores ls ON ls.listing_uid = l.uid
     WHERE l.uid = $1`,
    userId ? [uid, userId] : [uid],
  );
}

async function medianForListing(row) {
  const group = categoryGroup(row.category_slug, row.category_name);
  if (group === 'cars') {
    const attrs = attrsOf(row);
    const r = await one(
      `SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY price) AS median, count(*)::int AS n
       FROM ads
       WHERE state = 'active' AND category_slug IN ('used-cars','cars','vehicles')
         AND lower(attrs->>'make') = lower($1)
         AND attrs->>'year' = $2`,
      [attrs.make || attrs.brand || '', String(attrs.year || '')],
    );
    if (r?.median) return { median: Number(r.median), sampleSize: r.n };
  }
  const r = await one(
    `SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY price) AS median, count(*)::int AS n
     FROM trufynd.listings
     WHERE category_slug = $1 AND lower(city) = lower($2)
       AND coalesce(rooms,0) = coalesce($3::int,0) AND price > 0`,
    [row.category_slug, row.city || '', row.rooms],
  );
  return { median: Number(r?.median) || 0, sampleSize: r?.n || 0 };
}

async function sellerForListing(row) {
  const phones = parseImages(row.phones)
    .map((p) => String(p.number || '').replace(/[\s-]/g, ''))
    .filter(Boolean);
  const variants = new Set();
  for (const phone of phones) {
    variants.add(phone);
    if (phone.startsWith('+92')) variants.add(`0${phone.slice(3)}`);
    if (phone.startsWith('92')) variants.add(`0${phone.slice(2)}`);
    if (phone.startsWith('0')) variants.add(`+92${phone.slice(1)}`);
  }

  const seller = await one(
    `SELECT s.id, s.source, s.name, s.agency_name, s.seller_type, s.rating, s.review_count,
            s.is_verified, s.city, s.member_since, s.active_ad_count, s.is_phone_visible,
            st.score AS trust_score, st.confidence AS trust_confidence, st.components AS trust_components
     FROM sellers s
     LEFT JOIN seller_trust_latest st ON st.seller_id = s.id
     WHERE (lower(coalesce(s.agency_name,'')) = lower($1) AND $1 <> '')
        OR (lower(s.name) = lower($2) AND $2 <> '')
        OR EXISTS (
          SELECT 1 FROM jsonb_array_elements(coalesce(s.phones,'[]'::jsonb)) p
          WHERE replace(p->>'number',' ','') = ANY($3)
        )
     ORDER BY st.score DESC NULLS LAST
     LIMIT 1`,
    [row.agency_name || '', row.contact_name || '', [...variants]],
  );

  return {
    sellerId: seller?.id || null,
    name: seller?.name || row.agency_name || row.contact_name || 'Seller on marketplace',
    agencyName: seller?.agency_name || row.agency_name || null,
    sellerType: seller?.seller_type || (row.agency_name ? 'dealer' : 'individual'),
    source: seller?.source || row.source,
    rating: seller?.rating !== null && seller?.rating !== undefined ? Number(seller.rating) : null,
    reviewCount: seller?.review_count || 0,
    marketplaceVerified: Boolean(seller?.is_verified || row.is_verified),
    trustScore: seller?.trust_score !== null && seller?.trust_score !== undefined ? Number(seller.trust_score) : null,
    trustConfidence: seller?.trust_confidence !== undefined ? Number(seller.trust_confidence) : null,
    trustComponents: seller?.trust_components || null,
    city: seller?.city || row.city || null,
    memberSince: seller?.member_since || null,
    activeAds: seller?.active_ad_count || null,
    phones: parseImages(row.phones).map((p) => ({ kind: p.kind || 'phone', masked: maskPhone(p.number) })),
  };
}

async function getReportInfo(uid) {
  const info = await one(
    `SELECT count(*)::int AS open_reports,
            coalesce(jsonb_object_agg(reason, c) FILTER (WHERE reason IS NOT NULL), '{}'::jsonb) AS by_reason
     FROM (
       SELECT reason, count(*)::int AS c FROM trufynd.reports
       WHERE listing_uid = $1 AND status = 'open' GROUP BY reason
     ) t`,
    [uid],
  );
  return { openReports: info?.open_reports || 0, byReason: info?.by_reason || {} };
}

export async function computeAndCacheScore(row, reports = 0) {
  const { median, sampleSize } = await medianForListing(row);
  const seller = await sellerForListing(row);
  const attrs = attrsOf(row);
  const result = buildScore({
    imageCount: Number(row.image_count) || 0,
    representative: false,
    price: Number(row.price) || 0,
    median,
    sampleSize,
    purpose: row.purpose,
    title: row.title || '',
    description: row.description || row.summary || attrs.description || '',
    trustScore: seller.trustScore,
    agencyName: row.agency_name || seller.agencyName,
    contactName: row.contact_name || null,
    isVerified: Boolean(row.is_verified),
    phoneCount: parseImages(row.phones).length,
    sellerType: seller.sellerType,
    openReports: reports,
  });

  await query(
    `INSERT INTO trufynd.listing_scores (listing_uid, score, band, factors, version, computed_at)
     VALUES ($1,$2,$3,$4::jsonb,$5,now())
     ON CONFLICT (listing_uid) DO UPDATE
     SET score = EXCLUDED.score, band = EXCLUDED.band, factors = EXCLUDED.factors,
         version = EXCLUDED.version, computed_at = now()`,
    [row.uid, result.score, result.band, JSON.stringify(result.factors), result.version],
  );

  return result;
}

export async function getListingDetail(uid, userId = null) {
  const row = await getListingPageBase(uid, userId);
  if (!row) return null;

  const openReports = Number(row.open_reports) || 0;
  let score = row.score;
  let band = row.band;
  let factors = factorList(row.factors);

  if (score === null || score === undefined || !factors.length) {
    const computed = await computeAndCacheScore(row, openReports);
    score = computed.score;
    band = computed.band;
    factors = computed.factors;
  }

  const seller = await sellerForListing(row);

  const listing = mapListing(
    {
      ...row,
      score,
      band,
      factors,
      saved: Boolean(row.saved),
      reported: Boolean(row.reported),
      open_reports: openReports,
    },
    { detail: true },
  );
  listing.seller = seller;
  listing.openReports = openReports;
  listing.reportsByReason = row.reports_by_reason || {};
  listing.similar = [];

  const observations = [];
  const sourceDate = row.source_created_at || row.first_seen;
  if (sourceDate) {
    observations.push({ date: sourceDate, price: Number(row.price) || 0, label: 'Listed on marketplace', type: 'listed' });
  }
  if (row.last_seen) {
    observations.push({ date: row.last_seen, price: Number(row.price) || 0, label: 'Last checked by Trufynd', type: 'checked' });
  }
  listing.priceHistory = observations;
  listing.trackedSince = row.first_seen;
  listing.lastChecked = row.last_seen;

  return listing;
}

export async function getSimilarListings(uid) {
  const row = await one(`SELECT category_slug, price FROM trufynd.listings WHERE uid = $1`, [uid]);
  if (!row) return [];
  const rows = await many(
    `SELECT ${cardColumns('l')}, ls.score, ls.band, ls.factors, ls.computed_at, false AS saved
     FROM trufynd.listings l
     LEFT JOIN trufynd.listing_scores ls ON ls.listing_uid = l.uid
     WHERE l.uid <> $1 AND l.category_slug = $2
       AND l.price BETWEEN $3 * 0.6 AND $3 * 1.6
     ORDER BY abs(l.price - $3) ASC, ls.score DESC NULLS LAST
     LIMIT 4`,
    [uid, row.category_slug, Number(row.price) || 0],
  );
  return rows.map((r) => mapListing(r));
}

export async function getMeta() {
  const purpose = await many(`SELECT purpose, count(*)::int AS count FROM trufynd.listings GROUP BY purpose`);
  const groups = await many(
    `SELECT category_slug, category_name, count(*)::int AS count FROM trufynd.listings GROUP BY 1,2 ORDER BY 3 DESC`,
  );
  const cities = await many(
    `SELECT city, count(*)::int AS count FROM trufynd.listings WHERE city IS NOT NULL GROUP BY city ORDER BY 2 DESC LIMIT 40`,
  );
  const sources = await many(
    `SELECT source, source_label, count(*)::int AS count FROM trufynd.listings GROUP BY 1,2 ORDER BY 3 DESC`,
  );
  const bands = await many(`SELECT band, count(*)::int AS count FROM trufynd.listing_scores GROUP BY band`);
  const priceStats = await many(
    `SELECT purpose, percentile_cont(0.1) WITHIN GROUP (ORDER BY price) p10,
            percentile_cont(0.5) WITHIN GROUP (ORDER BY price) p50,
            percentile_cont(0.9) WITHIN GROUP (ORDER BY price) p90
     FROM trufynd.listings WHERE price > 0 GROUP BY purpose`,
  );
  return { purpose, groups, cities, sources, bands, priceStats };
}

export async function getStats() {  const [row] = await many(`
    SELECT
      (SELECT count(*)::int FROM trufynd.listings) AS listings,
      (SELECT count(*)::int FROM trufynd.listing_scores) AS checked,
      (SELECT count(*)::int FROM trufynd.listing_scores WHERE band = 'high') AS high_risk,
      (SELECT count(*)::int FROM trufynd.listing_scores WHERE band = 'safe') AS safe,
      (SELECT count(*)::int FROM sellers) AS sellers,
      (SELECT count(*)::int FROM sellers WHERE is_verified) AS verified_sellers,
      (SELECT count(DISTINCT city)::int FROM trufynd.listings WHERE city IS NOT NULL) AS cities,
      (SELECT max(last_seen) FROM trufynd.listings) AS last_updated,
      (SELECT round(avg(score))::int FROM trufynd.listing_scores) AS avg_score
  `);
  return row;
}

export async function buildHomePayload() {
  const stats = await getStats();
  const picks = await getHomePicks();
  const risky = await getRiskyPicks(4);
  const meta = await getMeta();
  return {
    stats,
    picks,
    risky,
    sources: meta.sources,
    bands: meta.bands,
    purpose: meta.purpose,
    cities: meta.cities.slice(0, 12),
    generatedAt: new Date().toISOString(),
  };
}

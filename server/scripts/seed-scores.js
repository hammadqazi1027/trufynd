import { many, pool, query } from '../src/db.js';
import { buildBulkScoreSql } from '../src/sql/scoring.js';
import { categoryGroup } from '../src/utils/categories.js';
import { computeAndCacheScore, getListingBase, buildHomePayload, getMeta } from '../src/services/listings.js';

async function runBulkScoring() {
  const client = await pool.connect();
  try {
    await client.query('SET statement_timeout = 0');
    await client.query('SET work_mem = \'128MB\'');
    console.log('[scores] running five-factor scoring inside Postgres…');
    const started = Date.now();
    await client.query(buildBulkScoreSql());
    console.log(`[scores] bulk scoring finished in ${((Date.now() - started) / 1000).toFixed(1)}s.`);
    await client.query('ANALYZE trufynd.listing_scores');
  } finally {
    client.release();
  }
}

async function getDemoPicks() {
  const rows = await many(
    `SELECT l.uid, l.title, l.category_slug, l.category_name, l.price, l.images,
            ls.score, ls.band
     FROM trufynd.listings l
     JOIN trufynd.listing_scores ls ON ls.listing_uid = l.uid
     WHERE ls.score >= 68 AND l.image_count >= 3 AND l.price > 0
     ORDER BY ls.score DESC, random()
     LIMIT 40`,
  );
  const byGroup = new Map();
  for (const row of rows) {
    const group = categoryGroup(row.category_slug, row.category_name);
    if (!byGroup.has(group)) byGroup.set(group, row);
  }
  return [...byGroup.values()].slice(0, 3);
}

async function seedDemo(picks) {
  const demo = await query(`SELECT id FROM trufynd.users WHERE lower(email) = 'demo@trufynd.pk'`);
  if (!demo.rows.length) return;
  const userId = demo.rows[0].id;

  const existing = await query(`SELECT count(*)::int AS n FROM trufynd.alerts WHERE user_id = $1`, [userId]);
  if (existing.rows[0].n > 0) {
    console.log('[scores] demo activity already present, skipping.');
    return;
  }

  for (const pick of picks) {
    const row = await getListingBase(pick.uid);
    if (!row) continue;
    const summary = {
      title: row.title,
      price: Number(row.price),
      image: (row.images && row.images[0]?.url) || null,
      band: pick.band,
      score: pick.score,
    };
    await query(
      `INSERT INTO trufynd.watchlist (user_id, listing_uid, listing_snapshot, price_at_save)
       VALUES ($1,$2,$3::jsonb,$4)
       ON CONFLICT (user_id, listing_uid) DO NOTHING`,
      [userId, pick.uid, JSON.stringify(summary), Number(row.price)],
    );
    await query(
      `INSERT INTO trufynd.alerts (user_id, listing_uid, kind, title, message, is_read, created_at)
       VALUES ($1,$2,'watch','Price tracking started',$3,false, now() - interval '1 day')`,
      [userId, pick.uid, `We are watching "${String(row.title).slice(0, 70)}" for price changes and new reports.`],
    );
  }

  const risky = await many(
    `SELECT listing_uid AS uid, score FROM trufynd.listing_scores WHERE band = 'high' ORDER BY score ASC, random() LIMIT 2`,
  );
  for (const [index, bad] of risky.entries()) {
    const reason = index === 0 ? 'fake_price' : 'stolen_photos';
    const comment =
      index === 0
        ? 'The asking price is far below every other listing in this size and location.'
        : 'I have seen these exact photos in another ad. Please compare the gallery.';
    await query(
      `INSERT INTO trufynd.reports (user_id, listing_uid, reason, comment, created_at)
       VALUES ($1,$2,$3,$4, now() - interval '6 hours')
       ON CONFLICT (user_id, listing_uid) DO NOTHING`,
      [userId, bad.uid, reason, comment],
    );
    const row = await getListingBase(bad.uid);
    if (row) await computeAndCacheScore(row, 1);
    await query(
      `INSERT INTO trufynd.alerts (user_id, listing_uid, kind, title, message, is_read, created_at)
       VALUES ($1,$2,'report','Trust score changed after a buyer report',$3,false, now() - interval '5 hours')`,
      [userId, bad.uid, 'A new open report lowered this listing’s score. Open the trust report to review the evidence.'],
    );
  }

  await query(
    `INSERT INTO trufynd.alerts (user_id, listing_uid, kind, title, message, is_read, created_at)
     VALUES ($1,NULL,'system','Welcome to Trufynd',$2,true, now() - interval '3 days')`,
    [userId, 'Search all 69,000 listings, open any trust report, and save the ones you want us to watch.'],
  );

  console.log(`[scores] demo activity seeded for user ${userId} (${picks.length} saved, ${risky.length} reports).`);
}

async function refreshCaches() {
  console.log('[scores] warming home and meta caches…');
  const home = await buildHomePayload();
  const meta = await getMeta();
  for (const [key, value] of [['home', home], ['meta', meta]]) {
    await query(
      `INSERT INTO trufynd.app_cache (key, value, updated_at) VALUES ($1,$2::jsonb,now())
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
      [key, JSON.stringify(value)],
    );
  }
  console.log('[scores] caches ready.');
}

async function main() {
  const skipScore = process.argv.includes('--skip-score');
  if (!skipScore) await runBulkScoring();
  else console.log('[scores] --skip-score: keeping existing scores.');
  const picks = await getDemoPicks();
  await seedDemo(picks);
  await refreshCaches();
  const summary = await many(
    `SELECT band, count(*)::int AS n, round(avg(score))::int AS avg FROM trufynd.listing_scores GROUP BY band ORDER BY band`,
  );
  console.log('[scores] bands:', summary);
}

main()
  .catch((err) => {
    console.error('[scores] failed:', err);
    process.exitCode = 1;
  })
  .finally(() => pool.end());

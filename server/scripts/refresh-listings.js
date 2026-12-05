import { pool, query } from '../src/db.js';
import { REFRESH_LISTINGS } from '../src/sql/listings.js';

async function main() {
  const started = Date.now();
  console.log('[refresh] reloading the materialised listing index…');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('TRUNCATE trufynd.listings');
    await client.query(REFRESH_LISTINGS);
    await client.query('ANALYZE trufynd.listings');
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
  const { rows } = await query('SELECT count(*)::int AS n FROM trufynd.listings');
  console.log(`[refresh] ${rows[0].n.toLocaleString()} listings indexed in ${((Date.now() - started) / 1000).toFixed(1)}s.`);
}

main()
  .catch((err) => {
    console.error('[refresh] failed:', err);
    process.exitCode = 1;
  })
  .finally(() => pool.end());

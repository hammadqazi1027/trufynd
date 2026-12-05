import { one, query } from '../db.js';

/**
 * Small JSON cache stored in Postgres, with an in-process layer.
 *
 * The expensive home/meta payloads use stale-while-revalidate: a stale value is
 * returned immediately and refreshed in the background. This keeps the site
 * fast even when a cache entry has just expired.
 */
const memory = new Map();
const refreshing = new Set();

async function persist(key, value) {
  try {
    await query(
      `INSERT INTO trufynd.app_cache (key, value, updated_at) VALUES ($1, $2::jsonb, now())
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
      [key, JSON.stringify(value)],
    );
  } catch (err) {
    console.warn('[cache] could not persist', key, err.message);
  }
}

function refreshInBackground(key, builder) {
  if (refreshing.has(key)) return;
  refreshing.add(key);
  builder()
    .then(async (value) => {
      memory.set(key, { at: Date.now(), value });
      await persist(key, value);
    })
    .catch((err) => console.warn('[cache] background refresh failed', key, err.message))
    .finally(() => refreshing.delete(key));
}

export async function cachedJson(key, ttlMs, builder) {
  const hit = memory.get(key);
  if (hit) {
    if (Date.now() - hit.at < ttlMs) return hit.value;
    refreshInBackground(key, builder);
    return hit.value;
  }

  try {
    const row = await one(`SELECT value, updated_at FROM trufynd.app_cache WHERE key = $1`, [key]);
    if (row) {
      const age = Date.now() - new Date(row.updated_at).getTime();
      if (Number.isFinite(age) && age >= 0) {
        memory.set(key, { at: Date.now() - age, value: row.value });
        if (age < ttlMs) return row.value;
        refreshInBackground(key, builder);
        return row.value;
      }
    }
  } catch {
    // Cache table may not exist during first boot; fall through and build.
  }

  const value = await builder();
  memory.set(key, { at: Date.now(), value });
  await persist(key, value);
  return value;
}

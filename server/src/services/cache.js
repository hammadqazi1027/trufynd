import { one, query } from '../db.js';

/**
 * Small JSON cache stored in Postgres, with an in-process layer so the common
 * path is a Map lookup instead of a tunnel round-trip.
 */
const memory = new Map();

export async function cachedJson(key, ttlMs, builder) {
  const hit = memory.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return hit.value;
  try {
    const row = await one(`SELECT value, updated_at FROM trufynd.app_cache WHERE key = $1`, [key]);
    if (row) {
      const age = Date.now() - new Date(row.updated_at).getTime();
      if (Number.isFinite(age) && age >= 0 && age < ttlMs) {
        memory.set(key, { at: Date.now() - age, value: row.value });
        return row.value;
      }
    }
  } catch {
    // Cache table may not exist during first boot; fall through and build.
  }

  const value = await builder();
  memory.set(key, { at: Date.now(), value });
  try {
    await query(
      `INSERT INTO trufynd.app_cache (key, value, updated_at) VALUES ($1, $2::jsonb, now())
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
      [key, JSON.stringify(value)],
    );
  } catch (err) {
    console.warn('[cache] could not persist', key, err.message);
  }
  return value;
}

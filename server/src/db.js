import pg from 'pg';
import { config } from './config.js';

const { Pool, types } = pg;

// numeric -> number so prices and scores arrive ready for JSON.
types.setTypeParser(1700, (v) => (v === null ? null : Number(v)));

export const pool = new Pool({
  connectionString: config.databaseUrl,
  max: 4,
  min: 0,
  idleTimeoutMillis: 20_000,
  connectionTimeoutMillis: 15_000,
  statement_timeout: 90_000,
  keepAlive: true,
  keepAliveInitialDelayMillis: 5_000,
});

pool.on('error', (err) => {
  console.error('[db] idle client error', err.message);
});

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function isTransient(err) {
  const msg = String(err?.message || '');
  return (
    err?.code === 'ECONNRESET' ||
    err?.code === 'ETIMEDOUT' ||
    err?.code === '57P01' ||
    err?.code === '08006' ||
    err?.code === '08003' ||
    msg.includes('Connection terminated') ||
    msg.includes('timeout exceeded when trying to connect') ||
    msg.includes('Client has encountered a connection error')
  );
}

/**
 * Reads are retried: the shared Postgres is reached through an SSH tunnel that
 * occasionally resets an idle connection. Writes are never retried blindly.
 */
export async function query(text, params) {
  const isRead = /^\s*(select|with|explain)\b/i.test(text);
  const attempts = isRead ? 3 : 1;
  let lastError;

  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      return await pool.query(text, params);
    } catch (err) {
      lastError = err;
      if (!isTransient(err) || attempt === attempts - 1) throw err;
      await sleep(300 * (attempt + 1));
    }
  }
  throw lastError;
}

export async function one(text, params) {
  const { rows } = await query(text, params);
  return rows[0] || null;
}

export async function many(text, params) {
  const { rows } = await query(text, params);
  return rows;
}

import { Router } from 'express';
import {
  buildHomePayload,
  getListingDetail,
  getMeta,
  getSimilarListings,
  searchListings,
} from '../services/listings.js';
import { cachedJson } from '../services/cache.js';
import { parseQuery } from '../utils/nlp.js';

const router = Router();
const searchMemory = new Map();

function remember(key, value, ttl = 45_000) {
  if (searchMemory.size > 120) {
    const oldest = searchMemory.keys().next().value;
    if (oldest) searchMemory.delete(oldest);
  }
  searchMemory.set(key, { at: Date.now(), value, ttl });
}

function recall(key) {
  const hit = searchMemory.get(key);
  if (!hit) return null;
  if (Date.now() - hit.at > hit.ttl) {
    searchMemory.delete(key);
    return null;
  }
  return hit.value;
}

router.get('/home', async (_req, res, next) => {
  try {
    const data = await cachedJson('home', 6 * 60 * 60_000, buildHomePayload);
    return res.json(data);
  } catch (err) {
    return next(err);
  }
});

router.get('/meta', async (_req, res, next) => {
  try {
    const data = await cachedJson('meta', 6 * 60 * 60_000, getMeta);
    return res.json(data);
  } catch (err) {
    return next(err);
  }
});

router.get('/parse', (req, res) => {
  const q = String(req.query.q || '');
  res.json(parseQuery(q));
});

router.get('/listings', async (req, res, next) => {
  try {
    const params = { ...req.query };
    const q = String(params.q || '').trim();
    let parsed = null;

    // Natural-language queries become filters automatically.
    if (q) {
      parsed = parseQuery(q);
      const f = parsed.filters || {};
      const hasStructured = ['purpose', 'group', 'city', 'minPrice', 'maxPrice', 'beds'].some((k) => f[k] !== undefined);
      if (hasStructured) {
        if (f.purpose && !params.purpose) params.purpose = f.purpose;
        if (f.group && !params.group) params.group = f.group;
        if (f.city && !params.city) params.city = f.city;
        if (f.minPrice && !params.minPrice) params.minPrice = f.minPrice;
        if (f.maxPrice && !params.maxPrice) params.maxPrice = f.maxPrice;
        if (f.beds && !params.beds) params.beds = f.beds;
        params.q = f.q || '';
      } else if (f.q && f.q !== q) {
        params.q = f.q;
      }
    }

    const cacheKey = `${req.user?.id || 'anon'}:${JSON.stringify(params)}`;
    const cached = recall(cacheKey);
    if (cached) return res.json(cached);

    const result = await searchListings(params, req.user?.id || null);
    const payload = { ...result, parsed };
    remember(cacheKey, payload);
    return res.json(payload);
  } catch (err) {
    return next(err);
  }
});

router.get('/listings/:uid/similar', async (req, res, next) => {
  try {
    const items = await getSimilarListings(req.params.uid);
    return res.json({ items });
  } catch (err) {
    return next(err);
  }
});

router.get('/listings/:uid', async (req, res, next) => {
  try {
    const listing = await getListingDetail(req.params.uid, req.user?.id || null);
    if (!listing) return res.status(404).json({ error: 'Listing not found.' });
    return res.json({ listing });
  } catch (err) {
    return next(err);
  }
});

export default router;

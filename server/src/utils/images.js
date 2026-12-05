// Zameen image URLs live in a private dev bucket (403), so the UI uses a
// deterministic, category-matched set of locally hosted representative photos.
// PakWheels and OLX photos are public and are used directly.

const FALLBACKS = {
  houses: [
    'house-1', 'house-2', 'interior-1', 'house-3', 'interior-2', 'house-4',
    'interior-3', 'house-5', 'interior-4', 'house-6', 'interior-5', 'house-7',
    'interior-6', 'house-8',
  ],
  flats: ['flat-1', 'interior-1', 'flat-2', 'interior-4', 'flat-3', 'interior-2', 'flat-4', 'interior-5', 'interior-3', 'interior-6'],
  plots: ['plot-1', 'plot-2', 'plot-5', 'plot-3', 'plot-7', 'house-1', 'house-3', 'house-5'],
  commercial: ['commercial-1', 'commercial-2', 'interior-1', 'commercial-3', 'commercial-4', 'interior-3'],
  cars: ['car-1', 'car-2', 'car-3', 'car-4', 'car-5', 'car-6'],
  rent: ['interior-1', 'flat-4', 'interior-2', 'interior-3', 'flat-1', 'interior-6', 'flat-2', 'interior-4'],
  property: ['house-1', 'plot-1', 'flat-1', 'interior-1', 'commercial-1', 'house-2'],
};

function hash(input = '') {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function fallbackGallery(group, seed, count = 5) {
  const pool = FALLBACKS[group] || FALLBACKS.property;
  const numeric = Number(String(seed).match(/(\d+)$/)?.[1] || 0);
  let index = (hash(String(seed)) + numeric) % pool.length;
  const out = [];
  const used = new Set();
  for (let i = 0; i < count; i += 1) {
    let guard = 0;
    while (used.has(index) && guard < pool.length) {
      index = (index + 1) % pool.length;
      guard += 1;
    }
    used.add(index);
    out.push(`/img/${pool[index]}.jpg`);
    index = (index + 3) % pool.length;
  }
  return out;
}

/**
 * Given a DB row with source/images/category, return browser-safe image URLs.
 */
export function resolveImages(row, { limit = 8 } = {}) {
  const source = row.source || 'zameen';
  const group = row.group || 'property';
  const seed = row.uid || row.id || row.source_ad_id || 'trufynd';
  const actual = Array.isArray(row.images) ? row.images.filter(Boolean) : [];

  if (source === 'zameen' || actual.length === 0) {
    const count = Math.max(1, Math.min(limit, actual.length || 5));
    return {
      images: fallbackGallery(group === 'cars' ? 'cars' : group, seed, count),
      representative: true,
      note:
        source === 'zameen'
          ? 'Zameen-hosted photos are protected by the source site. Representative photos are shown for layout.'
          : 'No photos were supplied by the source. Representative photo shown.',
    };
  }

  return {
    images: actual.slice(0, limit).map((img) => (typeof img === 'string' ? img : img.url)).filter(Boolean),
    representative: false,
    note: null,
  };
}

export function coverImage(row, group) {
  const { images } = resolveImages({ ...row, group }, { limit: 1 });
  return images[0] || fallbackGallery(group, row.uid || 'x', 1)[0];
}

import { CITIES } from './categories.js';

const UNITS = {
  crore: 10_000_000,
  cr: 10_000_000,
  karor: 10_000_000,
  lakh: 100_000,
  lac: 100_000,
  lakhs: 100_000,
  million: 1_000_000,
  m: 1_000_000,
  arab: 1_000_000_000,
  thousand: 1_000,
  hazar: 1_000,
};

const CATEGORY_WORDS = [
  { group: 'cars', re: /\b(cars?|vehicles?|gaari|gari|ghari|gaadi)\b/i, label: 'Cars' },
  { group: 'houses', re: /\b(houses?|homes?|makan|ghar|bungalows?|villas?|portions?)\b/i, label: 'Houses' },
  { group: 'flats', re: /\b(flats?|apartments?|penthouses?|studios?)\b/i, label: 'Flats & apartments' },
  { group: 'plots', re: /\b(plots?|lands?|zameen|marla|kanal)\b/i, label: 'Plots & land' },
  { group: 'commercial', re: /\b(shops?|dukan|offices?|buildings?|warehouses?|factor(?:y|ies))\b/i, label: 'Commercial' },
];

const LOCATIONS = [
  'DHA', 'Bahria', 'Gulberg', 'Johar Town', 'Model Town', 'Clifton', 'Gulshan', 'Faisal Town',
  'Satellite Town', 'Blue Area', 'Centaurus', 'Faisal Hills', 'Faisal Town', 'Bani Gala',
  'G-11', 'G-13', 'E-11', 'F-11', 'F-10', 'F-8', 'F-7', 'F-6', 'I-8', 'H-13', 'D-12', 'C-16',
];

function roundMoney(n) {
  return Math.round(n);
}

function parseAmount(numberText, unitText) {
  const n = Number(numberText);
  if (!Number.isFinite(n)) return null;
  const unit = (unitText || '').toLowerCase().replace(/\./g, '');
  return roundMoney(n * (UNITS[unit] || 1));
}

function moneyLabel(value) {
  if (!value) return '';
  if (value >= 10_000_000) return `PKR ${+(value / 10_000_000).toFixed(2)} crore`;
  if (value >= 100_000) return `PKR ${+(value / 100_000).toFixed(1)} lakh`;
  return `PKR ${value.toLocaleString('en-PK')}`;
}

/**
 * Turn a natural-language property/car request into structured filters.
 * Examples:
 *  "3 bed house for sale in F-8 under 5 crore"
 *  "flat on rent in Islamabad below 80 thousand"
 *  "gari 2020 model 40 lakh se kam Lahore"
 */
export function parseQuery(raw = '') {
  let text = ` ${String(raw).trim()} `;
  if (!text.trim()) {
    return { filters: {}, chips: [], q: '', confidence: 0 };
  }

  const filters = {};
  const chips = [];
  const original = text;
  const take = (re, fn) => {
    const m = text.match(re);
    if (!m) return false;
    fn(m);
    text = text.replace(m[0], ' ');
    return true;
  };

  // Price range: "2 to 3 crore", "between 20 and 30 lakh"
  take(
    /\b(?:between\s+)?(\d+(?:\.\d+)?)\s*(crore|cr|lakh|lac|lakhs|million|arab|thousand|hazar)?\s*(?:to|and|-)\s*(\d+(?:\.\d+)?)\s*(crore|cr|lakh|lac|lakhs|million|arab|thousand|hazar)\b/i,
    (m) => {
      const unit = m[4] || m[2];
      const min = parseAmount(m[1], unit);
      const max = parseAmount(m[3], unit);
      if (min && max) {
        filters.minPrice = min;
        filters.maxPrice = max;
        chips.push({ key: 'price', label: `${moneyLabel(min)} – ${moneyLabel(max)}` });
      }
    },
  );

  // Budget ceiling: "under 5 crore", "50 lakh se kam", "budget 2.5 cr"
  if (filters.maxPrice === undefined) {
    take(
      /\b(?:under|below|less than|upto|up to|max|maximum|budget|within|se kam|tak)\s*(?:rs\.?|pkr|₨)?\s*(\d+(?:\.\d+)?)\s*(crore|cr|lakh|lac|lakhs|million|arab|thousand|hazar)?\b/i,
      (m) => {
        const max = parseAmount(m[1], m[2]);
        if (max) {
          filters.maxPrice = max;
          chips.push({ key: 'price', label: `Under ${moneyLabel(max)}` });
        }
      },
    );
  }

  if (filters.maxPrice === undefined) {
    take(
      /\b(\d+(?:\.\d+)?)\s*(crore|cr|lakh|lac|lakhs|million|arab|thousand|hazar)\s*(?:se kam|tak|budget|max)\b/i,
      (m) => {
        const max = parseAmount(m[1], m[2]);
        if (max) {
          filters.maxPrice = max;
          chips.push({ key: 'price', label: `Under ${moneyLabel(max)}` });
        }
      },
    );
  }

  // Bedrooms: "3 bed", "3-bedroom", "3 bhk"
  take(/\b(\d+)\s*[-\s]?\s*(?:bed|beds|bedroom|bedrooms|bhk|kamre|kamray)\b/i, (m) => {
    const beds = Number(m[1]);
    if (beds >= 1 && beds <= 20) {
      filters.beds = beds;
      chips.push({ key: 'beds', label: `${beds}+ beds` });
    }
  });

  // Purpose
  if (!filters.purpose) {
    if (/\b(rent|rental|kiraya|kiraye|for rent)\b/i.test(text)) {
      filters.purpose = 'for-rent';
      chips.push({ key: 'purpose', label: 'For rent' });
      text = text.replace(/\b(rent|rental|kiraya|kiraye|for rent)\b/gi, ' ');
    } else if (/\b(sale|buy|purchase|kharid|kharidna|for sale)\b/i.test(text)) {
      filters.purpose = 'for-sale';
      chips.push({ key: 'purpose', label: 'For sale' });
      text = text.replace(/\b(sale|buy|purchase|kharid|kharidna|for sale)\b/gi, ' ');
    }
  }

  // Category
  for (const cat of CATEGORY_WORDS) {
    if (cat.re.test(text)) {
      filters.group = cat.group;
      chips.push({ key: 'category', label: cat.label });
      text = text.replace(cat.re, ' ');
      break;
    }
  }

  // City
  const city = CITIES.find((c) => new RegExp(`\\b${c}\\b`, 'i').test(text));
  if (city) {
    filters.city = city;
    chips.push({ key: 'city', label: city });
    text = text.replace(new RegExp(`\\b${city}\\b`, 'i'), ' ');
  }

  // Sector / neighbourhood
  const sector = text.match(/\b([A-Z]{1,2})\s?-\s?(\d{1,2}(?:\s?\/\s?\d)?)\b/i);
  if (sector) {
    const value = `${sector[1].toUpperCase()}-${sector[2].replace(/\s/g, '')}`;
    filters.q = value;
    chips.push({ key: 'q', label: value });
    if (!filters.city) {
      filters.city = 'Islamabad';
      chips.push({ key: 'city', label: 'Islamabad' });
    }
    text = text.replace(sector[0], ' ');
  } else {
    const area = LOCATIONS.find((l) => new RegExp(`\\b${l.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(text));
    if (area) {
      filters.q = area;
      chips.push({ key: 'q', label: area });
      text = text.replace(new RegExp(`\\b${area.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i'), ' ');
    }
  }

  // Remaining meaningful words become free text.
  const stop = new Set(
    'in for on at the a an with and or near me please show find looking want need under below price budget pakistan pkrs rs pkr ka ki ke main karachi lahore islamabad rawalpindi house home plot flat car cars gari gaari ghari zameen'.split(' '),
  );
  const leftovers = text
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w && !stop.has(w.toLowerCase()) && !/^\d+$/.test(w));

  if (!filters.q && leftovers.length) {
    filters.q = leftovers.slice(0, 5).join(' ');
    chips.push({ key: 'q', label: filters.q });
  }

  const found = Object.keys(filters).length;
  const confidence = Math.min(0.98, 0.35 + found * 0.14);

  return {
    filters,
    chips,
    q: filters.q || '',
    confidence: Number(confidence.toFixed(2)),
    original: String(raw).trim(),
    changed: text.trim() !== original.trim(),
  };
}

export function describeChips(filters = {}) {
  const chips = [];
  if (filters.purpose) chips.push({ key: 'purpose', label: filters.purpose === 'for-rent' ? 'For rent' : 'For sale' });
  if (filters.group) chips.push({ key: 'category', label: filters.group });
  if (filters.city) chips.push({ key: 'city', label: filters.city });
  if (filters.beds) chips.push({ key: 'beds', label: `${filters.beds}+ beds` });
  if (filters.minPrice || filters.maxPrice) {
    chips.push({
      key: 'price',
      label: `${filters.minPrice ? moneyLabel(filters.minPrice) : 'Any'} – ${filters.maxPrice ? moneyLabel(filters.maxPrice) : 'Any'}`,
    });
  }
  return chips;
}

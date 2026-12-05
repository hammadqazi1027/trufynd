import { clamp } from '../utils/numbers.js';

export const SCORE_WEIGHTS = { photos: 30, price: 25, text: 20, seller: 15, reports: 10 };

export const BANDS = {
  safe: { key: 'safe', label: 'Safe', min: 70, tone: 'safe' },
  caution: { key: 'caution', label: 'Caution', min: 40, tone: 'caution' },
  high: { key: 'high', label: 'High risk', min: 0, tone: 'high' },
};

export function bandFor(score) {
  if (score >= 70) return BANDS.safe;
  if (score >= 40) return BANDS.caution;
  return BANDS.high;
}

export const HIGH_RISK_TERMS = [
  ['advance payment', 5],
  ['advance', 4],
  ['token money', 4],
  ['send money', 5],
  ['bank transfer', 4],
  ['easypaisa', 5],
  ['jazzcash', 5],
  ['western union', 5],
  ['overseas', 4],
  ['abroad', 3],
  ['no visit', 4],
  ['without visit', 4],
  ['only whatsapp', 4],
  ['whatsapp only', 4],
  ['power of attorney', 3],
  ['army officer', 3],
  ['doctor abroad', 4],
  ['booking amount', 4],
];

export const MEDIUM_RISK_TERMS = [
  ['urgent sale', 2],
  ['urgent', 1],
  ['direct owner', 1],
  ['serious buyer', 1],
  ['first come first serve', 2],
  ['cash only', 2],
  ['no time wasters', 2],
  ['file', 1],
  ['allotment', 1],
  ['registry', 1],
  ['installments', 1],
  ['kiraya', 1],
];

export const ROMAN_URDU = ['gari', 'gaari', 'ghari', 'makan', 'ghar', 'zameen', 'plot', 'kiraya', 'kharid', 'bechna'];

function normalize(text = '') {
  return String(text)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function factor(key, label, points, max, reason, evidence = [], extra = {}) {
  const ratio = max ? points / max : 0;
  return {
    key,
    label,
    points: Math.round(points * 10) / 10,
    max,
    reason,
    evidence,
    status: ratio >= 0.72 ? 'good' : ratio >= 0.4 ? 'warn' : 'bad',
    ...extra,
  };
}

export function scorePhotos({ imageCount = 0, representative = false }) {
  const n = Number(imageCount) || 0;
  let points;
  if (n >= 6) points = 29;
  else if (n >= 4) points = 25;
  else if (n >= 2) points = 18;
  else if (n >= 1) points = 10;
  else points = 0;

  const evidence = [`${n} photo${n === 1 ? '' : 's'} on the source listing`];
  if (n >= 4) evidence.push('Full gallery available');
  if (representative) evidence.push('Source gallery is access-protected');

  return factor(
    'photos',
    'Photo check',
    points,
    30,
    n >= 6
      ? 'A complete gallery with several angles reduces copy-paste risk.'
      : n >= 2
        ? 'Some photos are present, but the gallery is thin. Compare them with other ads.'
        : 'Very few or no photos. This is a common sign of a copied listing.',
    evidence,
    { imageCount: n, representative },
  );
}

export function scorePrice({ price, median, sampleSize = 0, purpose = 'for-sale' }) {
  const p = Number(price) || 0;
  const m = Number(median) || 0;
  if (!p || !m || m <= 0) {
    return factor('price', 'Price check', 16, 25, 'Not enough comparable listings to judge this price yet.', [
      'Waiting for more comparables',
    ]);
  }

  const ratio = p / m;
  const diff = (p - m) / m;
  let points;
  let reason;

  if (ratio < 0.35) {
    points = 2;
    reason = `Asking price is ${Math.round(Math.abs(diff) * 100)}% below the typical price for this group — a classic bait signal.`;
  } else if (ratio < 0.55) {
    points = 8;
    reason = `Asking price is ${Math.round(Math.abs(diff) * 100)}% below the median for similar ${purpose === 'for-rent' ? 'rentals' : 'listings'}. Verify why.`;
  } else if (ratio < 0.75) {
    points = 15;
    reason = `Price is ${Math.round(Math.abs(diff) * 100)}% below the median. Could be a genuine deal, but inspect the evidence.`;
  } else if (ratio <= 1.45) {
    points = 24;
    reason = 'Price sits inside the normal range for comparable listings.';
  } else if (ratio <= 2.2) {
    points = 19;
    reason = `Price is ${Math.round(diff * 100)}% above the median. Unusual, but not a fraud signal on its own.`;
  } else {
    points = 12;
    reason = `Price is ${Math.round(diff * 100)}% above the median. Check the size, location and seller claims.`;
  }

  return factor('price', 'Price check', points, 25, reason, [
    `Listing: PKR ${Math.round(p).toLocaleString('en-PK')}`,
    `Median: PKR ${Math.round(m).toLocaleString('en-PK')}`,
    `${sampleSize.toLocaleString('en-PK')} comparables`,
  ], { median: Math.round(m), ratio: Math.round(ratio * 100) / 100, sampleSize });
}

export function scoreText({ title = '', description = '' }) {
  const text = normalize(`${title} ${description}`.slice(0, 4000));
  const hits = [];
  let risk = 0;

  for (const [term, weight] of HIGH_RISK_TERMS) {
    if (text.includes(term)) {
      hits.push(term);
      risk += weight;
    }
  }
  for (const [term, weight] of MEDIUM_RISK_TERMS) {
    if (text.includes(term)) {
      hits.push(term);
      risk += weight;
    }
  }

  const roman = ROMAN_URDU.filter((w) => text.includes(w));
  const words = text ? text.split(' ').length : 0;
  if (words < 8) risk += 2;

  const points = clamp(20 - risk, 0, 20);
  let reason;
  if (hits.length >= 3) reason = 'Several phrases used in payment-fraud ads appear in this listing.';
  else if (hits.length > 0) reason = 'A few phrases deserve a second look before you contact the seller.';
  else reason = 'No known scam phrases were found in the title or description.';

  const evidence = hits.length ? hits.slice(0, 6).map((h) => `“${h}”`) : ['No flagged phrases'];
  if (roman.length) evidence.push(`Roman Urdu detected: ${[...new Set(roman)].slice(0, 3).join(', ')}`);
  if (words < 8) evidence.push('Very short description');

  return factor('text', 'Text check', points, 20, reason, evidence, {
    matches: [...new Set(hits)],
    romanUrdu: [...new Set(roman)],
    wordCount: words,
  });
}

export function scoreSeller({ trustScore = null, agencyName = null, contactName = null, isVerified = false, phoneCount = 0, sellerType = null }) {
  let points = 3;
  let reason = 'No seller profile could be matched. Treat an unknown seller with extra care.';
  const evidence = [];

  if (trustScore !== null && trustScore >= 70) {
    points = 15;
    reason = 'Seller profile has a strong, explainable trust history on the marketplace.';
  } else if (trustScore !== null && trustScore >= 40) {
    points = 11;
    reason = 'Seller profile is established but has some gaps.';
  } else if (agencyName) {
    points = 9;
    reason = 'Ad is posted through a named agency, which makes the seller easier to trace.';
  } else if (isVerified) {
    points = 8;
    reason = 'Marketplace marks this seller as verified.';
  } else if (phoneCount > 0) {
    points = 6;
    reason = 'A contact number is present, but no matching marketplace seller profile was found.';
  }

  if (trustScore !== null) evidence.push(`Matched seller trust: ${Math.round(trustScore)}/100`);
  if (agencyName) evidence.push(`Agency: ${agencyName}`);
  if (contactName) evidence.push(`Contact: ${contactName}`);
  if (isVerified) evidence.push('Source marks the seller verified');
  if (sellerType) evidence.push(`Seller type: ${sellerType}`);
  if (phoneCount > 0) evidence.push('Phone number on file');
  if (!evidence.length) evidence.push('No seller profile match');

  return factor('seller', 'Seller check', points, 15, reason, evidence, {
    trustScore,
    agencyName,
    isVerified,
  });
}

export function scoreReports({ openReports = 0 }) {
  const r = Math.max(0, Number(openReports) || 0);
  const points = Math.max(0, 10 - 0.25 * r * 10);
  return factor(
    'reports',
    'Buyer reports',
    points,
    10,
    r === 0
      ? 'No open buyer reports on this listing.'
      : `${r} open buyer report${r === 1 ? '' : 's'}. Reports lower the score until reviewed.`,
    [r === 0 ? 'Clean report history' : `${r} open report${r === 1 ? '' : 's'}`],
    { openReports: r },
  );
}

export function buildScore(input) {
  const factors = [
    scorePhotos(input),
    scorePrice(input),
    scoreText(input),
    scoreSeller(input),
    scoreReports(input),
  ];
  const total = factors.reduce((sum, f) => sum + f.points, 0);
  const score = clamp(Math.round(total), 0, 100);
  const band = bandFor(score);
  return {
    score,
    band: band.key,
    bandLabel: band.label,
    factors,
    version: 'tf-1.0',
    computedAt: new Date().toISOString(),
  };
}

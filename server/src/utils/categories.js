// Shared category groups used by filters, fallbacks and labels.

export const CATEGORY_GROUPS = {
  houses: {
    label: 'Houses',
    slugs: ['Houses_Property', 'Farm_Houses', 'Penthouse', 'Upper_Portions', 'Lower_Portions', 'Rooms'],
  },
  flats: {
    label: 'Flats & apartments',
    slugs: ['Flats_Apartments', 'Penthouse', 'Upper_Portions'],
  },
  plots: {
    label: 'Plots & land',
    slugs: ['Residential_Plots', 'Commercial_Plots', 'Plot_Files', 'Plot_Forms', 'Agricultural_Land', 'Industrial_Land'],
  },
  commercial: {
    label: 'Commercial',
    slugs: ['Retail_Shops', 'Offices', 'Buildings', 'Warehouses', 'Factories', 'Other_Commercial_Properties'],
  },
  cars: {
    label: 'Cars',
    slugs: ['used-cars', 'cars', 'vehicles'],
  },
};

export const PROPERTY_SLUGS = [
  ...CATEGORY_GROUPS.houses.slugs,
  ...CATEGORY_GROUPS.flats.slugs,
  ...CATEGORY_GROUPS.plots.slugs,
  ...CATEGORY_GROUPS.commercial.slugs,
];

export function categoryGroup(slug = '', name = '') {
  const s = slug || '';
  const n = (name || '').toLowerCase();
  if (CATEGORY_GROUPS.cars.slugs.includes(s) || /car|vehicle/.test(s)) return 'cars';
  if (CATEGORY_GROUPS.houses.slugs.includes(s)) return 'houses';
  if (CATEGORY_GROUPS.flats.slugs.includes(s)) return 'flats';
  if (CATEGORY_GROUPS.plots.slugs.includes(s)) return 'plots';
  if (CATEGORY_GROUPS.commercial.slugs.includes(s)) return 'commercial';
  if (/plot|land/.test(n)) return 'plots';
  if (/flat|apartment|penthouse/.test(n)) return 'flats';
  if (/house|home|portion|room/.test(n)) return 'houses';
  if (/shop|office|building|warehouse|factor/.test(n)) return 'commercial';
  return 'property';
}

export const CITIES = [
  'Islamabad',
  'Rawalpindi',
  'Lahore',
  'Karachi',
  'Faisalabad',
  'Peshawar',
  'Multan',
  'Quetta',
  'Hyderabad',
  'Gujranwala',
  'Sialkot',
  'Bahawalpur',
  'Abbottabad',
  'Mardan',
  'Sargodha',
  'Taxila',
];

export const REPORT_REASONS = [
  { value: 'stolen_photos', label: 'Photos copied from another ad' },
  { value: 'fake_price', label: 'Price looks fake or bait' },
  { value: 'fake_seller', label: 'Seller identity looks fake' },
  { value: 'already_sold', label: 'Property or car is already sold' },
  { value: 'scam_message', label: 'Asked for advance payment' },
  { value: 'other', label: 'Something else' },
];

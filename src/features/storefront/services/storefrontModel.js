// Vetrina del noleggiatore (ADV-02): logica pura, senza React né rete.
// Tutto ciò che finisce nella pagina pubblica passa da qui: i campi sono
// scelti per whitelist, mai copiando una riga del database.
// Testato da src/features/storefront/tests/model.test.mjs.

import { toE164, toWaNumber } from '../../../utils/phone.js';

export const SITE_URL = 'https://moviq.it';
export const STOREFRONT_BASE = '/autonoleggio';
export const MAX_FEATURED = 4;
export const LIMITS = { tagline: 90, description: 1500, locations: 5, locationLabel: 60, address: 120 };

// ─── Slug ────────────────────────────────────────────────────────────────

const RESERVED_SLUGS = new Set(['admin', 'api', 'nuovo', 'modifica', 'anteprima', 'cerca', 'moviq', 'noleggia', 'vetrina']);

export function slugify(input) {
  return String(input || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' e ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/g, '');
}

// null = valido, altrimenti il codice dell'errore.
export function slugError(slug) {
  if (!slug) return 'required';
  if (slug.length < 3) return 'too_short';
  if (slug.length > 60) return 'too_long';
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return 'format';
  if (RESERVED_SLUGS.has(slug)) return 'reserved';
  return null;
}

export const storefrontPath = (slug) => `${STOREFRONT_BASE}/${slug}`;

// ─── Orari ───────────────────────────────────────────────────────────────

export const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const SCHEMA_DAY = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' };
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

// Orari: { mon: [{ from: '09:00', to: '13:00' }, …], sun: [] }. Giorno assente o
// [] = chiuso. Massimo due fasce per giorno (mattina e pomeriggio).
export function normalizeHours(hours) {
  const out = {};
  for (const d of DAYS) {
    const slots = Array.isArray(hours?.[d]) ? hours[d] : [];
    out[d] = slots
      .filter(s => TIME_RE.test(s?.from || '') && TIME_RE.test(s?.to || '') && s.from < s.to)
      .slice(0, 2)
      .map(s => ({ from: s.from, to: s.to }));
  }
  return out;
}

export const hasHours = (hours) => DAYS.some(d => (hours?.[d] || []).length > 0);

export function hoursErrors(hours) {
  const errors = {};
  for (const d of DAYS) {
    const slots = hours?.[d] || [];
    if (slots.length > 2) { errors[d] = 'too_many'; continue; }
    for (const s of slots) {
      if (!TIME_RE.test(s?.from || '') || !TIME_RE.test(s?.to || '')) { errors[d] = 'format'; break; }
      if (s.from >= s.to) { errors[d] = 'order'; break; }
    }
    if (!errors[d] && slots.length === 2 && slots[0].to > slots[1].from) errors[d] = 'overlap';
  }
  return errors;
}

// Giorno e ora correnti nel fuso del noleggiatore (Europe/Rome), senza librerie.
export function localNow(date = new Date(), timeZone = 'Europe/Rome') {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(date);
  const get = (type) => parts.find(p => p.type === type)?.value;
  const day = { Mon: 'mon', Tue: 'tue', Wed: 'wed', Thu: 'thu', Fri: 'fri', Sat: 'sat', Sun: 'sun' }[get('weekday')];
  return { day, time: `${get('hour')}:${get('minute')}` };
}

// { open, closesAt } oppure { open: false, opensDay, opensAt }; null se mancano gli orari.
export function openState(hours, date = new Date()) {
  const h = normalizeHours(hours);
  if (!hasHours(h)) return null;
  const { day, time } = localNow(date);
  const today = h[day];
  const current = today.find(s => s.from <= time && time < s.to);
  if (current) return { open: true, closesAt: current.to };
  const laterToday = today.find(s => s.from > time);
  if (laterToday) return { open: false, opensDay: day, opensAt: laterToday.from, today: true };
  const start = DAYS.indexOf(day);
  for (let i = 1; i <= 7; i++) {
    const d = DAYS[(start + i) % 7];
    if (h[d].length) return { open: false, opensDay: d, opensAt: h[d][0].from, today: false };
  }
  return null;
}

// ─── Dati pubblici ───────────────────────────────────────────────────────

const HOST_PUBLIC_COLUMNS = [
  'id', 'name', 'city', 'rating', 'reviews_count', 'since', 'response_time', 'verified', 'status',
  'description', 'logo_url', 'business_email', 'business_phone', 'whatsapp', 'vat_number', 'terms',
  'payment_cards', 'payment_debit', 'payment_cash', 'payment_cash_limit_eur', 'payment_bank_transfer',
];
// Colonne lette da hosts_public. Nessun IBAN, documento, dato legale o proprietario.
export const HOST_SELECT = HOST_PUBLIC_COLUMNS.join(',');

const CAR_PUBLIC_COLUMNS = [
  'id', 'brand', 'model', 'year', 'name', 'category', 'fuel', 'transmission', 'seats', 'doors',
  'price_per_day', 'price_per_week', 'price_per_month', 'deposit', 'host_id', 'city', 'hot', 'variant',
  'tone', 'images', 'pickup_location', 'power_hp', 'range_km', 'created_at',
];
export const CAR_SELECT = CAR_PUBLIC_COLUMNS.join(',');

const num = (v) => (v == null || v === '' || Number.isNaN(Number(v)) ? null : Number(v));
const text = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null);

export function toPublicHost(row) {
  if (!row) return null;
  const reviewsCount = num(row.reviews_count) || 0;
  const rating = num(row.rating);
  return {
    id: row.id,
    name: text(row.name) || 'Autonoleggio',
    city: text(row.city),
    description: text(row.description),
    logoUrl: text(row.logo_url),
    verified: row.verified === true || row.status === 'verified',
    // Valutazione solo con recensioni reali: rating e conteggio li scrive MoviQ,
    // il noleggiatore non può modificarli (guard_hosts_moderation).
    rating: reviewsCount > 0 && rating > 0 ? Math.round(rating * 10) / 10 : null,
    reviewsCount,
    since: text(row.since),
    responseTime: text(row.response_time),
    phone: text(row.business_phone),
    whatsapp: text(row.whatsapp),
    email: text(row.business_email),
    vatNumber: text(row.vat_number),
    terms: text(row.terms),
    paymentCards: Array.isArray(row.payment_cards) ? row.payment_cards : [],
    paymentDebit: !!row.payment_debit,
    paymentCash: !!row.payment_cash,
    paymentCashLimitEur: num(row.payment_cash_limit_eur) ?? 5000,
    paymentBankTransfer: !!row.payment_bank_transfer,
  };
}

export function toPublicCar(row) {
  if (!row) return null;
  return {
    id: row.id,
    brand: row.brand,
    model: row.model,
    year: num(row.year),
    name: row.name,
    category: row.category || null,
    fuel: row.fuel || null,
    transmission: row.transmission || null,
    seats: num(row.seats),
    doors: num(row.doors),
    pricePerDay: num(row.price_per_day),
    pricePerWeek: num(row.price_per_week),
    pricePerMonth: num(row.price_per_month),
    deposit: num(row.deposit),
    host: row.host_id,
    city: row.city || null,
    hot: !!row.hot,
    variant: row.variant || 'sedan',
    tone: row.tone || null,
    images: Array.isArray(row.images)
      ? row.images.filter(i => i && (i.public_id || i.url)).map(i => ({ public_id: i.public_id || null, url: i.url || null }))
      : [],
    pickupLocation: row.pickup_location || null,
    powerHp: num(row.power_hp),
    range: num(row.range_km),
    createdAt: row.created_at || null,
  };
}

// Impostazioni della vetrina (campi nuovi, vedi docs/adv/storefront-data-contract.md).
export function emptySettings(host) {
  return {
    slug: slugify(host?.name) || host?.id || '',
    tagline: '',
    description: '',
    foundedYear: null,
    logoUrl: null,
    coverUrl: null,
    contacts: { whatsapp: '', phone: '', email: '', showEmail: false },
    locations: [],
    hours: normalizeHours({}),
    featuredCarIds: [],
  };
}

export function normalizeSettings(settings, host) {
  const base = emptySettings(host);
  const s = { ...base, ...(settings || {}) };
  return {
    slug: s.slug || base.slug,
    tagline: String(s.tagline || '').slice(0, LIMITS.tagline),
    description: String(s.description || '').slice(0, LIMITS.description),
    foundedYear: num(s.foundedYear),
    logoUrl: s.logoUrl || null,
    coverUrl: s.coverUrl || null,
    contacts: { ...base.contacts, ...(s.contacts || {}) },
    locations: (Array.isArray(s.locations) ? s.locations : []).slice(0, LIMITS.locations).map(l => ({
      label: String(l?.label || '').slice(0, LIMITS.locationLabel),
      address: String(l?.address || '').slice(0, LIMITS.address),
      city: String(l?.city || ''),
    })),
    hours: normalizeHours(s.hours),
    featuredCarIds: (Array.isArray(s.featuredCarIds) ? s.featuredCarIds : []).slice(0, MAX_FEATURED),
  };
}

// Vista pubblica: dati reali del noleggiatore + impostazioni pubblicate. Ogni
// campo personalizzato ricade sul dato del profilo quando è vuoto.
export function buildStorefront(host, settings, cars = []) {
  if (!host) return null;
  const s = normalizeSettings(settings, host);
  const published = cars.filter(c => c && c.host === host.id);
  const byId = new Map(published.map(c => [c.id, c]));
  const featured = s.featuredCarIds.map(id => byId.get(id)).filter(Boolean);
  const phone = toE164(s.contacts.phone) || toE164(host.phone);
  const whatsapp = toWaNumber(s.contacts.whatsapp) || toWaNumber(host.whatsapp) || (phone ? phone.slice(1) : null);
  const email = s.contacts.showEmail ? (text(s.contacts.email) || host.email) : null;
  const locations = s.locations.filter(l => l.label || l.address || l.city);
  const currentYear = new Date().getFullYear();
  const foundedYear = s.foundedYear && s.foundedYear >= 1900 && s.foundedYear <= currentYear ? s.foundedYear : null;
  return {
    hostId: host.id,
    slug: s.slug || host.id,
    name: host.name,
    tagline: s.tagline || null,
    description: s.description || host.description || null,
    logoUrl: s.logoUrl || host.logoUrl || null,
    coverUrl: s.coverUrl || null,
    verified: host.verified,
    rating: host.rating,
    reviewsCount: host.reviewsCount,
    since: host.since,
    foundedYear,
    yearsActive: foundedYear ? currentYear - foundedYear : null,
    responseTime: host.responseTime,
    city: host.city,
    locations: locations.length ? locations : (host.city ? [{ label: 'Sede', address: '', city: host.city }] : []),
    hours: s.hours,
    contacts: { phone, whatsapp, email },
    vatNumber: host.vatNumber,
    policies: {
      terms: host.terms,
      paymentCards: host.paymentCards,
      paymentDebit: host.paymentDebit,
      paymentCash: host.paymentCash,
      paymentCashLimitEur: host.paymentCashLimitEur,
      paymentBankTransfer: host.paymentBankTransfer,
    },
    cars: published,
    featured,
  };
}

// ─── Catalogo ────────────────────────────────────────────────────────────

export const DEFAULT_CATALOG_FILTERS = { category: null, priceMax: null, features: [], sort: 'featured' };

export const FEATURES = {
  automatic: { test: c => /^auto/i.test(c.transmission || '') },
  electric: { test: c => /elettric|hybrid|ibrid/i.test(c.fuel || '') },
  seats7: { test: c => (c.seats || 0) >= 7 },
  noDeposit: { test: c => c.deposit === 0 },
};

export function catalogFacets(cars) {
  const categories = [...new Set(cars.map(c => c.category).filter(Boolean))].sort();
  const prices = cars.map(c => c.pricePerDay).filter(p => p != null);
  const features = Object.keys(FEATURES).filter(k => cars.some(FEATURES[k].test));
  return {
    categories,
    features,
    priceMin: prices.length ? Math.min(...prices) : null,
    priceMax: prices.length ? Math.max(...prices) : null,
  };
}

export function filterCars(cars, filters = DEFAULT_CATALOG_FILTERS, featuredIds = []) {
  const f = { ...DEFAULT_CATALOG_FILTERS, ...filters };
  let list = cars.filter(c => {
    if (f.category && c.category !== f.category) return false;
    if (f.priceMax != null && (c.pricePerDay == null || c.pricePerDay > f.priceMax)) return false;
    return (f.features || []).every(k => FEATURES[k] ? FEATURES[k].test(c) : true);
  });
  const price = (c) => (c.pricePerDay == null ? Infinity : c.pricePerDay);
  if (f.sort === 'price_asc') list = [...list].sort((a, b) => price(a) - price(b));
  else if (f.sort === 'price_desc') list = [...list].sort((a, b) => (b.pricePerDay ?? -1) - (a.pricePerDay ?? -1));
  else {
    const rank = new Map(featuredIds.map((id, i) => [id, i]));
    list = [...list].sort((a, b) => (rank.get(a.id) ?? 99) - (rank.get(b.id) ?? 99));
  }
  return list;
}

export const activeFilterCount = (f) =>
  (f.category ? 1 : 0) + (f.priceMax != null ? 1 : 0) + (f.features?.length || 0);

// ─── Contatti ────────────────────────────────────────────────────────────

export function contactLinks(store, { car } = {}) {
  const { whatsapp, phone, email } = store?.contacts || {};
  let msg = `Ciao ${store?.name || ''}, ti scrivo dalla tua vetrina su MoviQ`;
  if (car) msg += ` per la ${car.brand} ${car.model}${car.year ? ' ' + car.year : ''}`;
  msg += '.';
  return {
    waUrl: whatsapp ? `https://wa.me/${whatsapp}?text=${encodeURIComponent(msg)}` : null,
    telUrl: phone ? `tel:${phone}` : null,
    mailUrl: email ? `mailto:${email}` : null,
  };
}

// ─── Validazione bozza ───────────────────────────────────────────────────

// Errori per campo (codici, tradotti nella UI). ownCarIds = auto pubblicate del titolare.
export function validateSettings(settings, { ownCarIds = [] } = {}) {
  const s = settings || {};
  const errors = {};
  const slugErr = slugError(s.slug);
  if (slugErr) errors.slug = slugErr;
  if ((s.tagline || '').length > LIMITS.tagline) errors.tagline = 'too_long';
  if ((s.description || '').length > LIMITS.description) errors.description = 'too_long';
  const year = num(s.foundedYear);
  if (s.foundedYear != null && s.foundedYear !== '' && (year == null || year < 1900 || year > new Date().getFullYear())) errors.foundedYear = 'range';
  const c = s.contacts || {};
  if (c.phone && !toE164(c.phone)) errors.phone = 'phone';
  if (c.whatsapp && !toWaNumber(c.whatsapp)) errors.whatsapp = 'phone';
  if (c.showEmail && c.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email)) errors.email = 'email';
  const he = hoursErrors(s.hours);
  if (Object.keys(he).length) errors.hours = he;
  if ((s.locations || []).length > LIMITS.locations) errors.locations = 'too_many';
  else if ((s.locations || []).some(l => !(l.label || '').trim() || !((l.address || '').trim() || (l.city || '').trim()))) errors.locations = 'incomplete';
  const featured = s.featuredCarIds || [];
  if (featured.length > MAX_FEATURED) errors.featuredCarIds = 'too_many';
  else if (featured.some(id => !ownCarIds.includes(id))) errors.featuredCarIds = 'not_owned';
  return errors;
}

// ─── SEO ─────────────────────────────────────────────────────────────────

const cut = (s, n) => (s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…');

export function seoMeta(store) {
  const city = store.locations[0]?.city || store.city;
  const count = store.cars.length;
  const title = `${store.name} · Autonoleggio${city ? ` a ${city}` : ''}`;
  const lead = store.tagline || store.description || `Noleggia un'auto da ${store.name}${city ? ` a ${city}` : ''}.`;
  const fleet = count ? ` ${count} ${count === 1 ? 'auto disponibile' : 'auto disponibili'}${store.cars.some(c => c.pricePerDay != null) ? ` da ${Math.min(...store.cars.map(c => c.pricePerDay ?? Infinity))}€/giorno` : ''}.` : '';
  const contact = store.contacts.whatsapp || store.contacts.phone ? ' Contatto diretto su WhatsApp o telefono.' : '';
  const lead155 = cut(lead.replace(/\s+/g, ' ').trim(), 155 - fleet.length - contact.length);
  return { title, description: `${lead155}${lead155.endsWith('.') || lead155.endsWith('…') ? '' : '.'}${fleet}${contact}`.trim() };
}

export function storefrontJsonLd(store, { siteUrl = SITE_URL } = {}) {
  const url = `${siteUrl}${storefrontPath(store.slug)}`;
  const prices = store.cars.map(c => c.pricePerDay).filter(p => p != null);
  const hours = [];
  for (const d of DAYS) for (const s of store.hours[d] || []) hours.push({ '@type': 'OpeningHoursSpecification', dayOfWeek: `https://schema.org/${SCHEMA_DAY[d]}`, opens: s.from, closes: s.to });
  const payments = [];
  if (store.policies.paymentCards?.length || store.policies.paymentDebit) payments.push('Credit Card');
  if (store.policies.paymentCash) payments.push('Cash');
  if (store.policies.paymentBankTransfer) payments.push('Bank Transfer');
  const address = (l) => ({
    '@type': 'PostalAddress',
    ...(l.address ? { streetAddress: l.address } : {}),
    ...(l.city ? { addressLocality: l.city } : {}),
    addressCountry: 'IT',
  });
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'AutoRental',
    '@id': `${url}#autorental`,
    name: store.name,
    url,
    ...(store.description ? { description: store.description } : {}),
    ...(store.logoUrl ? { logo: store.logoUrl } : {}),
    ...(store.coverUrl || store.logoUrl ? { image: store.coverUrl || store.logoUrl } : {}),
    ...(store.contacts.phone ? { telephone: store.contacts.phone } : {}),
    ...(store.contacts.email ? { email: store.contacts.email } : {}),
    ...(store.vatNumber ? { vatID: store.vatNumber } : {}),
    ...(store.foundedYear ? { foundingDate: String(store.foundedYear) } : {}),
    ...(store.locations.length ? { address: store.locations.length === 1 ? address(store.locations[0]) : store.locations.map(address) } : {}),
    ...(hours.length ? { openingHoursSpecification: hours } : {}),
    ...(payments.length ? { paymentAccepted: payments.join(', ') } : {}),
    ...(prices.length ? { priceRange: `${Math.min(...prices)}–${Math.max(...prices)} € al giorno`, currenciesAccepted: 'EUR' } : {}),
    // Solo recensioni reali (vedi toPublicHost): mai un valore di ripiego.
    ...(store.rating && store.reviewsCount > 0 ? {
      aggregateRating: { '@type': 'AggregateRating', ratingValue: store.rating, reviewCount: store.reviewsCount, bestRating: 5, worstRating: 1 },
    } : {}),
  };
  if (store.cars.length) {
    ld.makesOffer = store.cars.slice(0, 30).map(c => ({
      '@type': 'Offer',
      url: `${siteUrl}/auto/${c.id}`,
      ...(c.pricePerDay != null ? { price: c.pricePerDay, priceCurrency: 'EUR', priceSpecification: { '@type': 'UnitPriceSpecification', price: c.pricePerDay, priceCurrency: 'EUR', unitText: 'giorno' } } : {}),
      itemOffered: { '@type': 'Car', name: `${c.brand} ${c.model}${c.year ? ` ${c.year}` : ''}`, brand: { '@type': 'Brand', name: c.brand }, ...(c.fuel ? { fuelType: c.fuel } : {}), ...(c.seats ? { seatingCapacity: c.seats } : {}) },
    }));
  }
  return ld;
}

export function breadcrumbItems(store) {
  return [
    { name: 'MoviQ', path: '/' },
    { name: 'Noleggio auto', path: '/cerca' },
    { name: store.name, path: storefrontPath(store.slug) },
  ];
}

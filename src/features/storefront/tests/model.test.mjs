// node --test src/features/storefront/tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  slugify, slugError, normalizeHours, hoursErrors, openState, toPublicHost, toPublicCar, buildStorefront,
  filterCars, catalogFacets, contactLinks, validateSettings, seoMeta, storefrontJsonLd, HOST_SELECT, CAR_SELECT,
} from '../services/storefrontModel.js';
import { parseCampaignContext, trackStorefront, registerStorefrontSink } from '../services/tracking.js';

// Riga completa della tabella hosts con tutti i campi riservati valorizzati.
const FULL_HOST_ROW = {
  id: 'napoli-rent', name: 'Napoli Rent', city: 'Napoli', rating: 4.7, reviews_count: 12, since: 'gen 2024', response_time: '~1h',
  verified: true, status: 'verified', description: 'Noleggio a Napoli.', logo_url: null, business_email: 'info@esempio.test',
  business_phone: '081 123 4567', whatsapp: '333 123 4567', vat_number: 'IT01234567890', terms: 'Pieno per pieno.',
  payment_cards: ['visa'], payment_debit: true, payment_cash: false, payment_cash_limit_eur: 5000, payment_bank_transfer: true,
  bank_iban: 'IT60X0542811101000000123456', bank_bic: 'BPMOIT22', bank_holder: 'Mario Rossi', owner_user_id: '00000000-0000-0000-0000-000000000001',
  moderation_notes: 'nota interna', legal_name: 'Rossi Srl', fiscal_code: 'RSSMRA80A01F839X', id_document_number: 'AA1234567',
  id_document_path: 'docs/id.pdf', insurance_policy_number: 'POL-1', kyc_status: 'approved', kyc_rejection_reason: null, is_demo: false,
};
const SECRETS = ['IT60X0542811101000000123456', 'BPMOIT22', 'Mario Rossi', '00000000-0000-0000-0000-000000000001', 'nota interna', 'Rossi Srl', 'RSSMRA80A01F839X', 'AA1234567', 'docs/id.pdf', 'POL-1', 'approved'];

const car = (id, extra = {}) => toPublicCar({
  id, brand: 'Fiat', model: id, year: 2022, category: 'citycar', fuel: 'Benzina', transmission: 'Manuale', seats: 5,
  price_per_day: 30, deposit: 200, host_id: 'napoli-rent', images: [], license_plate: 'AB123CD', internal_notes: 'segreto', ...extra,
});

test('slug: normalizzazione e validazione', () => {
  assert.equal(slugify('  Autonoleggio Città & Mare!! '), 'autonoleggio-citta-e-mare');
  assert.equal(slugError('ab'), 'too_short');
  assert.equal(slugError('admin'), 'reserved');
  assert.equal(slugError('Napoli_Rent'), 'format');
  assert.equal(slugError('napoli-rent'), null);
});

test('orari: normalizzazione, errori e stato di apertura nel fuso di Roma', () => {
  const h = normalizeHours({ mon: [{ from: '09:00', to: '13:00' }, { from: '15:00', to: '19:00' }, { from: '20:00', to: '21:00' }], tue: [{ from: '18:00', to: '09:00' }] });
  assert.equal(h.mon.length, 2);
  assert.deepEqual(h.tue, []);
  assert.deepEqual(hoursErrors({ mon: [{ from: '09:00', to: '14:00' }, { from: '13:00', to: '19:00' }] }), { mon: 'overlap' });
  assert.deepEqual(hoursErrors({ tue: [{ from: '19:00', to: '09:00' }] }), { tue: 'order' });
  // Lunedì 4 gennaio 2027, 10:00 a Roma = 09:00 UTC.
  assert.deepEqual(openState(h, new Date('2027-01-04T09:00:00Z')), { open: true, closesAt: '13:00' });
  assert.equal(openState(h, new Date('2027-01-04T12:30:00Z')).opensAt, '15:00');
  assert.deepEqual({ ...openState(h, new Date('2027-01-05T09:00:00Z')) }, { open: false, opensDay: 'mon', opensAt: '09:00', today: false });
  assert.equal(openState({}, new Date()), null);
});

test('dati pubblici: nessun campo riservato, anche partendo dalla riga completa', () => {
  const pub = toPublicHost(FULL_HOST_ROW);
  const store = buildStorefront(pub, null, [car('panda')]);
  const json = JSON.stringify({ pub, store, ld: storefrontJsonLd(store) });
  for (const s of SECRETS) assert.ok(!json.includes(s), `trapelato: ${s}`);
  assert.ok(!json.includes('AB123CD') && !json.includes('segreto'), 'dati riservati del veicolo');
  assert.ok(!HOST_SELECT.includes('iban') && !HOST_SELECT.includes('owner') && !HOST_SELECT.includes('legal'));
  assert.ok(!CAR_SELECT.includes('license_plate') && !CAR_SELECT.includes('internal_notes'));
  // L'email del profilo compare solo se il titolare la rende pubblica.
  assert.equal(store.contacts.email, null);
  assert.equal(buildStorefront(pub, { contacts: { showEmail: true } }, []).contacts.email, 'info@esempio.test');
});

test('valutazione solo con recensioni reali', () => {
  const none = toPublicHost({ ...FULL_HOST_ROW, rating: 4.9, reviews_count: 0 });
  assert.equal(none.rating, null);
  const store = buildStorefront(none, null, []);
  assert.equal(storefrontJsonLd(store).aggregateRating, undefined);
  const real = buildStorefront(toPublicHost(FULL_HOST_ROW), null, []);
  assert.deepEqual(storefrontJsonLd(real).aggregateRating, { '@type': 'AggregateRating', ratingValue: 4.7, reviewCount: 12, bestRating: 5, worstRating: 1 });
});

test('vetrina: ripieghi sul profilo e auto in evidenza solo tra quelle pubblicate', () => {
  const pub = toPublicHost(FULL_HOST_ROW);
  const cars = [car('panda'), car('500')];
  const s = buildStorefront(pub, { featuredCarIds: ['500', 'altrui'], contacts: { phone: '' } }, cars);
  assert.deepEqual(s.featured.map(c => c.id), ['500']);
  assert.equal(s.contacts.phone, '+390811234567');
  assert.equal(s.contacts.whatsapp, '393331234567');
  assert.equal(s.description, 'Noleggio a Napoli.');
  assert.deepEqual(s.locations, [{ label: 'Sede', address: '', city: 'Napoli' }]);
  const other = buildStorefront(pub, null, [car('x', { host_id: 'altro' })]);
  assert.equal(other.cars.length, 0, 'auto di un altro noleggiatore');
});

test('catalogo: filtri, ordinamento e stati vuoti', () => {
  const cars = [
    car('a', { price_per_day: 50, transmission: 'Automatico', category: 'suv' }),
    car('b', { price_per_day: 25 }),
    car('c', { price_per_day: 40, fuel: 'Elettrica', seats: 7, deposit: 0 }),
    car('d', { price_per_day: null }),
  ];
  assert.deepEqual(filterCars(cars, { sort: 'price_asc' }).map(c => c.id), ['b', 'c', 'a', 'd']);
  assert.deepEqual(filterCars(cars, { sort: 'price_desc' }).map(c => c.id), ['a', 'c', 'b', 'd']);
  assert.deepEqual(filterCars(cars, { priceMax: 40 }).map(c => c.id), ['b', 'c']);
  assert.deepEqual(filterCars(cars, { category: 'suv' }).map(c => c.id), ['a']);
  assert.deepEqual(filterCars(cars, { features: ['electric', 'seats7', 'noDeposit'] }).map(c => c.id), ['c']);
  assert.deepEqual(filterCars(cars, { features: ['automatic'], category: 'citycar' }), []);
  assert.deepEqual(filterCars(cars, {}, ['c', 'a']).slice(0, 2).map(c => c.id), ['c', 'a']);
  const f = catalogFacets(cars);
  assert.deepEqual(f.categories, ['citycar', 'suv']);
  assert.deepEqual(f.features.sort(), ['automatic', 'electric', 'noDeposit', 'seats7']);
  assert.deepEqual([f.priceMin, f.priceMax], [25, 50]);
  assert.deepEqual(catalogFacets([]), { categories: [], features: [], priceMin: null, priceMax: null });
});

test('contatti: link WhatsApp, telefono e messaggio precompilato', () => {
  const s = buildStorefront(toPublicHost(FULL_HOST_ROW), null, []);
  const l = contactLinks(s, { car: { brand: 'Fiat', model: 'Panda', year: 2022 } });
  assert.equal(l.telUrl, 'tel:+390811234567');
  assert.ok(l.waUrl.startsWith('https://wa.me/393331234567?text='));
  assert.ok(decodeURIComponent(l.waUrl).includes('vetrina su MoviQ per la Fiat Panda 2022'));
  const none = contactLinks(buildStorefront(toPublicHost({ ...FULL_HOST_ROW, business_phone: null, whatsapp: 'abc' }), null, []));
  assert.deepEqual(none, { waUrl: null, telUrl: null, mailUrl: null });
});

test('validazione della bozza', () => {
  const ok = { slug: 'napoli-rent', tagline: '', description: '', contacts: { phone: '081 1234567', whatsapp: '' }, hours: {}, locations: [], featuredCarIds: ['a'] };
  assert.deepEqual(validateSettings(ok, { ownCarIds: ['a'] }), {});
  const bad = validateSettings({
    slug: 'A', tagline: 'x'.repeat(91), foundedYear: 1800, contacts: { phone: '12', whatsapp: 'no', showEmail: true, email: 'x@' },
    hours: { mon: [{ from: '10:00', to: '09:00' }] }, locations: [{ label: '', address: 'Via Roma' }], featuredCarIds: ['altrui'],
  }, { ownCarIds: ['a'] });
  assert.deepEqual(Object.keys(bad).sort(), ['email', 'featuredCarIds', 'foundedYear', 'hours', 'locations', 'phone', 'slug', 'tagline', 'whatsapp']);
  assert.equal(validateSettings({ ...ok, featuredCarIds: ['a', 'b', 'c', 'd', 'e'] }, { ownCarIds: ['a', 'b', 'c', 'd', 'e'] }).featuredCarIds, 'too_many');
});

test('SEO: meta entro 155 caratteri e JSON-LD AutoRental', () => {
  const s = buildStorefront(toPublicHost(FULL_HOST_ROW), {
    slug: 'napoli-rent', description: 'Parola '.repeat(60), hours: { mon: [{ from: '09:00', to: '13:00' }] },
    locations: [{ label: 'Sede', address: 'Via Toledo 1', city: 'Napoli' }],
  }, [car('panda'), car('500', { price_per_day: 45 })]);
  const m = seoMeta(s);
  assert.equal(m.title, 'Napoli Rent · Autonoleggio a Napoli');
  assert.ok(m.description.length <= 155, `description lunga ${m.description.length}`);
  assert.ok(m.description.includes('2 auto disponibili da 30€/giorno'));
  const ld = storefrontJsonLd(s);
  assert.equal(ld['@type'], 'AutoRental');
  assert.equal(ld.url, 'https://moviq.it/autonoleggio/napoli-rent');
  assert.equal(ld.address.streetAddress, 'Via Toledo 1');
  assert.equal(ld.openingHoursSpecification[0].dayOfWeek, 'https://schema.org/Monday');
  assert.equal(ld.priceRange, '30–45 € al giorno');
  assert.equal(ld.makesOffer.length, 2);
  assert.equal(ld.paymentAccepted, 'Credit Card, Bank Transfer');
});

test('campagne: parametri ADV, UTM e provenienza senza percorso', () => {
  assert.deepEqual(parseCampaignContext('?cmp=c-1&dlv=d-9&utm_source=google&gclid=x', 'https://www.google.com/search?q=mario', 'moviq.it'), {
    campaignId: 'c-1', deliveryId: 'd-9', utmSource: 'google', googleClick: true, referrerHost: 'www.google.com', source: 'moviq_adv',
  });
  assert.equal(parseCampaignContext('?utm_source=newsletter').source, 'campaign');
  assert.equal(parseCampaignContext('', 'https://moviq.it/cerca', 'moviq.it').source, 'direct');
  assert.equal(parseCampaignContext('?cmp=<script>').campaignId, undefined, 'valori non validi scartati');
});

test('eventi: formato del contratto track, anteprime escluse', () => {
  const seen = [];
  const off = registerStorefrontSink(e => seen.push(e));
  const e = trackStorefront('whatsapp_click', { hostId: 'napoli-rent', campaign: { campaignId: 'c-1', deliveryId: 'd-9', source: 'moviq_adv' } });
  assert.equal(seen.length, 1);
  assert.equal(e.kind, 'whatsapp_click');
  assert.equal(e.deliveryId, 'd-9');
  assert.match(e.eventId, /^[\w-]{8,}/);
  assert.equal(trackStorefront('storefront_view', { hostId: 'napoli-rent', enabled: false }), null);
  assert.equal(trackStorefront('addebito', { hostId: 'napoli-rent' }), null, 'solo eventi previsti');
  assert.equal(seen.length, 1);
  off();
});

// node --test src/features/advertising/tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  totalCents, formatEuro, eurosToCents, romeToday, addDays, lastDay, diffDays, daysLeft, containsLink,
  validateStep, validateAll, firstIncompleteStep, campaignActions, duplicateDraft, normalizeCampaign, draftPayload,
  destinationPath, destinationFor, buildAd, summarize, groupCampaigns, ctr, formatCtr, emptyDraft, suggestedName,
} from '../services/campaignModel.js';

const config = {
  minDailyCents: 300, maxDailyCents: 50000, minDays: 7, maxDays: 90, leadDays: 1,
  dailyOptionsCents: [300, 500, 1000, 2000], durationOptions: [7, 15, 30], radiusOptionsKm: [5, 10, 20, 30, 50], maxRadiusKm: 50, maxFleetCars: 6,
};
const today = '2027-01-10';
const opts = { config, ownCarIds: ['polo', 'c3'], today };
const area = { placeId: 'it-napoli', label: 'Napoli (NA)', center: [40.85, 14.27], radiusKm: 20 };
const full = (patch = {}) => normalizeCampaign({
  name: 'Prova', format: 'vehicle', carIds: ['c3'], area, schedule: { startMode: 'asap', days: 15 }, dailyCents: 500, ...patch,
});

test('investimento: centesimi interi, giorni × budget giornaliero', () => {
  assert.equal(totalCents(500, 15), 7500);
  const eur = (c) => formatEuro(c).replace(/\s/g, ' ');
  assert.equal(eur(7500), '75 €');
  assert.equal(eur(1250), '12,50 €');
  assert.equal(totalCents(500, 0), 0);
  assert.equal(totalCents(4.5, 10), 0, 'niente importi frazionari');
  assert.equal(eurosToCents('12,5'), 1250);
  assert.equal(eurosToCents('7'), 700);
  assert.equal(eurosToCents('1.234,00'), null);
  assert.equal(eurosToCents('abc'), null);
});

test('date: giorno commerciale di Roma e periodo incluso', () => {
  // 23:30 UTC del 31 dicembre è già il 1° gennaio a Roma.
  assert.equal(romeToday(new Date('2026-12-31T23:30:00Z')), '2027-01-01');
  assert.equal(romeToday(new Date('2027-07-01T21:59:00Z')), '2027-07-01');
  assert.equal(romeToday(new Date('2027-07-01T22:01:00Z')), '2027-07-02');
  assert.equal(lastDay('2027-02-01', 15), '2027-02-15');
  assert.equal(addDays('2027-03-27', 2), '2027-03-29', 'cambio ora legale');
  assert.equal(diffDays('2027-02-27', '2027-03-01'), 2);
  const active = normalizeCampaign({ status: 'active', schedule: { days: 15 }, period: { start: '2027-01-05', endExclusive: '2027-01-20' } });
  assert.equal(daysLeft(active, '2027-01-10'), 10);
  assert.equal(daysLeft(active, '2027-01-19'), 1);
  assert.equal(daysLeft({ ...active, status: 'review' }, today), null);
});

test('validazione dei passaggi e proprietà delle auto', () => {
  assert.deepEqual(validateStep('format', emptyDraft(config), opts), { format: 'required' });
  assert.deepEqual(validateStep('creative', full(), opts), {});
  assert.equal(validateStep('creative', full({ carIds: [] }), opts).cars, 'pick_one');
  assert.equal(validateStep('creative', full({ carIds: ['m3'] }), opts).cars, 'not_owned', 'auto di un altro noleggiatore');
  assert.equal(validateStep('creative', full({ format: 'fleet', carIds: ['c3'] }), opts).cars, 'pick_two');
  assert.deepEqual(validateStep('creative', full({ format: 'fleet', carIds: ['c3', 'polo'] }), opts), {});
  assert.equal(validateStep('creative', full({ format: 'fleet', carIds: ['c3', 'polo', 'm3'] }), opts).cars, 'not_owned');
  const display = full({ format: 'display', carIds: [], creative: { title: '', description: '', cta: null, imageUrl: null } });
  display.creative.title = 'x'.repeat(61); // stato del modulo: non ancora normalizzato
  assert.deepEqual(validateStep('creative', display, opts), { image: 'required', title: 'too_long', cta: 'required' });
  const dest = full({ format: 'display', carIds: [], creative: { title: 'Ok', cta: 'see_offer', imageUrl: 'data:image/jpeg;base64,AA', destination: { type: 'vehicle', carId: 'm3' } } });
  assert.equal(validateStep('creative', dest, opts).destination, 'vehicle');
  assert.equal(validateStep('area', full({ area: null }), opts).place, 'required');
  assert.equal(validateStep('area', full({ area: { ...area, radiusKm: 80 } }), opts).radius, 'invalid');
});

test('niente link esterni nei testi', () => {
  for (const t of ['Vai su www.autoluca.it', 'https://x.y', 'Scrivi a info@autoluca.it', 'autoluca.com', 'wa.me/39333', 'promo su bit.ly/abc']) {
    assert.ok(containsLink(t), t);
  }
  for (const t of ['Weekend a 25€ al giorno', 'Sesto S.G. e Milano', 'Dalle 8.30 alle 19', 'Citroën C3 · 2021']) {
    assert.ok(!containsLink(t), t);
  }
  const bad = full({ format: 'display', carIds: [], creative: { title: 'Sconti su autoluca.it', description: 'www.x.it', cta: 'see_offer', imageUrl: 'data:image/jpeg;base64,AA' } });
  const e = validateStep('creative', bad, opts);
  assert.equal(e.title, 'link');
  assert.equal(e.description, 'link');
  assert.equal(validateStep('summary', full({ name: 'Vedi www.x.it' }), opts).name, 'link');
});

test('destinazioni solo interne, calcolate dal formato', () => {
  assert.equal(destinationPath({ type: 'store' }, { slug: 'autoluca-sesto' }), '/autonoleggio/autoluca-sesto');
  assert.equal(destinationPath({ type: 'fleet' }, { slug: 'autoluca-sesto' }), '/autonoleggio/autoluca-sesto#sf-fleet');
  assert.equal(destinationPath({ type: 'vehicle', carId: 'c3' }), '/auto/c3');
  assert.equal(destinationPath({ type: 'url', href: 'https://evil.example' }, { slug: 'x' }), null);
  assert.deepEqual(destinationFor(full()), { type: 'vehicle', carId: 'c3' });
  const raw = normalizeCampaign({ format: 'display', creative: { destination: { type: 'url', carId: null, href: 'https://x' } } });
  assert.deepEqual(raw.creative.destination, { type: 'store', carId: null }, 'tipo sconosciuto scartato');
  assert.ok(!('href' in draftPayload(raw).creative.destination));
});

test('budget: minimi e massimi dall’adapter', () => {
  assert.equal(validateStep('budget', full({ dailyCents: 200 }), opts).daily, 'too_low');
  assert.equal(validateStep('budget', full({ dailyCents: 60000 }), opts).daily, 'too_high');
  assert.equal(validateStep('budget', full({ schedule: { startMode: 'asap', days: 3 } }), opts).days, 'too_short');
  assert.equal(validateStep('budget', full({ schedule: { startMode: 'date', startDate: today, days: 7 } }), opts).startDate, 'too_soon');
  assert.deepEqual(validateStep('budget', full({ schedule: { startMode: 'date', startDate: '2027-01-11', days: 7 } }), opts), {});
  const other = { ...opts, config: { ...config, minDailyCents: 100, minDays: 1 } };
  assert.deepEqual(validateStep('budget', full({ dailyCents: 150, schedule: { startMode: 'asap', days: 2 } }), other), {}, 'nessun minimo nel codice');
});

test('riapertura della bozza dal primo passaggio incompleto', () => {
  assert.equal(firstIncompleteStep(emptyDraft(config), opts), 0);
  assert.equal(firstIncompleteStep(full({ area: null }), opts), 2);
  assert.equal(firstIncompleteStep(full({ name: '' }), opts), 4);
  assert.deepEqual(validateAll(full(), opts), {});
});

test('azioni per stato: niente modifiche economiche dopo l’invio', () => {
  const period = { start: '2027-01-05', endExclusive: '2027-01-20' };
  const has = (status, extra = {}) => [...campaignActions(normalizeCampaign({ status, schedule: { days: 15 }, ...extra }), today)].sort();
  assert.deepEqual(has('draft'), ['delete', 'duplicate', 'edit', 'view']);
  assert.deepEqual(has('review'), ['duplicate', 'view']);
  assert.deepEqual(has('approved'), ['duplicate', 'view']);
  assert.deepEqual(has('active', { period }), ['duplicate', 'pause', 'view']);
  assert.deepEqual(has('paused', { period }), ['duplicate', 'resume', 'view']);
  assert.deepEqual(has('paused', { period: { start: '2026-12-01', endExclusive: '2027-01-10' } }), ['duplicate', 'view'], 'periodo scaduto: niente ripresa');
  assert.deepEqual(has('ended', { period }), ['recreate', 'view']);
  assert.deepEqual(has('suspended', { period }), ['duplicate', 'view']);
  const copy = duplicateDraft(normalizeCampaign({ id: 'x', status: 'ended', name: 'Ottobre', period, payment: { status: 'paid' }, schedule: { startMode: 'date', startDate: '2026-10-01', days: 7 }, stats: { impressions: 5 } }));
  assert.equal(copy.status, 'draft');
  assert.equal(copy.id, null);
  assert.equal(copy.period, null);
  assert.equal(copy.stats, null);
  assert.equal(copy.schedule.startMode, 'asap', 'date da rifare');
  assert.equal(copy.name, 'Ottobre (copia)');
});

test('whitelist: i dati economici interni non arrivano alla UI', () => {
  const c = normalizeCampaign({ id: 'a', status: 'scheduled', dailyCents: 500, schedule: { days: 15 }, google: 3000, bps: 4000, internal: 4500, policy_id: 'p', otherHosts: [{ dailyCents: 900 }], order: { google: 3000 } });
  const json = JSON.stringify(c);
  for (const k of ['google', 'bps', 'internal', 'policy', 'otherHosts', 'order']) assert.ok(!json.includes(k), k);
  assert.equal(c.totalCents, 7500);
  const ad = buildAd(full({ format: 'fleet', carIds: ['c3', 'polo'] }), { brand: { hostId: 'autoluca', name: 'AutoLuca', slug: 'autoluca-sesto', rating: 4.9, reviewsCount: 0, phone: '+39', vatNumber: 'IT1' }, cars: [{ id: 'c3', brand: 'Citroën', model: 'C3' }, { id: 'polo', brand: 'VW', model: 'Polo' }] });
  assert.equal(ad.label, 'Sponsorizzato');
  assert.equal(ad.href, '/autonoleggio/autoluca-sesto#sf-fleet');
  assert.deepEqual(ad.cars.map(x => x.id), ['c3', 'polo'], 'ordine del carosello');
  assert.equal(ad.host.rating, null, 'voto solo con recensioni reali');
  const adJson = JSON.stringify(ad);
  for (const k of ['dailyCents', 'totalCents', 'vatNumber', 'phone']) assert.ok(!adJson.includes(k), k);
});

test('riepilogo, gruppi e CTR', () => {
  const list = [
    normalizeCampaign({ id: '1', status: 'active', dailyCents: 500, schedule: { days: 15 }, payment: { status: 'paid' }, stats: { impressions: 1000, clicks: 30 } }),
    normalizeCampaign({ id: '2', status: 'approved', dailyCents: 300, schedule: { days: 10 } }),
    normalizeCampaign({ id: '3', status: 'draft', dailyCents: 300, schedule: { days: 10 } }),
    normalizeCampaign({ id: '4', status: 'suspended', dailyCents: 300, schedule: { days: 10 }, payment: { status: 'paid' }, stats: { impressions: 0, clicks: 0 } }),
  ];
  const s = summarize(list);
  assert.equal(s.investedCents, 7500 + 3000);
  assert.equal(s.awaitingCents, 3000);
  assert.equal(s.impressions, 1000);
  assert.equal(formatCtr(s.ctr), '3,0%');
  assert.equal(ctr(0, 0), null);
  assert.equal(formatCtr(null), '—');
  assert.deepEqual(groupCampaigns(list).map(g => g.id), ['approved', 'active', 'paused', 'draft']);
});

test('nome proposto', () => {
  assert.equal(suggestedName(full(), { cars: [{ id: 'c3', brand: 'Citroën', model: 'C3' }] }), 'Citroën C3 · Napoli (NA)');
  assert.equal(suggestedName(full({ format: 'brand', carIds: [] }), { hostName: 'AutoLuca' }), 'AutoLuca · Napoli (NA)');
});

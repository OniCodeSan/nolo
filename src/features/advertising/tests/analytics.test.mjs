// Test della dashboard del noleggiatore (ADV-07A): node --test src/features/advertising/tests/analytics.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  resolvePeriod, previousPeriod, metrics, delta, formatDelta, deltaTone, kpiValues, fillSeries, hourBands, topPlaces, funnel,
  sortRows, searchRows, paginate, campaignRows, vehicleRows, buildSuggestions, normalizeHostReport, normalizePayment, normalizeHistory,
  matchCampaign, filterOptions, fmt, safeDiv, SUGGESTION_RULES,
} from '../analytics/analyticsModel.js';
import { toCsv, csvCell, csvFileName } from '../reports/csv.js';
import { campaignReportRows, campaignReportCsv } from '../reports/campaignReport.js';
import { campaignFacts, aggregate, historyOf } from '../preview/dashboard/mockAnalytics.js';
import { normalizeCampaign } from '../services/campaignModel.js';

const nb = (s) => String(s).replace(/\u00a0/g, ' ');
const TODAY = '2027-01-02';

test('periodi predefiniti in giorni Europe/Rome, estremi inclusi', () => {
  assert.deepEqual(resolvePeriod('today', { today: TODAY }), { from: TODAY, to: TODAY, days: 1 });
  assert.deepEqual(resolvePeriod('yesterday', { today: TODAY }), { from: '2027-01-01', to: '2027-01-01', days: 1 });
  assert.deepEqual(resolvePeriod('last7', { today: TODAY }), { from: '2026-12-27', to: TODAY, days: 7 });
  assert.equal(resolvePeriod('last15', { today: TODAY }).days, 15);
  assert.equal(resolvePeriod('last30', { today: TODAY }).from, '2026-12-04');
  assert.equal(resolvePeriod('last90', { today: TODAY }).days, 90);
  assert.deepEqual(resolvePeriod('thisMonth', { today: TODAY }), { from: '2027-01-01', to: TODAY, days: 2 });
  assert.deepEqual(resolvePeriod('prevMonth', { today: TODAY }), { from: '2026-12-01', to: '2026-12-31', days: 31 });
  assert.deepEqual(resolvePeriod('prevMonth', { today: '2028-03-10' }), { from: '2028-02-01', to: '2028-02-29', days: 29 });
});

test('intervallo personalizzato validato', () => {
  assert.deepEqual(resolvePeriod('custom', { today: TODAY, from: '2026-12-10', to: '2026-12-20' }), { from: '2026-12-10', to: '2026-12-20', days: 11 });
  assert.ok(resolvePeriod('custom', { today: TODAY, from: '2026-12-20', to: '2026-12-10' }).error);
  assert.ok(resolvePeriod('custom', { today: TODAY, from: '2026-12-20', to: '2027-01-05' }).error, 'niente giorni futuri');
  assert.ok(resolvePeriod('custom', { today: TODAY, from: '2025-01-01', to: '2026-12-31' }).error, 'massimo 366 giorni');
  assert.ok(resolvePeriod('custom', { today: TODAY }).error);
  assert.ok(resolvePeriod('boh', { today: TODAY }).error);
});

test('periodo precedente equivalente', () => {
  const p7 = resolvePeriod('last7', { today: TODAY });
  assert.deepEqual(previousPeriod(p7, 'last7'), { from: '2026-12-20', to: '2026-12-26', days: 7 });
  assert.deepEqual(previousPeriod(resolvePeriod('today', { today: TODAY }), 'today'), { from: '2027-01-01', to: '2027-01-01', days: 1 });
  assert.deepEqual(previousPeriod(resolvePeriod('thisMonth', { today: TODAY }), 'thisMonth'), { from: '2026-12-01', to: '2026-12-02', days: 2 });
  // 31 marzo: il mese prima ha 28 giorni, non si sconfina in marzo.
  assert.deepEqual(previousPeriod(resolvePeriod('thisMonth', { today: '2027-03-31' }), 'thisMonth'), { from: '2027-02-01', to: '2027-02-28', days: 28 });
  assert.deepEqual(previousPeriod(resolvePeriod('prevMonth', { today: TODAY }), 'prevMonth'), { from: '2026-11-01', to: '2026-11-30', days: 30 });
  assert.equal(previousPeriod({ error: 'x' }, 'custom'), null);
});

test('CTR, costo per clic e per contatto, divisione per zero', () => {
  const m = metrics({ impressions: 2000, clicks: 50, whatsapp: 6, phone: 4, spendCents: 7500 });
  assert.equal(m.contacts, 10);
  assert.equal(m.ctr, 0.025);
  assert.equal(m.cpcCents, 150);
  assert.equal(m.cpaCents, 750);
  const z = metrics({ impressions: 0, clicks: 0, whatsapp: 0, phone: 0, spendCents: 7500 });
  assert.equal(z.ctr, null);
  assert.equal(z.cpcCents, null);
  assert.equal(z.cpaCents, null);
  assert.equal(metrics({}).ctr, null);
  assert.equal(safeDiv(5, 0), null);
  assert.equal(safeDiv(NaN, 2), null);
  assert.equal(fmt.euro(null), '—');
  assert.equal(fmt.ctr(null), '—');
  assert.equal(nb(fmt.euro(750)), '7,50 €');
});

test('variazione rispetto al periodo precedente', () => {
  assert.equal(delta(120, 100), 0.2);
  assert.equal(delta(5, 0), null, 'nessun dato prima: nessuna percentuale inventata');
  assert.equal(delta(null, 10), null);
  assert.equal(formatDelta(0.125), '+12,5%');
  assert.equal(formatDelta(-0.04), '−4,0%');
  assert.equal(formatDelta(null), '—');
  assert.equal(deltaTone('clicks', 0.1), 'success');
  assert.equal(deltaTone('cpaCents', 0.1), 'alert', 'costo in aumento');
  assert.equal(deltaTone('cpaCents', -0.1), 'success');
  assert.equal(deltaTone('clicks', null), 'neutral');
});

test('card degli indicatori: 11 metriche, trattino quando non calcolabili', () => {
  const k = kpiValues({ totals: { impressions: 0, clicks: 0, storeVisits: 0, vehicleViews: 0, whatsapp: 0, phone: 0, spendCents: 0 }, previousTotals: null, activeCampaigns: 1 });
  assert.equal(k.length, 11);
  const by = Object.fromEntries(k.map(x => [x.key, x]));
  assert.equal(by.ctr.text, '—');
  assert.equal(by.cpcCents.text, '—');
  assert.equal(by.cpaCents.text, '—');
  assert.equal(by.activeCampaigns.noDelta, true);
  assert.equal(by.impressions.delta, null);
  assert.match(by.contacts.hint, /Non sono prenotazioni/);
  const labels = k.map(x => x.label).join(' ');
  assert.doesNotMatch(labels, /prenotazion|clienti acquisiti/i, 'i clic di contatto non sono chiamati prenotazioni');
});

test('serie completa, fasce orarie, località, imbuto', () => {
  const s = fillSeries([{ day: '2027-01-01', impressions: 10, whatsapp: 1, phone: 2 }], { from: '2026-12-31', to: '2027-01-02', days: 3 });
  assert.deepEqual(s.map(r => r.day), ['2026-12-31', '2027-01-01', '2027-01-02']);
  assert.equal(s[0].impressions, 0);
  assert.equal(s[1].contacts, 3);
  const hours = Array.from({ length: 24 }, (_, i) => ({ impressions: i, clicks: 1 }));
  const bands = hourBands(hours);
  assert.equal(bands.length, 7);
  assert.equal(bands.reduce((a, b) => a + b.impressions, 0), 276);
  assert.equal(bands.reduce((a, b) => a + b.clicks, 0), 24);
  const places = topPlaces(Array.from({ length: 9 }, (_, i) => ({ key: `p${i}`, label: `P${i}`, impressions: 10 - i, clicks: 0 })), 6);
  assert.equal(places.length, 7);
  assert.equal(places.at(-1).label, 'Altre località');
  assert.equal(places.at(-1).impressions, 4 + 3 + 2);
  const f = funnel({ impressions: 0, clicks: 0, whatsapp: 0, phone: 0 });
  assert.equal(f[1].rate, null);
  assert.equal(funnel({ impressions: 100, clicks: 4, whatsapp: 1, phone: 1 })[2].rate, 0.5);
});

test('ordinamento, ricerca e paginazione delle tabelle', () => {
  const rows = [{ n: 'Città', v: 3 }, { n: 'alfa', v: null }, { n: 'Beta', v: 10 }];
  assert.deepEqual(sortRows(rows, 'v', 'desc').map(r => r.v), [10, 3, null]);
  assert.deepEqual(sortRows(rows, 'v', 'asc').map(r => r.v), [3, 10, null], 'i mancanti restano in fondo');
  assert.deepEqual(sortRows(rows, 'n', 'asc').map(r => r.n), ['alfa', 'Beta', 'Città']);
  assert.equal(searchRows(rows, 'citta', ['n']).length, 1, 'ricerca senza accenti');
  assert.equal(searchRows(rows, '  ', ['n']).length, 3);
  const p = paginate(Array.from({ length: 23 }, (_, i) => i), 9, 10);
  assert.equal(p.page, 3);
  assert.equal(p.pages, 3);
  assert.deepEqual(p.rows, [20, 21, 22]);
  assert.equal(paginate([], 1, 10).pages, 1);
});

const c = (over) => normalizeCampaign({
  id: 'x', status: 'active', name: 'X', format: 'vehicle', carIds: ['polo'], dailyCents: 500, schedule: { startMode: 'asap', days: 15 },
  area: { placeId: 'it-milano', label: 'Milano (MI)', center: [45.46, 9.19], radiusKm: 20 },
  period: { start: '2026-12-25', endExclusive: '2027-01-09' }, payment: { status: 'paid' }, ...over,
});

test('righe del rendimento campagne e filtri', () => {
  const list = [c({ id: 'a' }), c({ id: 'b', status: 'draft', payment: { status: 'none' }, period: null }), c({ id: 'd', status: 'approved', payment: { status: 'none' }, period: null })];
  const report = { campaigns: [{ campaignId: 'a', impressions: 1000, clicks: 20, whatsapp: 2, phone: 2, spendCents: 4000 }] };
  const rows = campaignRows(report, list, TODAY);
  assert.deepEqual(rows.map(r => r.id), ['a', 'd'], 'le bozze non hanno rendimento');
  assert.equal(rows[0].totalCents, 7500);
  assert.equal(rows[1].totalCents, null, 'budget acquistato solo se pagato');
  assert.equal(rows[0].cpaCents, 1000);
  assert.equal(rows[1].ctr, null);
  assert.equal(rows[0].daysLeft, 7);
  assert.ok(matchCampaign(list[0], { campaignId: '', carId: 'polo', format: 'vehicle', areaId: 'it-milano', status: 'active' }));
  assert.ok(!matchCampaign(list[0], { carId: 'c3' }));
  assert.ok(!matchCampaign(list[0], { areaId: 'it-roma' }));
  const o = filterOptions(list, [{ id: 'polo', brand: 'Volkswagen', model: 'Polo' }, { id: 'c3', brand: 'Citroën', model: 'C3' }]);
  assert.deepEqual(o.cars.map(x => x.label), ['Volkswagen Polo'], 'solo auto sponsorizzate');
  assert.deepEqual(o.campaigns.map(x => x.id), ['a', 'd']);
});

test('suggerimenti solo con dati sufficienti', () => {
  const cars = [{ id: 'polo', brand: 'Volkswagen', model: 'Polo' }, { id: 'c3', brand: 'Citroën', model: 'C3' }];
  const ending = c({ id: 'e', name: 'In chiusura', schedule: { startMode: 'asap', days: 14 }, period: { start: '2026-12-22', endExclusive: '2027-01-05' } });
  const strong = { vehicles: [{ carId: 'c3', clicks: 30, impressions: 900 }, { carId: 'polo', clicks: 10, impressions: 800 }], campaigns: [] };
  const s = buildSuggestions({ report: strong, campaigns: [ending], cars, brand: { coverUrl: null, logoUrl: 'x' }, today: TODAY });
  assert.deepEqual(s.map(x => x.kind), ['ending', 'topVehicle', 'cover']);
  assert.match(s[0].title, /termina tra 3 giorni/);
  assert.match(s[1].title, /Citroën C3/);
  const weak = { vehicles: [{ carId: 'c3', clicks: 9, impressions: 90 }, { carId: 'polo', clicks: 2, impressions: 80 }], campaigns: [] };
  assert.equal(buildSuggestions({ report: weak, campaigns: [], cars, brand: { coverUrl: 'a', logoUrl: 'b' }, today: TODAY }).length, 0, `sotto ${SUGGESTION_RULES.topVehicleMinClicks} clic nessun confronto`);
  const close = { vehicles: [{ carId: 'c3', clicks: 20, impressions: 900 }, { carId: 'polo', clicks: 18, impressions: 800 }], campaigns: [] };
  assert.equal(buildSuggestions({ report: close, cars, brand: null, today: TODAY }).length, 0, 'differenza troppo piccola');
  const ctrReport = { vehicles: [], campaigns: [
    { campaignId: 'p', impressions: 1000, clicks: 50 }, { campaignId: 'q', impressions: 1000, clicks: 10 }, { campaignId: 'r', impressions: 100, clicks: 50 },
  ] };
  const ctr = buildSuggestions({ report: ctrReport, campaigns: [c({ id: 'p', name: 'Forte' }), c({ id: 'q', name: 'Debole' }), c({ id: 'r', name: 'Piccola' })], cars, today: '2026-12-26' });
  assert.equal(ctr.find(x => x.kind === 'ctr')?.campaignId, 'p', 'la campagna con poche visualizzazioni non conta');
  assert.equal(buildSuggestions({ report: { vehicles: [], campaigns: [{ campaignId: 'p', impressions: 1000, clicks: 50 }] }, campaigns: [c({ id: 'p' })], cars, today: '2026-12-26' }).length, 0, 'una campagna sola non ha media');
});

test('la risposta per il noleggiatore scarta ogni campo riservato', () => {
  const raw = {
    range: { from: '2026-12-01', to: '2026-12-31' }, simulated: true, activeCampaigns: 2,
    totals: { impressions: 10, clicks: 1, spendCents: 500, googleCents: 200, internalCents: 300, marginCents: 90 },
    previousTotals: { impressions: 5, bps: 4000 },
    series: [{ day: '2026-12-01', impressions: 10, google: 1 }], googleShare: 0.4, otherHosts: [{ id: 'carhub', dailyCents: 900 }], rotation: { weight: 0.6 },
    breakdowns: { device: [{ key: 'mobile', impressions: 7 }, { key: 'fax', impressions: 1 }], places: [{ key: 'it-milano', label: 'Milano', impressions: 10, policy: 'x' }] },
    campaigns: [{ campaignId: 'a', impressions: 10, allocation: 1 }], vehicles: [{ carId: 'polo', clicks: 1, ledger: 3 }],
  };
  const r = normalizeHostReport(raw);
  const json = JSON.stringify(r);
  assert.doesNotMatch(json, /google|internal|margin|bps|otherHosts|rotation|weight|policy|allocation|ledger/i);
  assert.equal(r.totals.spendCents, 500);
  assert.deepEqual(r.breakdowns.device.map(d => d.key), ['mobile']);
  assert.equal(r.breakdowns.weekday.length, 7);
  assert.equal(r.breakdowns.hour.length, 24);
  assert.equal(normalizeHostReport(null), null);
  const h = normalizeHistory([{ status: 'review', at: '2026-12-02T10:00:00Z', operator: 'admin@moviq.test' }, { status: 'draft', at: '2026-12-01T10:00:00Z' }, { at: 'x' }]);
  assert.deepEqual(h.map(x => x.status), ['draft', 'review']);
  assert.doesNotMatch(JSON.stringify(h), /operator|admin@/, 'nessuna identità degli operatori');
});

test('pagamenti: nessun documento fiscale inventato', () => {
  const p = normalizePayment({ id: 'p1', amountCents: 7500, status: 'weird', invoiceUrl: 'javascript:alert(1)', refunds: [{ amountCents: 1000, status: 'done' }], google: 3000 });
  assert.equal(p.status, 'pending');
  assert.equal(p.invoiceUrl, null);
  assert.equal(p.refunds[0].amountCents, 1000);
  assert.equal(p.google, undefined);
  assert.equal(normalizePayment({ id: 'p2', invoiceUrl: 'https://fatture.example/1.pdf' }).invoiceUrl, 'https://fatture.example/1.pdf');
  assert.equal(normalizePayment({}), null);
});

test('CSV per Excel italiano: separatore, decimali, BOM, formule neutralizzate', () => {
  const csv = toCsv([{ a: 'Citroën; "C3"', b: 1250, c: 0.0345, d: '=HYPERLINK("x")', e: null }], [
    { key: 'a', label: 'Nome' }, { key: 'b', label: 'Importo', type: 'cents' }, { key: 'c', label: 'CTR %', type: 'percent' }, { key: 'd', label: 'Nota' }, { key: 'e', label: 'Vuoto', type: 'cents' },
  ]);
  assert.ok(csv.startsWith('\uFEFFNome;Importo;CTR %;Nota;Vuoto\r\n'));
  assert.match(csv, /"Citroën; ""C3"""/);
  assert.match(csv, /;12,5;3,45;/);
  assert.match(csv, /;"'=HYPERLINK\(""x""\)";\r\n$/);
  assert.equal(csvCell(-3), '-3', 'i numeri negativi non sono formule');
  assert.equal(csvFileName('Report · Città', '2027-01-02'), 'moviq-report-citta-2027-01-02.csv');
});

test('report di campagna con riga di totale', () => {
  const report = { range: { from: '2027-01-01', to: '2027-01-02' }, series: [{ day: '2027-01-01', impressions: 100, clicks: 4, whatsapp: 1, phone: 1, spendCents: 500 }] };
  const rows = campaignReportRows(report);
  assert.equal(rows.length, 3);
  assert.equal(rows[1].impressions, 0);
  assert.equal(rows[2].day, 'Totale');
  assert.equal(rows[2].cpaCents, 250);
  assert.equal(rows[1].cpaCents, null);
  const csv = campaignReportCsv(report);
  assert.match(csv, /Totale;100;4;4;0;0;1;1;2;5;2,5/);
  assert.doesNotMatch(csv, /google|margine|quota/i);
  assert.deepEqual(campaignReportRows({ range: null }), []);
});

test('mock: il valore erogato di un giorno è il budget giornaliero, anche per la flotta', () => {
  const fleet = c({ id: 'f', format: 'fleet', carIds: ['polo', 'c3', 'clio'], dailyCents: 1001, period: { start: '2026-12-20', endExclusive: '2026-12-27' }, status: 'ended' });
  const facts = campaignFacts(fleet, { today: TODAY, hour: 12 });
  const days = new Set(facts.map(f => f.day));
  assert.equal(days.size, 7);
  for (const d of days) assert.equal(facts.filter(f => f.day === d).reduce((s, f) => s + f.spendCents, 0), 1001);
  const agg = aggregate(facts, '2026-12-01', '2026-12-31');
  assert.equal(agg.totals.spendCents, 7007);
  assert.equal(agg.series.reduce((s, r) => s + r.impressions, 0), agg.totals.impressions);
  assert.equal(agg.vehicles.length, 3);
  assert.equal(agg.breakdowns.weekday.reduce((s, w) => s + w.impressions, 0), agg.totals.impressions);
});

test('mock: niente dati prima del pagamento, dopo la pausa o nel futuro', () => {
  assert.equal(campaignFacts(c({ status: 'approved', payment: { status: 'none' } }), { today: TODAY }).length, 0);
  assert.equal(campaignFacts(c({ status: 'scheduled', period: { start: '2027-01-10', endExclusive: '2027-01-17' } }), { today: TODAY }).length, 0);
  const paused = c({ status: 'paused', updatedAt: '2026-12-28T10:00:00Z' });
  const f = campaignFacts(paused, { today: TODAY });
  assert.equal(f.at(-1).day, '2026-12-27', 'l’ultimo giorno erogato precede la pausa');
  const hist = historyOf({ ...paused, createdAt: '2026-12-20T09:00:00Z' });
  assert.deepEqual(hist.map(h => h.status), ['draft', 'review', 'approved', 'scheduled', 'active', 'paused']);
});

// Test del modello "MoviQ Advertising" (ADV-07B/C/D): node --test src/features/advertising/tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  splitCents, dailyAllocation, complementBps, pctToBps, formatPct, simulate, SIMULATOR_DEFAULTS, resolveRate, buildTerritoryTree, flattenTree,
  TERRITORY_FILTERS, TERRITORY_THRESHOLDS, reconcile, balances, stripEconomic, validateAction, reasonText, allowedAdminActions, reactivatedStatus,
  validateConfig, configDiff, configAt, DEMO_CONFIG, canAccess, SECTIONS, ADVERTISER_SEGMENTS,
  filterAudit, filterLedger, anomalyActions, anomalyOrder, auditGroup, ANOMALY_TYPES,
} from '../admin/adminModel.js';

test('ripartizione come adv.record_paid: arrotondamento e somma giornaliera', () => {
  assert.deepEqual(splitCents(10000, 4000), { googleCents: 4000, internalCents: 6000 });
  assert.deepEqual(splitCents(333, 4000), { googleCents: 133, internalCents: 200 }); // 133,2 → 133
  assert.deepEqual(splitCents(125, 4000), { googleCents: 50, internalCents: 75 });
  assert.deepEqual(splitCents(5, 5000), { googleCents: 3, internalCents: 2 }); // 2,5 → 3 (metà lontano da zero)
  assert.equal(splitCents(-1, 4000), null);
  assert.equal(splitCents(100, 10001), null);
  const days = dailyAllocation(4500, 15, 4000); // 45 € · 15 giorni · 40%
  assert.equal(days.length, 15);
  assert.equal(days.reduce((s, d) => s + d.google, 0), 1800);
  assert.equal(days.reduce((s, d) => s + d.google + d.internal, 0), 4500);
  assert.ok(days.every(d => d.google + d.internal === 300));
  assert.equal(dailyAllocation(1000, 3, 4000), null); // totale non divisibile per i giorni
  assert.equal(complementBps(4000), 6000);
  assert.equal(pctToBps('37,5'), 3750);
  assert.equal(formatPct(3750), '37,5%');
  assert.equal(formatPct(null), '—');
});

test('simulatore: esempio del brief 500 / 20% / 150 € / 40%', () => {
  const r = simulate(SIMULATOR_DEFAULTS);
  assert.equal(r.paying, 100);
  assert.equal(r.revenueMonthly, 1500000);
  assert.equal(r.googleMonthly, 600000);
  assert.equal(r.internalMonthly, 900000);
  assert.equal(r.revenueYearly, 18000000);
  assert.equal(r.contributionMonthly, 900000);
  const c = simulate({ ...SIMULATOR_DEFAULTS, feePct: 2, otherVariablePct: 1, fixedMonthlyCents: 200000 });
  assert.equal(c.feesMonthly, 30000);
  assert.equal(c.contributionMonthly, 900000 - 30000 - 15000);
  assert.equal(c.operatingMonthly, c.contributionMonthly - 200000);
  assert.equal(simulate({ hosts: -5, payingPct: 'x' }).revenueMonthly, 0);
  assert.equal(simulate({ ...SIMULATOR_DEFAULTS, payingPct: 150 }).paying, 500);
});

test('quota territoriale: Comune > Provincia > Regione > Globale', () => {
  const overrides = { 'municipality:it-napoli': 2000, 'region:cam': 3000, 'province:RM': 3200, 'municipality:it-roma': 3500 };
  const labels = { 'region:cam': 'Campania', 'province:RM': 'Roma (provincia)' };
  const napoli = resolveRate({ level: 'municipality', id: 'it-napoli', province: 'NA', regionId: 'cam' }, overrides, 4000, labels);
  assert.deepEqual(napoli, { bps: 2000, level: 'municipality', id: 'it-napoli', custom: true, from: null });
  const pozzuoli = resolveRate({ level: 'municipality', id: 'it-pozzuoli', province: 'NA', regionId: 'cam' }, overrides, 4000, labels);
  assert.equal(pozzuoli.bps, 3000); assert.equal(pozzuoli.custom, false); assert.equal(pozzuoli.from, 'Campania');
  assert.equal(resolveRate({ level: 'municipality', id: 'it-tivoli', province: 'RM', regionId: 'laz' }, overrides, 4000, labels).bps, 3200);
  const milano = resolveRate({ level: 'municipality', id: 'it-milano', province: 'MI', regionId: 'lom' }, overrides, 4000, labels);
  assert.equal(milano.bps, 4000); assert.equal(milano.level, 'global'); assert.equal(milano.from, 'Configurazione globale');
  const zero = resolveRate({ level: 'municipality', id: 'it-x', province: 'XX', regionId: 'lom' }, { 'region:lom': 0 }, 4000);
  assert.equal(zero.bps, 0, 'una quota dello 0% è valida e non ricade sul globale');
});

test('albero dei territori: somme per livello e filtri', () => {
  const tree = buildTerritoryTree({
    regions: [{ id: 'cam', name: 'Campania' }, { id: 'lom', name: 'Lombardia' }],
    provinces: [{ id: 'NA', name: 'Napoli', regionId: 'cam' }, { id: 'MI', name: 'Milano', regionId: 'lom' }],
    places: [{ id: 'a', name: 'A', province: 'NA', regionId: 'cam', center: [40, 14] }, { id: 'b', name: 'B', province: 'NA', regionId: 'cam', center: [41, 14] }, { id: 'c', name: 'C', province: 'MI', regionId: 'lom', center: [45, 9] }],
    stats: { a: { hosts: 2, fleet: 30, activeCampaigns: 1, googleReservedCents: 1000, googleSpentCents: 300, googleCommittedCents: 100, organicSessions: 100 }, b: { hosts: 1, fleet: 5, organicSessions: 1900 } },
    overrides: { 'region:cam': 3000 }, globalBps: 4000,
  });
  const cam = tree.find(r => r.id === 'cam');
  assert.equal(cam.hosts, 3); assert.equal(cam.fleet, 35); assert.equal(cam.googleAvailableCents, 600);
  assert.equal(cam.rate.custom, true);
  assert.equal(cam.children[0].rate.from, 'Campania');
  assert.equal(flattenTree(tree).length, 2 + 2 + 3);
  const t = TERRITORY_THRESHOLDS;
  const a = cam.children[0].children.find(m => m.id === 'a');
  assert.equal(TERRITORY_FILTERS.carsNoTraffic.test(a, t), true); // 30 auto, 100 sessioni
  assert.equal(TERRITORY_FILTERS.trafficNoCars.test(cam.children[0].children.find(m => m.id === 'b'), t), true);
  assert.equal(TERRITORY_FILTERS.noCoverage.test(cam.children[0].children.find(m => m.id === 'b'), t), true);
  assert.equal(TERRITORY_FILTERS.lowBudget.test(a, t), true); // 600 < 2000
});

test('riconciliazione: duplicati, differenze, budget negativo, spesa non riconciliata, fondi fermi', () => {
  const today = '2027-01-31';
  const e = [
    { id: 1, type: 'purchase', orderId: 'o1', cents: 1000, ref: 'P1', status: 'confirmed', day: '2027-01-01' },
    { id: 2, type: 'internal_share', orderId: 'o1', cents: 600, ref: 'P1', status: 'confirmed', day: '2027-01-01' },
    { id: 3, type: 'google_reserve', orderId: 'o1', areaId: 'x', cents: 400, ref: 'P1', status: 'confirmed', day: '2027-01-01', endDay: '2027-01-10' },
    { id: 4, type: 'purchase', orderId: 'o2', cents: 500, ref: 'P2', status: 'confirmed', day: '2027-01-02' },
    { id: 5, type: 'purchase', orderId: 'o2', cents: 500, ref: 'P2', status: 'pending', day: '2027-01-02' },
    { id: 6, type: 'internal_share', orderId: 'o2', cents: 250, ref: 'P2', status: 'confirmed', day: '2027-01-02' },
    { id: 7, type: 'google_reserve', orderId: 'o2', areaId: 'y', cents: 200, ref: 'P2', status: 'confirmed', day: '2027-01-02', endDay: '2027-01-20' },
    { id: 8, type: 'google_commit', areaId: 'y', cents: 300, ref: 'G1', status: 'confirmed', day: '2027-01-04' },
    { id: 9, type: 'google_spend', areaId: 'y', cents: 300, ref: 'G1S', status: 'confirmed', day: '2027-01-04' },
    { id: 10, type: 'google_spend', areaId: 'y', cents: 10, ref: 'G2S', status: 'pending', day: '2027-01-05' },
  ];
  const { flags, summary } = reconcile(e, { today });
  assert.deepEqual(flags[4], ['duplicate', 'difference']);
  assert.ok(flags[5].includes('duplicate'));
  assert.ok(flags[6].includes('difference'), '250 + 200 ≠ 500');
  assert.equal(flags[2], undefined, 'ordine o1 in equilibrio');
  assert.ok(flags[9].includes('negative') && flags[10].includes('negative'));
  assert.ok(flags[10].includes('unreconciled'));
  assert.deepEqual(flags[3], ['unused'], 'riserva chiusa da oltre 7 giorni senza spesa');
  assert.equal(summary.duplicate, 2);
  const b = balances(e);
  assert.equal(b.cash, 1500, 'il duplicato in attesa non è un incasso');
  assert.equal(b.googleReserved, 600);
  assert.equal(b.googleSpent, 310);
  assert.equal(b.googleAvailable, 290);
});

test('niente dati economici per chi non è Super Admin', () => {
  const raw = { id: 'c1', name: 'X', dailyCents: 500, totalCents: 7500, economic: { googleBps: 4000 }, googleCents: 1, internalCents: 2, investedCents: 3, avgInvestmentCents: 4, revenueCents: 5, nested: [{ marginCents: 1, impressions: 9, contributionCents: 1 }], refundsCents: 6, feesCents: 7, policy: {}, splitCents: 1 };
  const out = stripEconomic(raw);
  assert.deepEqual(out, { id: 'c1', name: 'X', dailyCents: 500, totalCents: 7500, nested: [{ impressions: 9 }] });
});

test('azioni admin: stati consentiti, motivazioni obbligatorie, riattivazione a calendario', () => {
  const today = '2027-01-10';
  assert.deepEqual(allowedAdminActions({ status: 'review' }, today), ['approve', 'request_changes', 'reject']);
  assert.deepEqual(allowedAdminActions({ status: 'active' }, today), ['suspend']);
  assert.deepEqual(allowedAdminActions({ status: 'suspended', period: { start: '2027-01-01', endExclusive: '2027-01-15' } }, today), ['reactivate']);
  assert.deepEqual(allowedAdminActions({ status: 'suspended', period: { start: '2026-12-01', endExclusive: '2027-01-05' } }, today), [], 'periodo finito: niente riattivazione');
  assert.deepEqual(allowedAdminActions({ status: 'ended' }, today), []);
  assert.equal(validateAction('approve', {}), null);
  assert.equal(validateAction('reject', {}), 'Scegli una motivazione.');
  assert.match(validateAction('reject', { reasonCode: 'other', note: '  ' }), /Altro/);
  assert.equal(validateAction('reject', { reasonCode: 'misleading' }), null);
  assert.equal(validateAction('nope'), 'Azione non valida.');
  assert.equal(reasonText('reject', 'misleading', 'Prezzo non dimostrabile'), 'Informazioni ingannevoli. Prezzo non dimostrabile');
  assert.equal(reasonText('reject', 'other', 'Testo libero'), 'Testo libero');
  assert.equal(reactivatedStatus({ period: { start: '2027-01-12', endExclusive: '2027-01-20' } }, today), 'scheduled');
  assert.equal(reactivatedStatus({ period: { start: '2027-01-01', endExclusive: '2027-01-20' } }, today), 'active');
});

test('configurazione: validazione, niente retroattività, versione in vigore', () => {
  const today = '2027-01-10';
  assert.deepEqual(validateConfig(DEMO_CONFIG, { today, effectiveAt: today, reason: 'Avvio' }), {});
  const e = validateConfig({ ...DEMO_CONFIG, minDailyCents: 900, maxDailyCents: 800, googleBps: 12000, minDays: 'x' }, { today, effectiveAt: '2027-01-09', reason: 'no' });
  assert.ok(e.maxDailyCents && e.googleBps && e.minDays && e.effectiveAt && e.reason);
  assert.match(e.effectiveAt, /passato/);
  assert.deepEqual(configDiff(DEMO_CONFIG, { ...DEMO_CONFIG, googleBps: 3500 }).map(d => [d.key, d.before, d.after]), [['googleBps', 4000, 3500]]);
  const h = [{ version: 1, effectiveAt: '2026-01-01', values: { googleBps: 4000 } }, { version: 2, effectiveAt: '2027-02-01', values: { googleBps: 3500 } }];
  assert.equal(configAt(h, today).version, 1, 'la modifica programmata non vale ancora');
  assert.equal(configAt(h, '2027-02-01').version, 2);
});

test('permessi delle sezioni e segmenti inserzionisti', () => {
  const economic = SECTIONS.filter(s => s.economic).map(s => s.id);
  assert.deepEqual(economic, ['territories', 'google', 'accounting', 'config']);
  for (const id of [...economic, 'audit']) { assert.equal(canAccess(id, 'admin'), false); assert.equal(canAccess(id, 'superadmin'), true); }
  for (const id of ['dashboard', 'moderation', 'campaigns', 'advertisers', 'anomalies']) assert.equal(canAccess(id, 'admin'), true);
  assert.equal(canAccess('dashboard', null), false);
  const today = '2027-01-10';
  const a = { orders: 2, lastPurchase: '2026-11-01' };
  assert.equal(ADVERTISER_SEGMENTS.repeat.test(a, today), true);
  assert.equal(ADVERTISER_SEGMENTS.inactive60.test(a, today), true);
  assert.equal(ADVERTISER_SEGMENTS.inactive90.test(a, today), false);
  assert.equal(!!ADVERTISER_SEGMENTS.inactive30.test({ orders: 0, lastPurchase: null }, today), false);
});

test('registro: filtri per giorno (Europe/Rome), operatore, area ed esito', () => {
  const rows = [
    { id: 1, at: '2027-01-09T23:30:00Z', operator: { email: 'a@x' }, action: 'campaign.approve', outcome: 'ok' }, // 10/01 a Roma
    { id: 2, at: '2027-01-09T10:00:00Z', operator: { email: 'b@x' }, action: 'access.denied', outcome: 'denied' },
    { id: 3, at: '2027-01-11T08:00:00Z', operator: { email: 'a@x' }, action: 'anomaly.resolve', outcome: 'ok' },
  ];
  assert.deepEqual(filterAudit(rows, { from: '2027-01-10', to: '2027-01-10' }).map(r => r.id), [1]);
  assert.deepEqual(filterAudit(rows, { operator: 'a@x' }).map(r => r.id), [1, 3]);
  assert.deepEqual(filterAudit(rows, { group: 'anomaly' }).map(r => r.id), [3]);
  assert.deepEqual(filterAudit(rows, { outcome: 'denied' }).map(r => r.id), [2]);
  assert.deepEqual(filterAudit(rows, {}).length, 3);
  assert.equal(auditGroup('google.global_stop'), 'google');
});

test('contabilità: filtro per periodo, tipo, stato e controllo', () => {
  const rows = [
    { id: 'a', day: '2027-01-01', type: 'purchase', status: 'confirmed', flags: [] },
    { id: 'b', day: '2027-01-05', type: 'purchase', status: 'pending', flags: ['duplicate'] },
    { id: 'c', day: '2027-01-08', type: 'google_spend', status: 'pending', flags: ['unreconciled'], areaId: 'it-roma' },
  ];
  assert.deepEqual(filterLedger(rows, { from: '2027-01-02', to: '2027-01-08' }).map(r => r.id), ['b', 'c']);
  assert.deepEqual(filterLedger(rows, { type: 'purchase', status: 'pending' }).map(r => r.id), ['b']);
  assert.deepEqual(filterLedger(rows, { flag: 'unreconciled' }).map(r => r.id), ['c']);
  assert.deepEqual(filterLedger(rows, { areaId: 'it-roma' }).map(r => r.id), ['c']);
  assert.deepEqual(filterLedger([{ id: 'x', day: '2027-01-01', type: 'refund', status: 'confirmed' }], { flag: 'duplicate' }), []);
});

test('anomalie: transizioni consentite, ordinamento per gravità, tipi economici', () => {
  assert.deepEqual(anomalyActions({ status: 'open' }), ['take', 'resolve']);
  assert.deepEqual(anomalyActions({ status: 'in_progress' }), ['resolve']);
  assert.deepEqual(anomalyActions({ status: 'resolved' }), ['reopen']);
  assert.deepEqual(anomalyActions(null), []);
  const list = [
    { id: 'i', level: 'info', detectedAt: '2027-01-09' },
    { id: 'c1', level: 'critical', detectedAt: '2027-01-01' },
    { id: 'w', level: 'warning', detectedAt: '2027-01-09' },
    { id: 'c2', level: 'critical', detectedAt: '2027-01-05' },
  ];
  assert.deepEqual([...list].sort(anomalyOrder).map(a => a.id), ['c2', 'c1', 'w', 'i']);
  assert.deepEqual(Object.entries(ANOMALY_TYPES).filter(([, t]) => t.economic).map(([k]) => k), ['payment_error', 'google_sync_error']);
});

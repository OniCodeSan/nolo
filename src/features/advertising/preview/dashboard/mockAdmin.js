// SOLO ANTEPRIMA ADV-07. Implementazione simulata del contratto api di
// admin/adminService.js (docs/adv/dashboard-data-contract.md). Tutti i dati
// economici, Google Ads, contabilità, anomalie e registro sono INVENTATI e
// marcati simulated: true. Nessuna chiamata esterna, nessun collegamento a
// Google Ads, nessuna scrittura nel database.
// Replica i controlli che il server dovrà applicare: ruolo dalla sessione,
// FORBIDDEN sulle risorse economiche per l'amministratore normale (con voce nel
// registro), revisioni, transizioni consentite, motivazioni obbligatorie,
// idempotenza, modifiche economiche mai retroattive.
// Non è importato da index.js: resta fuori dalla build di produzione.

import { MOCK_KEY } from '../mockApi.js';
import { normalizeCampaign, buildAd, addDays, diffDays, romeToday, containsLink, destinationLabel, FORMAT_INFO, STATUS_INFO } from '../../services/campaignModel.js';
import { campaignFacts, historyOf } from './mockAnalytics.js';
import { demoAdvertisers, demoCampaignsFor, trafficFor, PLACE_DATA } from './demoWorld.js';
import {
  ADMIN_ACTIONS, DEMO_CONFIG, CONFIG_FIELDS, splitCents, dailyAllocation, resolveRate, allowedAdminActions, reactivatedStatus,
  validateAction, reasonText, reconcile, balances, buildTerritoryTree, configAt, validateConfig, configDiff, formatConfigValue,
  formatPct, ANOMALY_TYPES, LEVELS, TERRITORY_THRESHOLDS, LEDGER_TYPES,
} from '../../admin/adminModel.js';
import { formatEuro } from '../../services/campaignModel.js';
import { rng } from './rng.js';

export const ADMIN_KEY = 'moviq.adv.preview.admin.v1';
export const ROLE_KEY = 'moviq.adv.preview.role';
const FAIL_KEY = 'moviq.adv.preview.fail';

class MockError extends Error { constructor(code) { super(code); this.code = code; } }
const fail = (code) => { throw new MockError(code); };
const clone = (v) => JSON.parse(JSON.stringify(v));
const PHONE_RE = /(\+?\d[\d .-]{7,}\d)/;
const statusLabel = (s) => STATUS_INFO[s]?.label || s;

const placeById = new Map(PLACE_DATA.places.map(p => [p.id, p]));
const provinceName = new Map(PLACE_DATA.provinces.map(p => [p.id, p.name]));
const regionName = PLACE_DATA.regions;
const weekOf = (day) => addDays(day, -((new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7));
const paidDayOf = (c, today) => { const d = c.paidAt ? String(c.paidAt).slice(0, 10) : addDays(c.period.start, -1); return today && d > today ? today : d; };

// ─── Stato iniziale ─────────────────────────────────────────────────────

function seedState(today, advertisers) {
  const ts = (d, h = 9, m = 0) => `${addDays(today, d)}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00.000Z`;
  const ops = { admin: 'admin@moviq.test', system: 'sistema' };
  const campaigns = demoCampaignsFor(advertisers, today);
  const activeOf = (hostId) => campaigns.find(c => c.hostId === hostId && c.status === 'active') || campaigns.find(c => c.hostId === hostId);
  const overrides = [
    { key: 'region:cam', bps: 3000, effectiveAt: addDays(today, -200), createdAt: ts(-201), reason: 'Campania: concorrenza alta sulle ricerche a pagamento', operator: ops.admin },
    { key: 'municipality:it-napoli', bps: 2000, effectiveAt: addDays(today, -200), createdAt: ts(-201, 10), reason: 'Napoli: molto traffico organico, meno Google', operator: ops.admin },
    { key: 'municipality:it-roma', bps: 3500, effectiveAt: addDays(today, -200), createdAt: ts(-201, 11), reason: 'Roma: quota intermedia', operator: ops.admin },
    { key: 'municipality:it-milano', bps: 4000, effectiveAt: addDays(today, -200), createdAt: ts(-201, 12), reason: 'Milano: allineata al globale, fissata per non seguire modifiche future', operator: ops.admin },
    { key: 'municipality:it-bologna', bps: 4000, effectiveAt: addDays(today, -200), createdAt: ts(-201, 13), reason: 'Bologna: quota iniziale', operator: ops.admin },
    { key: 'municipality:it-bologna', bps: 5000, effectiveAt: addDays(today, -20), createdAt: ts(-21, 15), reason: 'Bologna: pochi annunci organici, serve più Google', operator: ops.admin },
  ];
  const anomalies = [];
  const anomaly = (id, type, level, status, d, entity, summary, details, extra = {}) => anomalies.push({
    id, type, level, status, detectedAt: ts(d, 7, 40), entity, summary, details,
    assignee: status === 'open' ? null : ops.admin,
    history: [{ at: ts(d, 7, 40), action: 'detected', operator: ops.system, note: null }, ...(status !== 'open' ? [{ at: ts(d, 10), action: 'take', operator: ops.admin, note: null }] : []), ...(status === 'resolved' ? [{ at: ts(d + 1, 9), action: 'resolve', operator: ops.admin, note: extra.resolution || 'Verificato, nessuna azione necessaria.' }] : [])],
  });
  const ent = (c) => ({ type: 'campaign', id: c.id, label: c.name, hostId: c.hostId });
  const conca = campaigns.find(c => c.hostId === 'conca-doro-rent' && c.status === 'suspended');
  const sassi = campaigns.find(c => c.deliveryIssue);
  anomaly('anm-1', 'repeated_clicks', 'critical', 'in_progress', -1, ent(conca), '58 clic dallo stesso dispositivo in 12 minuti.', [['Clic sospetti', '58'], ['Finestra', '12 minuti'], ['Dispositivo', 'Android, stessa rete mobile']]);
  anomaly('anm-2', 'suspicious_traffic', 'warning', 'open', -1, ent(activeOf('urbe-rent')), 'CTR 9,8% da una sola rete mobile, quattro volte la media della zona.', [['CTR campagna', '9,8%'], ['CTR medio zona', '2,4%'], ['Origine', '1 operatore mobile, 3 indirizzi']]);
  anomaly('anm-3', 'spike', 'info', 'open', -2, ent(activeOf('vesuvio-rent')), 'Visualizzazioni +180% rispetto alla media dei 7 giorni precedenti.', [['Ieri', '2.140'], ['Media 7 giorni', '765'], ['Nota', 'Sabato, evento in città']]);
  anomaly('anm-4', 'no_impressions', 'critical', 'open', 0, ent(sassi), 'Campagna attiva da 4 giorni senza visualizzazioni.', [['Giorni attivi', '4'], ['Visualizzazioni', '0'], ['Ipotesi', 'Zona senza ricerche compatibili o errore di erogazione']]);
  anomaly('anm-5', 'low_performance', 'warning', 'open', -3, ent(activeOf('costiera-drive')), 'CTR 0,4% dopo oltre 3.000 visualizzazioni.', [['CTR', '0,4%'], ['Visualizzazioni', '3.120'], ['Suggerimento', 'Verificare immagine e testo']]);
  anomaly('anm-6', 'delivery_error', 'warning', 'resolved', -9, ent(activeOf('gallura-rent')), 'L’auto promossa non era più pubblicata: annuncio non erogabile.', [['Auto', 'Fiat Panda'], ['Durata', '5 ore']], { resolution: 'Il noleggiatore ha ripubblicato l’auto. Erogazione ripresa.' });
  anomaly('anm-7', 'payment_error', 'critical', 'open', -2, { type: 'advertiser', id: 'duomo-car', label: 'Duomo Car' }, 'Pagamento registrato due volte con lo stesso riferimento.', [['Riferimento', 'SIM-PAY-DUOMO-1'], ['Movimenti', '2'], ['Stato', 'Il secondo è in attesa']]);
  anomaly('anm-8', 'google_sync_error', 'warning', 'open', -9, { type: 'area', id: 'it-orio-al-serio', label: 'Orio al Serio (BG)' }, 'Sincronizzazione Google non riuscita da 9 giorni: spesa non importata.', [['Ultima sincronizzazione', addDays(today, -9)], ['Errore', 'Token scaduto (simulato)']]);
  anomaly('anm-9', 'low_performance', 'info', 'resolved', -30, ent(campaigns.find(c => c.hostId === 'mole-car')), 'Nessun contatto dopo 1.500 visualizzazioni.', [['Visualizzazioni', '1.520'], ['Contatti', '0']], { resolution: 'Il noleggiatore ha cambiato auto promossa.' });

  // Registro: storico plausibile degli ultimi due mesi.
  const audit = [];
  let n = 0;
  const log = (d, h, operator, action, entity, before, after, reason, outcome = 'ok') => audit.push({ id: `aud-${++n}`, at: ts(d, h, (n * 7) % 60), operator: { email: operator }, action, entity, before, after, reason, outcome });
  log(-120, 9, ops.system, 'config.save', { type: 'config', id: 'v1', label: 'Configurazione economica v1' }, '—', 'Quota Google 40%, budget 3–500 €/giorno, 7–90 giorni', 'Valori iniziali dimostrativi');
  for (const o of overrides) log(diffDays(today, o.createdAt.slice(0, 10)), 11, o.operator, 'territory.rate', { type: 'area', id: o.key, label: overrideLabel(o.key) }, '—', formatPct(o.bps), o.reason);
  for (const c of campaigns.filter(x => x.period && diffDays(x.period.start, today) <= 60 && addDays(x.period.start, -2) < today).slice(0, 24)) {
    log(diffDays(today, addDays(c.period.start, -2)), 15, ops.admin, 'campaign.approve', { type: 'campaign', id: c.id, label: c.name }, statusLabel('review'), statusLabel('approved'), null);
  }
  if (conca) log(-1, 14, ops.admin, 'campaign.suspend', { type: 'campaign', id: conca.id, label: conca.name }, statusLabel('active'), statusLabel('suspended'), conca.suspension.reason);
  log(-4, 10, ops.admin, 'campaign.request_changes', { type: 'campaign', id: 'cmp-lingotto-noleggi-6', label: 'Bozza Lingotto' }, statusLabel('review'), statusLabel('draft'), 'Immagine di bassa qualità.');
  log(-9, 12, ops.admin, 'anomaly.resolve', { type: 'anomaly', id: 'anm-6', label: 'Errore di erogazione' }, 'Presa in carico', 'Risolta', 'Il noleggiatore ha ripubblicato l’auto. Erogazione ripresa.');
  log(-6, 18, 'moderatore@moviq.test', 'access.denied', { type: 'section', id: 'contabilita', label: 'Contabilità' }, '—', '—', 'Richiesta senza ruolo Super Admin', 'denied');
  log(-3, 9, ops.admin, 'google.controls', { type: 'google', id: 'controls', label: 'Controlli Google Ads' }, 'Tetto giornaliero 180,00 €', 'Tetto giornaliero 200,00 €', 'Più budget nel fine settimana');

  return {
    v: 1, seq: 100, campaigns, orderBps: {}, events: {}, requests: {},
    config: [{ version: 1, values: { ...DEMO_CONFIG }, effectiveAt: addDays(today, -120), createdAt: ts(-120), reason: 'Valori iniziali dimostrativi', operator: ops.system }],
    overrides,
    google: {
      controls: { globalStop: false, stoppedAreas: [], dailyCapCents: 20000, monthlyCapCents: 450000, minActivationCents: 2000, exhaustionAlertPct: 80, anomalyBlock: true },
      connection: { status: 'simulated', account: 'Account di prova (simulato)', lastSyncAt: ts(0, 6, 10), lastError: { at: ts(-9, 6, 10), message: 'Orio al Serio: token scaduto, spesa non importata (simulato).' } },
    },
    anomalies, audit, scenarios: [],
  };
}

function overrideLabel(key) {
  const [level, id] = key.split(':');
  const name = level === 'municipality' ? placeById.get(id)?.name : level === 'province' ? provinceName.get(id) : regionName[id];
  return `${LEVELS[level]} · ${name || id}`;
}

// ─── API ────────────────────────────────────────────────────────────────

export function createMockAdminApi({
  storage = window.localStorage, session = window.sessionStorage, getOperator, profileOf, ensureHostSeed = () => {}, today: todayFn = () => romeToday(),
} = {}) {
  const calls = [];
  const advertisers = demoAdvertisers(todayFn());
  const advById = new Map(advertisers.map(a => [a.id, a]));
  const factCache = new Map();

  const read = () => {
    try { const s = JSON.parse(storage.getItem(ADMIN_KEY)); if (s?.v === 1) return s; } catch {}
    const fresh = seedState(todayFn(), advertisers);
    storage.setItem(ADMIN_KEY, JSON.stringify(fresh));
    return fresh;
  };
  const write = (s) => storage.setItem(ADMIN_KEY, JSON.stringify(s));
  const readHost = () => {
    ensureHostSeed();
    try { return JSON.parse(storage.getItem(MOCK_KEY)) || { campaigns: [] }; } catch { return { campaigns: [] }; }
  };
  const writeHost = (h) => storage.setItem(MOCK_KEY, JSON.stringify(h));
  const role = () => (storage.getItem(ROLE_KEY) === 'admin' ? 'admin' : 'superadmin');
  const now = () => new Date().toISOString();

  async function guard(op, { economic = false } = {}) {
    calls.push(op);
    await new Promise(r => setTimeout(r, 80));
    const failing = session.getItem(FAIL_KEY);
    if (failing === '*' || failing === op) fail('NETWORK');
    const operator = await getOperator();
    if (!operator) fail('FORBIDDEN');
    if (economic && role() !== 'superadmin') {
      const s = read();
      audit(s, operator, 'access.denied', { type: 'section', id: op, label: op }, '—', '—', 'Richiesta senza ruolo Super Admin', 'denied');
      write(s);
      fail('FORBIDDEN');
    }
    return operator;
  }

  function audit(s, operator, action, entity, before, after, reason, outcome = 'ok') {
    s.audit.push({ id: `aud-${s.seq++}`, at: now(), operator: { email: operator.email }, action, entity, before: before ?? '—', after: after ?? '—', reason: reason || null, outcome });
  }

  // Tutte le campagne: sintetiche + AutoLuca dal mock ADV-04.
  function allCampaigns(s) {
    const host = readHost().campaigns.map(c => ({ ...c, hostId: c.hostId || 'autoluca' }));
    return [...s.campaigns, ...host];
  }

  // Quota Google al momento del pagamento: fissata una volta, mai ricalcolata.
  function rateAt(s, c, day) {
    const cfg = configAt(s.config, day) || s.config[0];
    const inForce = {};
    for (const o of [...s.overrides].sort((a, b) => a.effectiveAt.localeCompare(b.effectiveAt) || a.createdAt.localeCompare(b.createdAt))) {
      if (o.effectiveAt <= day) { if (o.bps == null) delete inForce[o.key]; else inForce[o.key] = o.bps; }
    }
    const a = c.area || {};
    return resolveRate({ level: 'municipality', id: a.placeId, province: a.province, regionId: a.regionId }, inForce, cfg.values.googleBps).bps;
  }

  function orders(s, list, today) {
    let changed = false;
    const out = [];
    for (const c of list) {
      if (c.payment?.status !== 'paid' || !c.period?.start) continue;
      const paidDay = paidDayOf(c, today);
      if (!Number.isInteger(s.orderBps[c.id])) { s.orderBps[c.id] = rateAt(s, c, paidDay); changed = true; }
      const days = c.schedule?.days || diffDays(c.period.start, c.period.endExclusive);
      const total = c.dailyCents * days;
      const split = splitCents(total, s.orderBps[c.id]);
      out.push({ id: `ord-${c.id}`, campaign: c, campaignId: c.id, hostId: c.hostId, areaId: c.area?.placeId, paidDay, days, totalCents: total, bps: s.orderBps[c.id], ...split, alloc: dailyAllocation(total, days, s.orderBps[c.id]) });
    }
    if (changed) write(s);
    return out;
  }

  function factsOf(c, today) {
    if (c.deliveryIssue) return [];
    const k = `${c.id}|${c.status}|${c.updatedAt}|${c.period?.start}|${today}`;
    if (!factCache.has(k)) factCache.set(k, campaignFacts(c, { today }));
    return factCache.get(k);
  }

  // Quota Google giornaliera impegnata e spesa (simulata) per giorno servito.
  function googleDaily(s, ords, today) {
    const rows = [];
    for (const o of ords) {
      if (o.areaId === 'it-orio-al-serio') continue; // sincronizzazione ferma: nessun dato
      const days = [...new Set(factsOf(o.campaign, today).map(f => f.day))].filter(d => d < today);
      for (const d of days) {
        const i = diffDays(o.campaign.period.start, d);
        const g = o.alloc?.[i]?.google ?? 0;
        const r = rng(`gspend:${o.areaId}:${weekOf(d)}`);
        rows.push({ orderId: o.id, areaId: o.areaId, day: d, committed: g, spent: Math.round(g * (0.86 + r() * 0.13)) });
      }
    }
    return rows;
  }

  function ledgerOf(s, list, today) {
    const ords = orders(s, list, today);
    const gd = googleDaily(s, ords, today);
    const entries = [];
    let n = 0;
    const add = (e) => entries.push({ id: `mov-${++n}`, status: 'confirmed', note: null, account: null, endDay: null, ...e });
    const meta = (o) => {
      const adv = advById.get(o.hostId);
      return { advertiserId: o.hostId, advertiserName: adv?.name || o.hostId, campaignId: o.campaignId, campaignName: o.campaign.name, orderId: o.id, areaId: o.areaId, areaLabel: o.campaign.area?.label || '—' };
    };
    for (const o of ords) {
      const m = meta(o);
      const ref = `SIM-PAY-${o.campaignId.replace(/^cmp-/, '').toUpperCase()}`;
      add({ ...m, day: o.paidDay, type: 'purchase', cents: o.totalCents, ref });
      add({ ...m, day: o.paidDay, type: 'internal_share', cents: o.internalCents - (o.hostId === 'etna-drive' ? 150 : 0), ref });
      add({ ...m, day: o.paidDay, type: 'google_reserve', cents: o.googleCents, ref, endDay: addDays(o.campaign.period.endExclusive, -1) });
      if (o.hostId === 'duomo-car' && /-1$/.test(o.campaignId)) add({ ...m, day: addDays(o.paidDay, 0), type: 'purchase', cents: o.totalCents, ref, status: 'pending', note: 'Secondo addebito con lo stesso riferimento' });
      if (o.campaign.status === 'suspended' && o.hostId === 'conca-doro-rent') {
        const left = Math.max(0, diffDays(today, o.campaign.period.endExclusive));
        const refund = o.campaign.dailyCents * left;
        const g = o.alloc.slice(o.days - left).reduce((sum, x) => sum + x.google, 0);
        add({ ...m, day: today, type: 'refund', cents: refund, ref: `SIM-REF-${o.campaignId.toUpperCase()}`, status: 'pending', note: 'Rimborso dei giorni non goduti dopo la sospensione' });
        add({ ...m, day: today, type: 'reversal', account: 'google', cents: g, ref: `SIM-REF-${o.campaignId.toUpperCase()}`, status: 'pending', note: 'Storno della quota Google non ancora spesa' });
        add({ ...m, day: today, type: 'reversal', account: 'internal', cents: refund - g, ref: `SIM-REF-${o.campaignId.toUpperCase()}`, status: 'pending', note: 'Storno della quota interna dei giorni non goduti' });
      }
    }
    // Impegni e spese Google per zona e settimana.
    const buckets = new Map();
    for (const r of gd) {
      const k = `${r.areaId}|${weekOf(r.day)}`;
      const b = buckets.get(k) || buckets.set(k, { areaId: r.areaId, week: weekOf(r.day), committed: 0, spent: 0 }).get(k);
      b.committed += r.committed; b.spent += r.spent;
    }
    const thisWeek = weekOf(addDays(today, -1));
    for (const b of buckets.values()) {
      const p = placeById.get(b.areaId);
      const m = { advertiserId: null, advertiserName: 'MoviQ · Google Ads', campaignId: null, campaignName: null, orderId: null, areaId: b.areaId, areaLabel: p ? `${p.name} (${p.province})` : b.areaId };
      const ref = `SIM-GADS-${b.areaId.replace(/^it-/, '').toUpperCase()}-${b.week.replace(/-/g, '')}`;
      if (b.week === thisWeek) { add({ ...m, day: b.week, type: 'google_commit', cents: b.committed, ref, status: 'pending', note: 'Settimana in corso: spesa non ancora confermata' }); continue; }
      add({ ...m, day: b.week, type: 'google_commit', cents: b.committed, ref });
      add({ ...m, day: b.week, type: 'google_spend', cents: b.spent, ref: `${ref}-S` });
    }
    // Anomalie contabili dimostrative.
    const flegrea = ords.find(o => o.hostId === 'flegrea-auto');
    if (flegrea) {
      const m = { advertiserId: null, advertiserName: 'MoviQ · Google Ads', campaignId: null, campaignName: null, orderId: null, areaId: flegrea.areaId, areaLabel: flegrea.campaign.area.label };
      const reserve = ords.filter(o => o.areaId === flegrea.areaId).reduce((sum, o) => sum + o.googleCents, 0);
      const d = weekOf(addDays(today, -40));
      add({ ...m, day: d, type: 'google_commit', cents: reserve + 1200, ref: 'SIM-GADS-POZZUOLI-EXTRA' });
      add({ ...m, day: d, type: 'google_spend', cents: reserve + 1200, ref: 'SIM-GADS-POZZUOLI-EXTRA-S', note: 'Spesa importata oltre il budget accantonato' });
    }
    add({ advertiserId: null, advertiserName: 'MoviQ · Google Ads', areaId: 'it-roma', areaLabel: 'Roma (RM)', day: addDays(today, -2), type: 'google_spend', cents: 1830, ref: 'SIM-GADS-ROMA-NOCOMMIT', status: 'pending', note: 'Spesa senza impegno corrispondente' });
    add({ advertiserId: 'fco-car', advertiserName: advById.get('fco-car').name, areaId: 'it-fiumicino', areaLabel: 'Fiumicino (RM)', day: addDays(today, -12), type: 'adjustment', cents: 250, ref: 'SIM-ADJ-1', note: 'Rettifica di arrotondamento sul pagamento' });
    const sorted = entries.sort((a, b) => b.day.localeCompare(a.day) || a.id.localeCompare(b.id, 'en', { numeric: true }));
    return { entries: sorted, ords, gd };
  }

  // ─── Campagne per l'amministrazione ───────────────────────────────────

  function rowOf(s, c, { super: sup, today, ords, anomalies }) {
    const n = normalizeCampaign(c);
    const adv = advById.get(c.hostId);
    const facts = factsOf(c, today);
    const t = facts.reduce((a, f) => ({ impressions: a.impressions + f.impressions, clicks: a.clicks + f.clicks, contacts: a.contacts + f.whatsapp + f.phone, delivered: a.delivered + f.spendCents }), { impressions: 0, clicks: 0, contacts: 0, delivered: 0 });
    const o = ords.find(x => x.campaignId === c.id);
    const row = {
      id: c.id, revision: c.revision, name: n.name || 'Senza nome', format: n.format, status: n.status,
      advertiser: { id: c.hostId, name: adv?.name || c.hostId, city: adv?.city || null, verification: adv?.verification || 'none' },
      area: n.area ? { placeId: n.area.placeId, label: n.area.label, province: n.area.province, regionId: n.area.regionId, radiusKm: n.area.radiusKm } : null,
      dailyCents: n.dailyCents, days: n.schedule.days, totalCents: n.totalCents,
      start: n.period?.start || null, end: n.period ? addDays(n.period.endExclusive, -1) : null,
      payment: { status: n.payment.status },
      impressions: t.impressions, clicks: t.clicks, contacts: t.contacts,
      anomalies: anomalies.filter(a => a.entity.type === 'campaign' && a.entity.id === c.id && a.status !== 'resolved' && (sup || !ANOMALY_TYPES[a.type]?.economic)).length,
      submittedAt: n.submittedAt, updatedAt: n.updatedAt, review: n.review, suspension: n.suspension,
      simulated: true,
    };
    if (sup && o) row.economic = { googleBps: o.bps, googleCents: o.googleCents, internalCents: o.internalCents, deliveredCents: t.delivered, paidDay: o.paidDay };
    return row;
  }

  async function detailOf(s, c, ctx) {
    const row = rowOf(s, c, ctx);
    const n = normalizeCampaign(c);
    const adv = advById.get(c.hostId);
    let brand = adv?.brand || null, cars = adv?.cars || [];
    if (adv?.local && profileOf) { try { const p = await profileOf(c.hostId); brand = p.brand; cars = p.cars; } catch { /* anteprima senza profilo */ } }
    const picked = n.carIds.map(id => cars.find(x => x.id === id)).filter(Boolean);
    const events = s.events[c.id] || [];
    const base = historyOf(c).filter(h => !events.length || h.at < events[0].at);
    const text = [n.name, n.creative.title, n.creative.description].join(' ');
    const checks = [
      { id: 'links', label: 'Nessun link o indirizzo web nei testi', ok: !containsLink(text) },
      { id: 'phone', label: 'Nessun numero di telefono nei testi', ok: !PHONE_RE.test(text) },
      { id: 'verified', label: 'Noleggiatore verificato', ok: adv?.verification === 'verified' },
      { id: 'cars', label: 'Auto promosse pubblicate', ok: n.format !== 'vehicle' && n.format !== 'fleet' ? true : picked.length === n.carIds.length && picked.length > 0 },
      { id: 'image', label: 'Immagine caricata', ok: n.format !== 'display' || !!n.creative.imageUrl },
    ];
    return {
      ...row,
      creative: n.creative, carIds: n.carIds,
      cars: picked.map(x => ({ id: x.id, brand: x.brand, model: x.model, year: x.year || null, image: x.images?.[0]?.url || null, variant: x.variant || null, tone: x.tone || null })),
      destination: { ...n.creative.destination, label: destinationLabel(n.creative.destination, cars) },
      ad: buildAd(n, { brand, cars }),
      advertiser: { ...row.advertiser, signupAt: adv?.signupAt || null, fleet: adv?.local ? cars.length : adv?.fleet ?? null },
      history: [...base, ...events],
      actions: allowedAdminActions(n, ctx.today),
      checks,
    };
  }

  function findCampaign(s, id) {
    const syn = s.campaigns.find(c => c.id === id);
    if (syn) return { c: syn, save: () => write(s) };
    const host = readHost();
    const c = host.campaigns.find(x => x.id === id);
    if (!c) fail('NOT_FOUND');
    return { c, save: () => { writeHost(host); write(s); } };
  }

  // ─── Aggregati per la panoramica ─────────────────────────────────────

  function summary(s, list, { from, to, sup, today, ledger }) {
    const inRange = (d) => d >= from && d <= to;
    const facts = list.flatMap(c => factsOf(c, today)).filter(f => inRange(f.day));
    const sum = (k) => facts.reduce((a, f) => a + (f[k] || 0), 0);
    const traffic = { impressions: sum('impressions'), clicks: sum('clicks'), whatsapp: sum('whatsapp'), phone: sum('phone'), storeVisits: sum('storeVisits'), vehicleViews: sum('vehicleViews') };
    traffic.contacts = traffic.whatsapp + traffic.phone;
    const sessions = { organic: 0, ads: 0, other: 0 };
    const activeByDay = new Map();
    for (const o of ledger.ords) for (let d = o.campaign.period.start; d < o.campaign.period.endExclusive && d <= to; d = addDays(d, 1)) if (d >= from) activeByDay.set(`${o.areaId}|${d}`, true);
    const days = [];
    for (let d = from; d <= to && d <= today; d = addDays(d, 1)) days.push(d);
    const byDay = new Map(days.map(d => [d, { day: d, impressions: 0, clicks: 0, contacts: 0, organic: 0, ads: 0 }]));
    for (const f of facts) { const r = byDay.get(f.day); if (r) { r.impressions += f.impressions; r.clicks += f.clicks; r.contacts += f.whatsapp + f.phone; } }
    for (const p of PLACE_DATA.places) for (const d of days) {
      const tr = trafficFor(p.id, d, { paidShare: activeByDay.has(`${p.id}|${d}`) && !s.google.controls.globalStop ? 0.32 : 0 });
      sessions.organic += tr.organic; sessions.ads += tr.google; sessions.other += tr.other;
      const r = byDay.get(d); r.organic += tr.organic; r.ads += tr.google;
    }
    const ordsIn = ledger.ords.filter(o => inRange(o.paidDay));
    const out = { traffic, sessions, orders: ordsIn.length, series: [...byDay.values()] };
    if (sup) {
      const e = ledger.entries.filter(x => inRange(x.day) && x.status !== 'reversed');
      const tot = (type, status) => e.filter(x => x.type === type && (!status || x.status === status)).reduce((a, x) => a + x.cents, 0);
      const refunds = tot('refund');
      const internal = ordsIn.reduce((a, o) => a + o.internalCents, 0);
      const refundsInternal = e.filter(x => x.type === 'reversal' && x.account === 'internal').reduce((a, x) => a + x.cents, 0);
      const all = balances(ledger.entries);
      out.economic = {
        cashInCents: tot('purchase', 'confirmed') - tot('refund', 'confirmed'),
        purchasedCents: ordsIn.reduce((a, o) => a + o.totalCents, 0),
        deliveredCents: sum('spendCents'),
        internalCents: internal,
        googleReservedCents: ordsIn.reduce((a, o) => a + o.googleCents, 0),
        googleCommittedCents: tot('google_commit'),
        googleSpentCents: tot('google_spend'),
        googleAvailableCents: all.googleAvailable,
        refundsCents: refunds,
        feesCents: null,
        contributionCents: internal - refundsInternal,
      };
      for (const r of out.series) { r.purchasesCents = 0; r.googleSpentCents = 0; }
      for (const o of ordsIn) { const r = byDay.get(o.paidDay); if (r) r.purchasesCents += o.totalCents; }
      for (const g of ledger.gd) { const r = byDay.get(g.day); if (r) r.googleSpentCents += g.spent; }
    }
    return out;
  }

  const ctxOf = async (s, today) => {
    const list = allCampaigns(s);
    const ledger = ledgerOf(s, list, today);
    return { list, ledger, ords: ledger.ords, anomalies: s.anomalies, today, super: role() === 'superadmin' };
  };

  function advertiserRows(s, ctx) {
    const rows = advertisers.map(a => {
      const mine = ctx.list.filter(c => c.hostId === a.id);
      const ords = ctx.ords.filter(o => o.hostId === a.id);
      const facts = mine.flatMap(c => factsOf(c, ctx.today));
      const last = ords.map(o => o.paidDay).sort().pop() || null;
      const row = {
        id: a.id, name: a.name, city: a.city, placeId: a.placeId, regionId: a.regionId, verification: a.verification, signupAt: a.signupAt,
        fleet: a.local && a.id === 'autoluca' ? 2 : a.fleet, orders: ords.length, lastPurchase: last,
        activeCampaigns: mine.filter(c => c.status === 'active').length,
        suspensions: mine.filter(c => c.status === 'suspended' || c.suspension).length,
        impressions: facts.reduce((x, f) => x + f.impressions, 0), clicks: facts.reduce((x, f) => x + f.clicks, 0),
        contacts: facts.reduce((x, f) => x + f.whatsapp + f.phone, 0),
        local: a.local, simulated: a.synthetic,
      };
      if (ctx.super) {
        row.investedCents = ords.reduce((x, o) => x + o.totalCents, 0);
        row.avgInvestmentCents = ords.length ? Math.round(row.investedCents / ords.length) : null;
      }
      return row;
    });
    return rows;
  }

  function territoryStats(s, ctx) {
    const from = addDays(ctx.today, -29);
    const stats = {};
    const at = (id) => stats[id] || (stats[id] = { hosts: 0, activeAdvertisers: 0, fleet: 0, activeCampaigns: 0, revenueCents: 0, googleReservedCents: 0, googleCommittedCents: 0, googleSpentCents: 0, organicSessions: 0, paidSessions: 0, contacts: 0 });
    for (const a of advertisers) {
      const st = at(a.placeId);
      st.hosts += 1; st.fleet += a.id === 'autoluca' ? 2 : a.fleet;
      if (ctx.list.some(c => c.hostId === a.id && c.status === 'active')) st.activeAdvertisers += 1;
    }
    for (const c of ctx.list) {
      if (!c.area?.placeId) continue;
      if (c.status === 'active') at(c.area.placeId).activeCampaigns += 1;
      for (const f of factsOf(c, ctx.today)) if (f.day >= from) at(c.area.placeId).contacts += f.whatsapp + f.phone;
    }
    for (const e of ctx.ledger.entries) {
      if (!e.areaId || e.status === 'reversed') continue;
      const st = at(e.areaId);
      if (e.type === 'purchase' && e.status === 'confirmed' && e.day >= from) st.revenueCents += e.cents;
      if (e.type === 'google_reserve') st.googleReservedCents += e.cents;
      if (e.type === 'reversal' && e.account === 'google') st.googleReservedCents -= e.cents;
      if (e.type === 'google_commit' && e.status === 'pending') st.googleCommittedCents += e.cents;
      if (e.type === 'google_spend') st.googleSpentCents += e.cents;
    }
    const active = new Set();
    for (const o of ctx.ords) for (let d = o.campaign.period.start; d < o.campaign.period.endExclusive; d = addDays(d, 1)) if (d >= from && d <= ctx.today) active.add(`${o.areaId}|${d}`);
    for (const p of PLACE_DATA.places) {
      const st = at(p.id);
      for (let d = from; d <= ctx.today; d = addDays(d, 1)) {
        const tr = trafficFor(p.id, d, { paidShare: active.has(`${p.id}|${d}`) ? 0.32 : 0 });
        st.organicSessions += tr.organic; st.paidSessions += tr.google;
      }
    }
    return stats;
  }

  function currentOverrides(s, day) {
    const inForce = {};
    for (const o of [...s.overrides].sort((a, b) => a.effectiveAt.localeCompare(b.effectiveAt) || a.createdAt.localeCompare(b.createdAt))) {
      if (o.effectiveAt <= day) { if (o.bps == null) delete inForce[o.key]; else inForce[o.key] = o.bps; }
    }
    return inForce;
  }

  function googleCampaigns(s, ctx) {
    const c = s.google.controls;
    const since = addDays(ctx.today, -30);
    const areas = new Map();
    for (const o of ctx.ords) {
      if (!o.areaId) continue;
      const a = areas.get(o.areaId) || areas.set(o.areaId, { areaId: o.areaId, label: o.campaign.area.label, daily: 0 }).get(o.areaId);
      if (o.campaign.status === 'active') a.daily += o.alloc?.[diffDays(o.campaign.period.start, ctx.today)]?.google || 0;
    }
    const bal = territoryStats(s, ctx);
    const syncError = new Set(s.anomalies.filter(a => a.type === 'google_sync_error' && a.status !== 'resolved').map(a => a.entity.id));
    return [...areas.values()].map(a => {
      const st = bal[a.areaId] || {};
      const available = (st.googleReservedCents || 0) - (st.googleSpentCents || 0) - (st.googleCommittedCents || 0);
      const spent = ctx.ledger.gd.filter(g => g.areaId === a.areaId && g.day >= since).reduce((x, g) => x + g.spent, 0);
      const cpc = 28 + Math.floor(rng(`cpc:${a.areaId}`)() * 57);
      const status = c.globalStop ? 'stopped' : c.stoppedAreas.includes(a.areaId) ? 'paused' : syncError.has(a.areaId) ? 'error' : a.daily === 0 ? 'idle' : available < c.minActivationCents ? 'limited' : 'active';
      const daily = Math.min(a.daily, c.dailyCapCents);
      const clicks = Math.round(spent / cpc);
      return {
        id: `gad-${a.areaId.replace(/^it-/, '')}`, name: `MoviQ · ${a.label.replace(/ \(.*/, '')}`, areaId: a.areaId, territory: a.label,
        dailyBudgetCents: status === 'active' || status === 'limited' ? daily : 0, cappedByDaily: a.daily > c.dailyCapCents,
        availableCents: available, spent30Cents: spent, clicks, cpcCents: clicks ? Math.round(spent / clicks) : null,
        conversions: Math.round(clicks * 0.06), status, updatedAt: syncError.has(a.areaId) ? s.google.connection.lastError.at : s.google.connection.lastSyncAt,
        exhausted: available > 0 && spent > 0 && available / (available + spent) < 1 - c.exhaustionAlertPct / 100,
      };
    }).sort((a, b) => b.spent30Cents - a.spent30Cents);
  }

  // ─── Metodi del contratto ─────────────────────────────────────────────

  const api = {
    calls, simulated: true,

    async access() {
      const operator = await guard('access');
      return { role: role(), operator: { id: operator.id, email: operator.email }, simulated: true };
    },

    async dashboard({ from, to, previousFrom, previousTo } = {}) {
      await guard('dashboard');
      const s = read();
      const today = todayFn();
      const ctx = await ctxOf(s, today);
      const sup = ctx.super;
      const cur = summary(s, ctx.list, { from, to, sup, today, ledger: ctx.ledger });
      const prev = previousFrom ? summary(s, ctx.list, { from: previousFrom, to: previousTo, sup, today, ledger: ctx.ledger }) : null;
      const advRows = advertiserRows(s, ctx);
      const buyers = advRows.filter(a => a.orders > 0);
      const firstOrder = (id) => ctx.ords.filter(o => o.hostId === id).map(o => o.paidDay).sort()[0];
      const commercial = {
        activeAdvertisers: advRows.filter(a => a.activeCampaigns > 0).length,
        newAdvertisers: buyers.filter(a => firstOrder(a.id) >= from && firstOrder(a.id) <= to).length,
        registeredHosts: advRows.length,
        payingHosts: buyers.length,
        activeCampaigns: ctx.list.filter(c => c.status === 'active').length,
        reviewCampaigns: ctx.list.filter(c => c.status === 'review').length,
        expiringCampaigns: ctx.list.filter(c => c.status === 'active' && c.period && diffDays(today, c.period.endExclusive) <= 3).length,
        repeatBuyers: buyers.filter(a => a.orders >= 2).length,
        orders: cur.orders,
        formats: Object.keys(FORMAT_INFO).map(k => ({ key: k, count: ctx.ords.filter(o => o.paidDay >= from && o.paidDay <= to && o.campaign.format === k).length })),
      };
      if (sup) commercial.avgInvestmentCents = cur.orders ? Math.round(cur.economic.purchasedCents / cur.orders) : null;
      const res = {
        simulated: true, range: { from, to }, previous: prev ? { from: previousFrom, to: previousTo } : null,
        commercial, traffic: cur.traffic, sessions: cur.sessions, series: cur.series,
        previousTraffic: prev?.traffic || null, previousSessions: prev?.sessions || null,
        openAnomalies: s.anomalies.filter(a => a.status !== 'resolved' && (sup || !ANOMALY_TYPES[a.type]?.economic)).length,
      };
      if (sup) { res.economic = cur.economic; res.previousEconomic = prev?.economic || null; }
      else res.series = res.series.map(({ purchasesCents, googleSpentCents, ...r }) => r);
      return res;
    },

    async campaigns() {
      await guard('campaigns');
      const s = read();
      const ctx = await ctxOf(s, todayFn());
      return ctx.list.map(c => rowOf(s, c, ctx));
    },

    async campaign(id) {
      await guard('campaign');
      const s = read();
      const ctx = await ctxOf(s, todayFn());
      const c = ctx.list.find(x => x.id === id);
      if (!c) fail('NOT_FOUND');
      return detailOf(s, c, ctx);
    },

    async moderationQueue() {
      await guard('moderationQueue');
      const s = read();
      const ctx = await ctxOf(s, todayFn());
      const queue = ctx.list.filter(c => c.status === 'review').sort((a, b) => String(a.submittedAt).localeCompare(String(b.submittedAt)));
      return Promise.all(queue.map(c => detailOf(s, c, ctx)));
    },

    async advertisers() {
      await guard('advertisers');
      const s = read();
      return advertiserRows(s, await ctxOf(s, todayFn()));
    },

    async anomalies() {
      await guard('anomalies');
      const s = read();
      const sup = role() === 'superadmin';
      return clone(s.anomalies.filter(a => sup || !ANOMALY_TYPES[a.type]?.economic)).map(a => ({ ...a, simulated: true }));
    },

    async campaignAction({ id, action, reasonCode, note, expectedRevision, requestId }) {
      const operator = await guard('campaignAction');
      const s = read();
      if (requestId && s.requests[requestId]) return s.requests[requestId];
      const { c, save } = findCampaign(s, id);
      const today = todayFn();
      if (c.revision !== expectedRevision) fail('CONFLICT');
      if (!ADMIN_ACTIONS[action]) fail('INVALID_INPUT');
      if (!allowedAdminActions(normalizeCampaign(c), today).includes(action)) fail('INVALID_TRANSITION');
      if (validateAction(action, { reasonCode, note })) fail('INVALID_INPUT');
      const reason = reasonText(action, reasonCode, note);
      const before = c.status;
      const at = now();
      const patch = {
        approve: () => ({ status: 'approved', review: null }),
        request_changes: () => ({ status: 'draft', review: { reason, kind: 'changes', at } }),
        reject: () => ({ status: 'draft', review: { reason, kind: 'rejected', at } }),
        suspend: () => ({ status: 'suspended', suspension: { reason, at } }),
        reactivate: () => ({ status: reactivatedStatus(normalizeCampaign(c), today), suspension: null }),
      }[action]();
      Object.assign(c, patch, { revision: c.revision + 1, updatedAt: at });
      (s.events[c.id] || (s.events[c.id] = [])).push({ status: c.status, at, note: reason, operator: operator.email });
      audit(s, operator, `campaign.${action}`, { type: 'campaign', id: c.id, label: c.name }, statusLabel(before), statusLabel(c.status), reason);
      const ctx = await ctxOf(s, today);
      const out = await detailOf(s, c, ctx);
      if (requestId) s.requests[requestId] = out;
      save();
      return out;
    },

    async anomalyAction({ id, action, note, requestId }) {
      const operator = await guard('anomalyAction');
      const s = read();
      if (requestId && s.requests[requestId]) return s.requests[requestId];
      const a = s.anomalies.find(x => x.id === id);
      if (!a || (role() !== 'superadmin' && ANOMALY_TYPES[a.type]?.economic)) fail('NOT_FOUND');
      const next = { take: ['open', 'in_progress'], resolve: ['open', 'in_progress'], reopen: ['resolved'] }[action];
      if (!next || !next.includes(a.status)) fail('INVALID_TRANSITION');
      if (action === 'resolve' && String(note || '').trim().length < 5) fail('INVALID_INPUT');
      const before = a.status;
      a.status = action === 'take' ? 'in_progress' : action === 'resolve' ? 'resolved' : 'open';
      if (action === 'take') a.assignee = operator.email;
      a.history.push({ at: now(), action, operator: operator.email, note: note || null });
      const labels = { open: 'Aperta', in_progress: 'Presa in carico', resolved: 'Risolta' };
      audit(s, operator, `anomaly.${action}`, { type: 'anomaly', id: a.id, label: ANOMALY_TYPES[a.type]?.label || a.type }, labels[before], labels[a.status], note);
      const out = { ...clone(a), simulated: true };
      if (requestId) s.requests[requestId] = out;
      write(s);
      return out;
    },

    // ─── Solo Super Admin ───────────────────────────────────────────────

    async territories() {
      await guard('territories', { economic: true });
      const s = read();
      const today = todayFn();
      const ctx = await ctxOf(s, today);
      const cfg = configAt(s.config, today) || s.config[0];
      const overrides = currentOverrides(s, today);
      const tree = buildTerritoryTree({ regions: Object.entries(regionName).map(([id, name]) => ({ id, name })), provinces: PLACE_DATA.provinces, places: PLACE_DATA.places, stats: territoryStats(s, ctx), overrides, globalBps: cfg.values.googleBps });
      return {
        simulated: true, globalBps: cfg.values.googleBps, window: { from: addDays(today, -29), to: today }, thresholds: TERRITORY_THRESHOLDS, tree,
        overrides: [...s.overrides].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(o => ({ ...o, label: overrideLabel(o.key), scheduled: o.effectiveAt > today })),
      };
    },

    async setTerritoryRate({ level, id, bps, effectiveAt, reason, requestId }) {
      const operator = await guard('setTerritoryRate', { economic: true });
      const s = read();
      if (requestId && s.requests[requestId]) return s.requests[requestId];
      const today = todayFn();
      if (!LEVELS[level] || level === 'global' || !id) fail('INVALID_INPUT');
      if (bps != null && (!Number.isInteger(bps) || bps < 0 || bps > 10000)) fail('INVALID_INPUT');
      if (!effectiveAt || effectiveAt < today || String(reason || '').trim().length < 5) fail('INVALID_INPUT');
      const key = `${level}:${id}`;
      const before = currentOverrides(s, today)[key];
      s.overrides.push({ key, bps: bps ?? null, effectiveAt, createdAt: now(), reason: reason.trim(), operator: operator.email });
      audit(s, operator, 'territory.rate', { type: 'area', id: key, label: overrideLabel(key) }, before != null ? formatPct(before) : 'Ereditata', bps != null ? formatPct(bps) : 'Ereditata', `${reason.trim()} (in vigore dal ${effectiveAt})`);
      const out = { ok: true, simulated: true };
      if (requestId) s.requests[requestId] = out;
      write(s);
      return out;
    },

    async googleAds() {
      await guard('googleAds', { economic: true });
      const s = read();
      const ctx = await ctxOf(s, todayFn());
      const list = googleCampaigns(s, ctx);
      const all = balances(ctx.ledger.entries);
      const clicks = list.reduce((a, g) => a + g.clicks, 0);
      const spent30 = list.reduce((a, g) => a + g.spent30Cents, 0);
      return {
        simulated: true, connection: clone(s.google.connection), controls: clone(s.google.controls),
        totals: {
          reservedCents: all.googleReserved, committedCents: all.googleCommitted, spentCents: all.googleSpent, availableCents: all.googleAvailable,
          activeCampaigns: list.filter(g => g.status === 'active' || g.status === 'limited').length,
          spent30Cents: spent30, clicks, avgCpcCents: clicks ? Math.round(spent30 / clicks) : null, conversions: list.reduce((a, g) => a + g.conversions, 0),
        },
        campaigns: list,
        history: s.audit.filter(a => a.action.startsWith('google.')).slice(-20).reverse(),
      };
    },

    async updateGoogleControls({ patch, reason, requestId }) {
      const operator = await guard('updateGoogleControls', { economic: true });
      const s = read();
      if (requestId && s.requests[requestId]) return s.requests[requestId];
      if (!patch || typeof patch !== 'object' || String(reason || '').trim().length < 5) fail('INVALID_INPUT');
      const c = s.google.controls;
      const allowed = ['globalStop', 'stoppedAreas', 'dailyCapCents', 'monthlyCapCents', 'minActivationCents', 'exhaustionAlertPct', 'anomalyBlock'];
      if (Object.keys(patch).some(k => !allowed.includes(k))) fail('INVALID_INPUT');
      for (const k of ['dailyCapCents', 'monthlyCapCents', 'minActivationCents']) if (k in patch && (!Number.isInteger(patch[k]) || patch[k] < 0)) fail('INVALID_INPUT');
      if ('exhaustionAlertPct' in patch && (!Number.isInteger(patch.exhaustionAlertPct) || patch.exhaustionAlertPct < 1 || patch.exhaustionAlertPct > 100)) fail('INVALID_INPUT');
      if ('stoppedAreas' in patch && (!Array.isArray(patch.stoppedAreas) || patch.stoppedAreas.some(x => !placeById.has(x)))) fail('INVALID_INPUT');
      const next = { ...c, ...patch };
      if (next.dailyCapCents * 28 > next.monthlyCapCents && next.monthlyCapCents > 0 && next.dailyCapCents > next.monthlyCapCents) fail('INVALID_INPUT');
      const describe = (v) => [
        `Stop globale ${v.globalStop ? 'attivo' : 'disattivo'}`,
        `Zone ferme ${v.stoppedAreas.length ? v.stoppedAreas.map(x => placeById.get(x)?.name || x).join(', ') : 'nessuna'}`,
        `Tetto giornaliero ${formatEuro(v.dailyCapCents)}`, `Tetto mensile ${formatEuro(v.monthlyCapCents)}`,
        `Soglia minima ${formatEuro(v.minActivationCents)}`, `Avviso al ${v.exhaustionAlertPct}%`, `Blocco su anomalie ${v.anomalyBlock ? 'sì' : 'no'}`,
      ];
      const b = describe(c), a = describe(next);
      const changed = b.map((x, i) => [x, a[i]]).filter(([x, y]) => x !== y);
      s.google.controls = next;
      audit(s, operator, patch.globalStop === true ? 'google.global_stop' : patch.globalStop === false && c.globalStop ? 'google.global_resume' : 'google.controls', { type: 'google', id: 'controls', label: 'Controlli Google Ads' }, changed.map(x => x[0]).join(' · ') || '—', changed.map(x => x[1]).join(' · ') || '—', reason.trim());
      const out = { controls: clone(next), simulated: true };
      if (requestId) s.requests[requestId] = out;
      write(s);
      return out;
    },

    async ledger() {
      await guard('ledger', { economic: true });
      const s = read();
      const today = todayFn();
      const ctx = await ctxOf(s, today);
      const rec = reconcile(ctx.ledger.entries, { today });
      return {
        simulated: true,
        entries: ctx.ledger.entries.map(e => ({ ...e, flags: rec.flags[e.id] || [], typeLabel: LEDGER_TYPES[e.type] })),
        summary: rec.summary, balances: balances(ctx.ledger.entries),
      };
    },

    async config() {
      await guard('config', { economic: true });
      const s = read();
      const today = todayFn();
      const current = configAt(s.config, today) || s.config[0];
      const pending = s.config.filter(v => v.effectiveAt > today).sort((a, b) => a.effectiveAt.localeCompare(b.effectiveAt));
      return { simulated: true, current: clone(current), pending: clone(pending), latestVersion: Math.max(...s.config.map(v => v.version)), history: clone([...s.config].sort((a, b) => b.version - a.version)) };
    },

    async saveConfig({ values, effectiveAt, reason, expectedVersion, requestId }) {
      const operator = await guard('saveConfig', { economic: true });
      const s = read();
      if (requestId && s.requests[requestId]) return s.requests[requestId];
      const today = todayFn();
      const latest = Math.max(...s.config.map(v => v.version));
      if (expectedVersion !== latest) fail('CONFLICT');
      const clean = Object.fromEntries(CONFIG_FIELDS.map(f => [f.key, values?.[f.key]]));
      if (Object.keys(validateConfig(clean, { today, effectiveAt, reason })).length) fail('INVALID_INPUT');
      const prev = s.config.find(v => v.version === latest);
      const diff = configDiff(prev.values, clean);
      if (!diff.length) fail('INVALID_INPUT');
      const version = { version: latest + 1, values: clean, effectiveAt, createdAt: now(), reason: reason.trim(), operator: operator.email };
      s.config.push(version);
      audit(s, operator, 'config.save', { type: 'config', id: `v${version.version}`, label: `Configurazione economica v${version.version}` },
        diff.map(d => `${d.label} ${formatConfigValue(d.kind, d.before)}`).join(' · '), diff.map(d => `${d.label} ${formatConfigValue(d.kind, d.after)}`).join(' · '), `${reason.trim()} (in vigore dal ${effectiveAt}, solo nuovi acquisti)`);
      const out = { version: clone(version), simulated: true };
      if (requestId) s.requests[requestId] = out;
      write(s);
      return out;
    },

    async scenarios() {
      await guard('scenarios', { economic: true });
      return clone(read().scenarios);
    },

    async saveScenario({ id, name, inputs, requestId }) {
      const operator = await guard('saveScenario', { economic: true });
      const s = read();
      if (requestId && s.requests[requestId]) return s.requests[requestId];
      if (!String(name || '').trim() || !inputs || typeof inputs !== 'object') fail('INVALID_INPUT');
      const existing = id ? s.scenarios.find(x => x.id === id) : null;
      const sc = existing || { id: `scn-${s.seq++}`, createdAt: now() };
      Object.assign(sc, { name: String(name).trim().slice(0, 80), inputs: clone(inputs), updatedAt: now(), operator: operator.email });
      if (!existing) s.scenarios.push(sc);
      audit(s, operator, 'scenario.save', { type: 'scenario', id: sc.id, label: sc.name }, existing ? 'Scenario esistente' : '—', 'Scenario salvato (nessun effetto sui parametri reali)', null);
      if (requestId) s.requests[requestId] = clone(sc);
      write(s);
      return clone(sc);
    },

    async deleteScenario({ id }) {
      const operator = await guard('deleteScenario', { economic: true });
      const s = read();
      const sc = s.scenarios.find(x => x.id === id);
      if (!sc) fail('NOT_FOUND');
      s.scenarios = s.scenarios.filter(x => x.id !== id);
      audit(s, operator, 'scenario.delete', { type: 'scenario', id, label: sc.name }, 'Scenario salvato', 'Eliminato', null);
      write(s);
      return { ok: true };
    },

    async audit() {
      await guard('audit', { economic: true });
      return clone([...read().audit].sort((a, b) => b.at.localeCompare(a.at))).map(a => ({ ...a, simulated: true }));
    },
  };

  const sim = {
    role,
    setRole(r) { storage.setItem(ROLE_KEY, r === 'admin' ? 'admin' : 'superadmin'); },
    reset() { storage.removeItem(ADMIN_KEY); factCache.clear(); },
    state: () => read(),
  };
  return { api, sim };
}

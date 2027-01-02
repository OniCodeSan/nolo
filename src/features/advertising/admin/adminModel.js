// Logica pura della sezione "MoviQ Advertising" (ADV-07B/C/D). Niente React, niente rete.
// Importi in centesimi EUR, percentuali in punti base (4000 = 40%), giorni
// commerciali Europe/Rome. Le regole di ripartizione seguono supabase/adv/001_core.sql
// (adv.record_paid): quota Google = round(totale × bps / 10000), il resto è interno;
// per giorno g/days più un centesimo ai primi g % days giorni.
// Questo file NON decide nulla di economico: replica i calcoli per mostrarli e
// simularli. Le scritture reali restano lato server (Codex).

import { addDays, diffDays, isIsoDate, romeToday, formatEuro } from '../services/campaignModel.js';
import { safeDiv } from '../analytics/analyticsModel.js';

// ─── Ruoli e sezioni ─────────────────────────────────────────────────────
// admin = amministratore MoviQ (profiles.is_admin): moderazione e campagne,
// nessun dato economico interno. superadmin = concessione esplicita lato server
// (adv.operators), registrata e revocabile: tutto, compresi soldi e Google Ads.

export const ROLES = {
  superadmin: { label: 'Super Admin' },
  admin: { label: 'Amministratore' },
};

export const ADV_ADMIN_BASE = '/admin/adv';

export const SECTIONS = [
  { id: 'dashboard', path: '', label: 'Panoramica', icon: 'grid', roles: ['superadmin', 'admin'] },
  { id: 'moderation', path: 'moderazione', label: 'Moderazione', icon: 'check', roles: ['superadmin', 'admin'] },
  { id: 'campaigns', path: 'campagne', label: 'Campagne', icon: 'list', roles: ['superadmin', 'admin'] },
  { id: 'advertisers', path: 'inserzionisti', label: 'Inserzionisti', icon: 'user', roles: ['superadmin', 'admin'] },
  { id: 'territories', path: 'territori', label: 'Territori', icon: 'map', roles: ['superadmin'], economic: true },
  { id: 'google', path: 'google-ads', label: 'Google Ads', icon: 'bolt', roles: ['superadmin'], economic: true },
  { id: 'accounting', path: 'contabilita', label: 'Contabilità', icon: 'euro', roles: ['superadmin'], economic: true },
  { id: 'config', path: 'configurazione', label: 'Configurazione', icon: 'settings', roles: ['superadmin'], economic: true },
  { id: 'anomalies', path: 'anomalie', label: 'Anomalie', icon: 'bell', roles: ['superadmin', 'admin'] },
  { id: 'audit', path: 'registro', label: 'Registro', icon: 'list', roles: ['superadmin'] },
];

export const sectionPath = (id) => {
  const s = SECTIONS.find(x => x.id === id);
  return s?.path ? `${ADV_ADMIN_BASE}/${s.path}` : ADV_ADMIN_BASE;
};

export const canAccess = (sectionId, role) => !!SECTIONS.find(s => s.id === sectionId)?.roles.includes(role);
export const isSuperAdmin = (access) => access?.role === 'superadmin';

// ─── Moderazione e azioni sulle campagne ─────────────────────────────────

export const REVIEW_REASONS = [
  { id: 'graphic', label: 'Grafica non conforme' },
  { id: 'low_quality', label: 'Immagine di bassa qualità' },
  { id: 'misleading', label: 'Informazioni ingannevoli' },
  { id: 'price', label: 'Prezzo non coerente' },
  { id: 'vehicle_unavailable', label: 'Veicolo non disponibile' },
  { id: 'not_relevant', label: 'Contenuto non pertinente' },
  { id: 'destination', label: 'Destinazione non valida' },
  { id: 'company_data', label: 'Dati aziendali incompleti' },
  { id: 'other', label: 'Altro' },
];

export const SUSPEND_REASONS = [
  { id: 'report', label: 'Segnalazione in verifica' },
  { id: 'misleading', label: 'Informazioni ingannevoli' },
  { id: 'vehicle_unavailable', label: 'Veicolo non disponibile' },
  { id: 'suspicious_traffic', label: 'Traffico sospetto' },
  { id: 'payment', label: 'Problema di pagamento' },
  { id: 'other', label: 'Altro' },
];

// Stati di arrivo coerenti con gli 8 stati di adv.campaigns: rifiuto e
// richiesta di modifiche riportano in bozza con motivo (review.kind distingue).
export const ADMIN_ACTIONS = {
  approve: { label: 'Approva', from: ['review'], to: 'approved', reason: false, tone: 'success', critical: true },
  request_changes: { label: 'Richiedi modifiche', from: ['review'], to: 'draft', reason: true, reasons: REVIEW_REASONS, tone: 'accent', critical: true },
  reject: { label: 'Rifiuta', from: ['review'], to: 'draft', reason: true, reasons: REVIEW_REASONS, tone: 'alert', critical: true },
  suspend: { label: 'Sospendi', from: ['active', 'scheduled', 'paused'], to: 'suspended', reason: true, reasons: SUSPEND_REASONS, tone: 'alert', critical: true },
  reactivate: { label: 'Riattiva', from: ['suspended'], to: null, reason: true, reasons: [{ id: 'resolved', label: 'Verifica conclusa' }, { id: 'other', label: 'Altro' }], tone: 'success', critical: true },
};

export function allowedAdminActions(c, today = romeToday()) {
  const out = [];
  for (const [id, a] of Object.entries(ADMIN_ACTIONS)) {
    if (!a.from.includes(c?.status)) continue;
    if (id === 'reactivate' && !(c.period?.endExclusive && today < c.period.endExclusive)) continue;
    out.push(id);
  }
  return out;
}

// Stato dopo la riattivazione: dipende dal calendario, non dal client.
export function reactivatedStatus(c, today = romeToday()) {
  if (!c.period?.start) return 'approved';
  if (today < c.period.start) return 'scheduled';
  if (today < c.period.endExclusive) return 'active';
  return 'ended';
}

// Motivazione obbligatoria dove serve: codice predefinito più eventuale nota.
export function validateAction(actionId, { reasonCode, note } = {}) {
  const a = ADMIN_ACTIONS[actionId];
  if (!a) return 'Azione non valida.';
  if (!a.reason) return null;
  if (!reasonCode) return 'Scegli una motivazione.';
  if (reasonCode === 'other' && !String(note || '').trim()) return 'Con "Altro" scrivi una nota.';
  if (String(note || '').length > 500) return 'La nota supera i 500 caratteri.';
  return null;
}

export function reasonText(actionId, reasonCode, note) {
  const a = ADMIN_ACTIONS[actionId];
  const label = a?.reasons?.find(r => r.id === reasonCode)?.label;
  const n = String(note || '').trim();
  if (!label) return n || null;
  return reasonCode === 'other' ? n : n ? `${label}. ${n}` : label;
}

// ─── Ripartizione (stesse regole di adv.record_paid) ─────────────────────

// Arrotondamento come numeric round di PostgreSQL: metà lontano da zero.
export function splitCents(totalCents, bps) {
  if (!Number.isInteger(totalCents) || totalCents < 0 || !Number.isInteger(bps) || bps < 0 || bps > 10000) return null;
  const google = Math.floor((totalCents * bps + 5000) / 10000);
  return { googleCents: google, internalCents: totalCents - google };
}

export function dailyAllocation(totalCents, days, bps) {
  const s = splitCents(totalCents, bps);
  if (!s || !Number.isInteger(days) || days <= 0 || totalCents % days !== 0) return null;
  const daily = totalCents / days;
  return Array.from({ length: days }, (_, i) => {
    const g = Math.floor(s.googleCents / days) + (i < s.googleCents % days ? 1 : 0);
    return { google: g, internal: daily - g };
  });
}

export const complementBps = (bps) => 10000 - bps;
export const bpsToPct = (bps) => (Number.isFinite(bps) ? bps / 100 : null);
export const pctToBps = (pct) => {
  const n = Number(String(pct).replace(',', '.'));
  return Number.isFinite(n) ? Math.round(n * 100) : null;
};
export function formatPct(bps, digits = 0) {
  if (!Number.isFinite(bps)) return '—';
  return `${new Intl.NumberFormat('it-IT', { minimumFractionDigits: digits, maximumFractionDigits: 2 }).format(bps / 100)}%`;
}

// ─── Configurazione economica ───────────────────────────────────────────

export const CONFIG_FIELDS = [
  { key: 'googleBps', label: 'Quota Google Ads', unit: '%', kind: 'bps', min: 0, max: 10000 },
  { key: 'minDailyCents', label: 'Budget minimo giornaliero', unit: '€', kind: 'cents', min: 100 },
  { key: 'maxDailyCents', label: 'Budget massimo giornaliero', unit: '€', kind: 'cents', min: 100 },
  { key: 'minDays', label: 'Durata minima', unit: 'giorni', kind: 'int', min: 1, max: 366 },
  { key: 'maxDays', label: 'Durata massima', unit: 'giorni', kind: 'int', min: 1, max: 366 },
  { key: 'maxRadiusKm', label: 'Raggio massimo', unit: 'km', kind: 'int', min: 1, max: 100 },
  { key: 'maxFleetCars', label: 'Veicoli massimi per campagna', unit: '', kind: 'int', min: 2, max: 50 },
  { key: 'leadDays', label: 'Giorni di preavviso', unit: 'giorni', kind: 'int', min: 0, max: 30 },
];

// Valori iniziali ESCLUSIVAMENTE DIMOSTRATIVI (brief ADV-07 §15), non un listino.
export const DEMO_CONFIG = {
  googleBps: 4000, minDailyCents: 300, maxDailyCents: 50000, minDays: 7, maxDays: 90, maxRadiusKm: 50, maxFleetCars: 6, leadDays: 1,
};

export function validateConfig(v, { today = romeToday(), effectiveAt, reason } = {}) {
  const e = {};
  for (const f of CONFIG_FIELDS) {
    const x = v?.[f.key];
    if (!Number.isInteger(x)) { e[f.key] = 'Inserisci un numero intero.'; continue; }
    if (f.min != null && x < f.min) e[f.key] = `Minimo ${f.kind === 'cents' ? formatEuro(f.min) : f.kind === 'bps' ? formatPct(f.min) : f.min}.`;
    if (f.max != null && x > f.max) e[f.key] = `Massimo ${f.kind === 'bps' ? formatPct(f.max) : f.max}.`;
  }
  if (!e.minDailyCents && !e.maxDailyCents && v.minDailyCents > v.maxDailyCents) e.maxDailyCents = 'Deve essere almeno pari al minimo.';
  if (!e.minDays && !e.maxDays && v.minDays > v.maxDays) e.maxDays = 'Deve essere almeno pari alla durata minima.';
  if (effectiveAt !== undefined) {
    if (!isIsoDate(effectiveAt)) e.effectiveAt = 'Scegli la data di entrata in vigore.';
    else if (effectiveAt < today) e.effectiveAt = 'Non si può applicare una modifica al passato.';
  }
  if (reason !== undefined && String(reason || '').trim().length < 5) e.reason = 'Scrivi la motivazione (almeno 5 caratteri).';
  return e;
}

export function configDiff(before = {}, after = {}) {
  return CONFIG_FIELDS.filter(f => before[f.key] !== after[f.key]).map(f => ({ key: f.key, label: f.label, before: before[f.key], after: after[f.key], kind: f.kind }));
}

export function formatConfigValue(kind, v) {
  if (v == null) return '—';
  if (kind === 'bps') return formatPct(v);
  if (kind === 'cents') return formatEuro(v);
  return new Intl.NumberFormat('it-IT').format(v);
}

// Versione in vigore in un istante: ultima con effectiveAt ≤ giorno.
export function configAt(history = [], day = romeToday()) {
  return [...history].filter(h => h.effectiveAt <= day).sort((a, b) => b.effectiveAt.localeCompare(a.effectiveAt) || b.version - a.version)[0] || null;
}

// ─── Simulatore (separato dalla configurazione operativa) ───────────────

export const SIMULATOR_DEFAULTS = {
  hosts: 500, payingPct: 20, avgMonthlyCents: 15000, googlePct: 40, feePct: 0, fixedMonthlyCents: 0, otherVariablePct: 0,
};

export function simulate(p) {
  const n = (v) => (Number.isFinite(v) && v >= 0 ? v : 0);
  const paying = Math.round(n(p.hosts) * Math.min(100, n(p.payingPct)) / 100);
  const revenue = paying * Math.round(n(p.avgMonthlyCents));
  const google = Math.round(revenue * Math.min(100, n(p.googlePct)) / 100);
  const internal = revenue - google;
  const fees = Math.round(revenue * n(p.feePct) / 100);
  const otherVariable = Math.round(revenue * n(p.otherVariablePct) / 100);
  const contribution = internal - fees - otherVariable;
  const operating = contribution - Math.round(n(p.fixedMonthlyCents));
  return { paying, revenueMonthly: revenue, revenueYearly: revenue * 12, googleMonthly: google, internalMonthly: internal, feesMonthly: fees, otherVariableMonthly: otherVariable, contributionMonthly: contribution, operatingMonthly: operating };
}

// ─── Territori: Comune > Provincia > Regione > Globale ──────────────────

export const LEVELS = { municipality: 'Comune', province: 'Provincia', region: 'Regione', global: 'Globale' };

// overrides: { 'municipality:it-napoli': 2000, 'province:NA': 2500, 'region:cam': 3000 }
export function resolveRate(node, overrides = {}, globalBps, labels = {}) {
  const chain = [];
  if (node.level === 'municipality') chain.push(['municipality', node.id], ['province', node.province], ['region', node.regionId]);
  if (node.level === 'province') chain.push(['province', node.id], ['region', node.regionId]);
  if (node.level === 'region') chain.push(['region', node.id]);
  for (const [i, [level, id]] of chain.entries()) {
    const v = overrides[`${level}:${id}`];
    if (Number.isInteger(v)) return { bps: v, level, id, custom: i === 0, from: i === 0 ? null : (labels[`${level}:${id}`] || id) };
  }
  return { bps: globalBps, level: 'global', id: null, custom: false, from: 'Configurazione globale' };
}

export const TERRITORY_FILTERS = {
  fewAdvertisers: { label: 'Pochi inserzionisti', test: (r, t) => r.hosts > 0 && r.activeAdvertisers < t.minAdvertisers },
  lowBudget: { label: 'Budget insufficiente', test: (r, t) => r.activeCampaigns > 0 && r.googleAvailableCents < t.minActivationCents },
  carsNoTraffic: { label: 'Molte auto, poco traffico', test: (r, t) => r.fleet >= t.manyCars && safeDiv(r.organicSessions + r.paidSessions, r.fleet) < t.lowSessionsPerCar },
  trafficNoCars: { label: 'Molto traffico, poche auto', test: (r, t) => r.organicSessions + r.paidSessions >= t.highSessions && r.fleet < t.fewCars },
  noCoverage: { label: 'Senza copertura pubblicitaria', test: (r) => r.hosts > 0 && r.activeCampaigns === 0 },
};

export const TERRITORY_THRESHOLDS = { minAdvertisers: 2, minActivationCents: 2000, manyCars: 20, lowSessionsPerCar: 15, highSessions: 1500, fewCars: 8 };

// Somma dei figli per i livelli superiori. Le percentuali non si sommano.
// googleCommittedCents = impegni aperti (non ancora confermati come spesa).
const SUM_KEYS = ['hosts', 'activeAdvertisers', 'fleet', 'activeCampaigns', 'revenueCents', 'googleReservedCents', 'googleSpentCents', 'googleCommittedCents', 'organicSessions', 'paidSessions', 'contacts'];

export function rollup(children) {
  const out = Object.fromEntries(SUM_KEYS.map(k => [k, 0]));
  for (const c of children) for (const k of SUM_KEYS) out[k] += c[k] || 0;
  out.googleAvailableCents = out.googleReservedCents - out.googleCommittedCents - out.googleSpentCents;
  return out;
}

// Albero regione → provincia → comune con metriche e percentuale risolta.
export function buildTerritoryTree({ regions = [], provinces = [], places = [], stats = {}, overrides = {}, globalBps }) {
  const labels = {};
  for (const r of regions) labels[`region:${r.id}`] = r.name;
  for (const p of provinces) labels[`province:${p.id}`] = p.name;
  for (const m of places) labels[`municipality:${m.id}`] = m.name;
  const muni = places.map(m => {
    const s = stats[m.id] || {};
    const base = rollup([s]);
    return { ...base, id: m.id, level: 'municipality', name: m.name, province: m.province, regionId: m.regionId, center: m.center, rate: resolveRate({ level: 'municipality', id: m.id, province: m.province, regionId: m.regionId }, overrides, globalBps, labels) };
  });
  const prov = provinces.map(p => {
    const children = muni.filter(m => m.province === p.id);
    return { ...rollup(children), id: p.id, level: 'province', name: p.name, regionId: p.regionId, children, rate: resolveRate({ level: 'province', id: p.id, regionId: p.regionId }, overrides, globalBps, labels) };
  }).filter(p => p.children.length);
  return regions.map(r => {
    const children = prov.filter(p => p.regionId === r.id);
    const center = avgCenter(children.flatMap(p => p.children.map(m => m.center)));
    return { ...rollup(children), id: r.id, level: 'region', name: r.name, center, children, rate: resolveRate({ level: 'region', id: r.id }, overrides, globalBps, labels) };
  }).filter(r => r.children.length).sort((a, b) => a.name.localeCompare(b.name, 'it'));
}

function avgCenter(points) {
  if (!points.length) return null;
  return [points.reduce((s, p) => s + p[0], 0) / points.length, points.reduce((s, p) => s + p[1], 0) / points.length];
}

export function flattenTree(tree) {
  const out = [];
  for (const r of tree) { out.push(r); for (const p of r.children) { out.push(p); for (const m of p.children) out.push(m); } }
  return out;
}

// ─── Contabilità e riconciliazione ──────────────────────────────────────

export const LEDGER_TYPES = {
  purchase: 'Acquisto campagna',
  internal_share: 'Quota interna',
  google_reserve: 'Accantonamento Google Ads',
  google_commit: 'Impegno Google Ads',
  google_spend: 'Spesa Google confermata',
  reversal: 'Storno',
  refund: 'Rimborso',
  payment_fee: 'Commissione pagamento',
  adjustment: 'Rettifica amministrativa',
};

export const LEDGER_STATUS = { confirmed: 'Confermato', pending: 'In attesa', reversed: 'Stornato' };

export const RECON_FLAGS = {
  difference: { label: 'Differenza contabile', level: 'critical' },
  negative: { label: 'Budget negativo', level: 'critical' },
  unreconciled: { label: 'Spesa non riconciliata', level: 'warning' },
  duplicate: { label: 'Importo duplicato', level: 'critical' },
  unused: { label: 'Fondi non utilizzati', level: 'info' },
};

// Controlli sui movimenti (un movimento = { id, type, orderId, areaId, day, endDay?, cents, status, ref }).
// Restituisce i flag per movimento e un riepilogo per tipo.
export function reconcile(entries = [], { today = romeToday(), unusedAfterDays = 7 } = {}) {
  const flags = new Map();
  const flag = (id, f) => flags.set(id, [...(flags.get(id) || []), f]);

  // Duplicati: stesso tipo, riferimento e importo.
  const seen = new Map();
  for (const e of entries) {
    if (!e.ref) continue;
    const k = `${e.type}|${e.ref}|${e.cents}`;
    if (seen.has(k)) { flag(e.id, 'duplicate'); flag(seen.get(k), 'duplicate'); } else seen.set(k, e.id);
  }
  // Differenze: acquisto ≠ quota interna + accantonamento Google dello stesso ordine.
  const byOrder = new Map();
  for (const e of entries) if (e.orderId) (byOrder.get(e.orderId) || byOrder.set(e.orderId, []).get(e.orderId)).push(e);
  for (const list of byOrder.values()) {
    const purchase = list.filter(e => e.type === 'purchase' && e.status !== 'reversed');
    if (!purchase.length) continue;
    const paid = purchase[0].cents;
    const split = list.filter(e => (e.type === 'internal_share' || e.type === 'google_reserve') && e.status !== 'reversed').reduce((s, e) => s + e.cents, 0);
    if (split !== paid) for (const e of list) if (e.type !== 'google_commit' && e.type !== 'google_spend') flag(e.id, 'difference');
  }
  // Per area: riserva − spesa (budget negativo), spesa senza impegno o in attesa
  // (non riconciliata), riserve di periodi chiusi senza alcuna spesa (fondi fermi).
  const byArea = new Map();
  for (const e of entries) {
    const googleReversal = e.type === 'reversal' && e.account === 'google';
    if (!e.areaId || (!['google_reserve', 'google_commit', 'google_spend'].includes(e.type) && !googleReversal) || e.status === 'reversed') continue;
    const cur = byArea.get(e.areaId) || byArea.set(e.areaId, { reserve: 0, commit: 0, spend: 0, list: [] }).get(e.areaId);
    if (googleReversal) { cur.reserve -= e.cents; continue; }
    cur[{ google_reserve: 'reserve', google_commit: 'commit', google_spend: 'spend' }[e.type]] += e.cents;
    cur.list.push(e);
  }
  for (const v of byArea.values()) {
    const spends = v.list.filter(e => e.type === 'google_spend');
    const commits = v.list.filter(e => e.type === 'google_commit');
    if (v.reserve - v.spend < 0) for (const e of spends) flag(e.id, 'negative');
    for (const e of spends) if (e.status === 'pending' || !commits.some(c => c.day === e.day)) flag(e.id, 'unreconciled');
    for (const e of v.list) {
      if (e.type !== 'google_reserve' || !e.endDay || diffDays(e.endDay, today) <= unusedAfterDays) continue;
      if (!spends.some(x => x.day >= e.day && x.day <= e.endDay)) flag(e.id, 'unused');
    }
  }
  const summary = Object.fromEntries(Object.keys(RECON_FLAGS).map(k => [k, 0]));
  for (const list of flags.values()) for (const f of new Set(list)) summary[f] += 1;
  return { flags: Object.fromEntries([...flags].map(([k, v]) => [k, [...new Set(v)]])), summary };
}

// Saldo per conto derivato dai movimenti (entrate positive, uscite negative).
// Impegno Google: budget assegnato alle campagne Google per la settimana in
// corso, ancora "in attesa" finché Google non conferma la spesa; gli impegni
// confermati sono chiusi dalla spesa e l'eventuale avanzo torna disponibile.
export function balances(entries = []) {
  const sign = { purchase: 1, refund: -1, payment_fee: -1, adjustment: 1 };
  let cash = 0, googleReserved = 0, googleOpenCommitted = 0, googleSpent = 0, internal = 0, refunds = 0;
  for (const e of entries) {
    if (e.status === 'reversed') continue;
    if (e.type in sign && e.status === 'confirmed') cash += sign[e.type] * e.cents;
    if (e.type === 'refund') refunds += e.cents;
    if (e.type === 'google_reserve') googleReserved += e.cents;
    if (e.type === 'reversal' && e.account === 'google') googleReserved -= e.cents;
    if (e.type === 'google_commit' && e.status === 'pending') googleOpenCommitted += e.cents;
    if (e.type === 'google_spend') googleSpent += e.cents;
    if (e.type === 'internal_share') internal += e.cents;
    if (e.type === 'reversal' && e.account === 'internal') internal -= e.cents;
  }
  return { cash, internal, refunds, googleReserved, googleCommitted: googleOpenCommitted, googleSpent, googleAvailable: googleReserved - googleSpent - googleOpenCommitted };
}

// ─── Anomalie ───────────────────────────────────────────────────────────

export const ANOMALY_LEVELS = {
  info: { label: 'Informazione', tone: 'neutral', rank: 1 },
  warning: { label: 'Attenzione', tone: 'accent', rank: 2 },
  critical: { label: 'Critico', tone: 'alert', rank: 3 },
};

export const ANOMALY_TYPES = {
  repeated_clicks: { label: 'Clic ripetuti', economic: false },
  suspicious_traffic: { label: 'Traffico sospetto', economic: false },
  spike: { label: 'Picco anomalo', economic: false },
  no_impressions: { label: 'Campagna senza impression', economic: false },
  low_performance: { label: 'Rendimento insufficiente', economic: false },
  delivery_error: { label: 'Errore di erogazione', economic: false },
  payment_error: { label: 'Errore di pagamento', economic: true },
  google_sync_error: { label: 'Errore di sincronizzazione Google', economic: true },
};

export const ANOMALY_STATUS = { open: 'Aperta', in_progress: 'Presa in carico', resolved: 'Risolta' };

export const anomalyOrder = (a, b) => (ANOMALY_LEVELS[b.level]?.rank || 0) - (ANOMALY_LEVELS[a.level]?.rank || 0) || String(b.detectedAt).localeCompare(String(a.detectedAt));

// ─── Registro delle attività ────────────────────────────────────────────

export const AUDIT_ACTIONS = {
  'campaign.approve': 'Approvazione campagna',
  'campaign.request_changes': 'Richiesta di modifiche',
  'campaign.reject': 'Rifiuto campagna',
  'campaign.suspend': 'Sospensione campagna',
  'campaign.reactivate': 'Riattivazione campagna',
  'anomaly.take': 'Anomalia presa in carico',
  'anomaly.resolve': 'Anomalia risolta',
  'anomaly.reopen': 'Anomalia riaperta',
  'config.save': 'Configurazione economica',
  'territory.rate': 'Quota Google territoriale',
  'google.controls': 'Controlli Google Ads',
  'google.global_stop': 'Stop globale Google Ads',
  'google.global_resume': 'Ripresa Google Ads',
  'scenario.save': 'Scenario del simulatore',
  'scenario.delete': 'Scenario eliminato',
  'access.denied': 'Accesso negato',
};

export const AUDIT_GROUPS = {
  campaign: 'Campagne e moderazione', anomaly: 'Anomalie', config: 'Configurazione', territory: 'Territori', google: 'Google Ads', scenario: 'Simulatore', access: 'Accessi',
};

export const AUDIT_OUTCOMES = { ok: { label: 'Riuscita', tone: 'success' }, denied: { label: 'Negata', tone: 'alert' }, error: { label: 'Errore', tone: 'alert' } };

export const auditGroup = (action) => String(action || '').split('.')[0];

// Filtro del registro: periodo (estremi inclusi, giorno Europe/Rome), operatore, gruppo, esito.
export function filterAudit(rows = [], { from, to, operator, group, outcome } = {}) {
  const day = (ts) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome' }).format(new Date(ts));
  return rows.filter(r => (!from || day(r.at) >= from) && (!to || day(r.at) <= to) && (!operator || r.operator?.email === operator)
    && (!group || auditGroup(r.action) === group) && (!outcome || r.outcome === outcome));
}

// Filtro dei movimenti contabili.
export function filterLedger(rows = [], { from, to, type, status, flag, areaId } = {}) {
  return rows.filter(r => (!from || r.day >= from) && (!to || r.day <= to) && (!type || r.type === type) && (!status || r.status === status)
    && (!flag || (r.flags || []).includes(flag)) && (!areaId || r.areaId === areaId));
}

export const ANOMALY_ACTIONS = {
  take: { label: 'Prendi in carico', short: 'Prendi in carico', from: ['open'], note: false },
  resolve: { label: 'Segna come risolta', short: 'Risolvi', from: ['open', 'in_progress'], note: true },
  reopen: { label: 'Riapri', short: 'Riapri', from: ['resolved'], note: false },
};
export const anomalyActions = (a) => Object.entries(ANOMALY_ACTIONS).filter(([, x]) => x.from.includes(a?.status)).map(([k]) => k);

// ─── Inserzionisti ──────────────────────────────────────────────────────

export const ADVERTISER_SEGMENTS = {
  never: { label: 'Mai acquistato', test: (a) => a.orders === 0 },
  first: { label: 'Primo acquisto', test: (a) => a.orders === 1 },
  repeat: { label: 'Cliente ricorrente', test: (a) => a.orders >= 2 },
  inactive30: { label: 'Inattivo da 30 giorni', test: (a, today) => a.lastPurchase && diffDays(a.lastPurchase, today) >= 30 },
  inactive60: { label: 'Inattivo da 60 giorni', test: (a, today) => a.lastPurchase && diffDays(a.lastPurchase, today) >= 60 },
  inactive90: { label: 'Inattivo da 90 giorni', test: (a, today) => a.lastPurchase && diffDays(a.lastPurchase, today) >= 90 },
};

export const VERIFICATION = {
  verified: { label: 'Verificato', tone: 'success' },
  pending: { label: 'In verifica', tone: 'accent' },
  rejected: { label: 'Non verificato', tone: 'alert' },
  none: { label: 'Da verificare', tone: 'neutral' },
};

// ─── Difesa in profondità: niente economia per chi non è Super Admin ────

const ECONOMIC_KEY = /^(google\w*|internal\w*|margin\w*|revenue\w*|bps|fees?\w*|refunds?\w*|ledger|balance\w*|contribution\w*|split\w*|policy\w*|cash\w*|invested\w*|avgInvestment\w*|economic)$/i;

export function stripEconomic(value) {
  if (Array.isArray(value)) return value.map(stripEconomic);
  if (!value || typeof value !== 'object') return value;
  const out = {};
  for (const [k, v] of Object.entries(value)) if (!ECONOMIC_KEY.test(k)) out[k] = stripEconomic(v);
  return out;
}

export { addDays };

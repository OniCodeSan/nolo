// Logica pura della dashboard del noleggiatore (ADV-07A). Niente React, niente rete.
// Definizioni da docs/adv/README.md §Metriche:
//   CTR = clic sugli annunci / visualizzazioni
//   costo medio per clic = valore dei giorni erogati / clic
//   costo medio per contatto = valore dei giorni erogati / (clic WhatsApp + clic telefono)
// Con divisore zero il valore è null e la UI mostra un trattino.
// I clic di contatto NON sono prenotazioni né clienti acquisiti.

import { addDays, diffDays, isIsoDate, romeToday, formatEuro, formatCount, formatCtr, formatDay, campaignPeriod, daysLeft } from '../services/campaignModel.js';

// ─── Periodi (giorni commerciali Europe/Rome, estremi inclusi) ───────────

export const PERIOD_PRESETS = [
  { id: 'today', label: 'Oggi' },
  { id: 'yesterday', label: 'Ieri' },
  { id: 'last7', label: 'Ultimi 7 giorni' },
  { id: 'last15', label: 'Ultimi 15 giorni' },
  { id: 'last30', label: 'Ultimi 30 giorni' },
  { id: 'thisMonth', label: 'Questo mese' },
  { id: 'prevMonth', label: 'Mese precedente' },
  { id: 'last90', label: 'Ultimi 90 giorni' },
  { id: 'custom', label: 'Personalizzato' },
];

export const MAX_RANGE_DAYS = 366;

const monthStart = (iso) => `${iso.slice(0, 7)}-01`;
const monthEnd = (iso) => addDays(monthStart(addDays(monthStart(iso), 32)), -1);
const span = (from, to) => ({ from, to, days: diffDays(from, to) + 1 });

// Restituisce { from, to, days } oppure { error }.
export function resolvePeriod(preset, { today = romeToday(), from, to } = {}) {
  switch (preset) {
    case 'today': return span(today, today);
    case 'yesterday': { const y = addDays(today, -1); return span(y, y); }
    case 'last7': return span(addDays(today, -6), today);
    case 'last15': return span(addDays(today, -14), today);
    case 'last30': return span(addDays(today, -29), today);
    case 'last90': return span(addDays(today, -89), today);
    case 'thisMonth': return span(monthStart(today), today);
    case 'prevMonth': { const p = addDays(monthStart(today), -1); return span(monthStart(p), p); }
    case 'custom': {
      if (!isIsoDate(from) || !isIsoDate(to)) return { error: 'Scegli la data di inizio e di fine.' };
      if (from > to) return { error: 'La data di inizio deve precedere quella di fine.' };
      if (to > today) return { error: 'Non si possono scegliere giorni futuri.' };
      if (diffDays(from, to) + 1 > MAX_RANGE_DAYS) return { error: `L’intervallo massimo è di ${MAX_RANGE_DAYS} giorni.` };
      return span(from, to);
    }
    default: return { error: 'Periodo non valido.' };
  }
}

// Periodo precedente equivalente: stessa durata subito prima. Per i mesi si
// confronta con il mese prima (stessi giorni del mese per "Questo mese").
export function previousPeriod(period, preset) {
  if (!period || period.error) return null;
  if (preset === 'thisMonth') {
    const prevEnd = addDays(period.from, -1);
    const start = monthStart(prevEnd);
    const last = addDays(start, Math.min(period.days, diffDays(start, prevEnd) + 1) - 1);
    return span(start, last);
  }
  if (preset === 'prevMonth') {
    const prevEnd = addDays(period.from, -1);
    return span(monthStart(prevEnd), monthEnd(prevEnd));
  }
  return span(addDays(period.from, -period.days), addDays(period.from, -1));
}

export function periodLabel(p) {
  if (!p || p.error) return '—';
  if (p.from === p.to) return formatDay(p.from);
  return `${formatDay(p.from, { year: p.from.slice(0, 4) !== p.to.slice(0, 4) })} – ${formatDay(p.to)}`;
}

// ─── Metriche ────────────────────────────────────────────────────────────

export const COUNT_KEYS = ['impressions', 'clicks', 'storeVisits', 'vehicleViews', 'whatsapp', 'phone'];

const num = (v) => (Number.isFinite(v) && v >= 0 ? v : 0);

export function emptyCounts() {
  return { impressions: 0, clicks: 0, storeVisits: 0, vehicleViews: 0, whatsapp: 0, phone: 0, spendCents: 0 };
}

export function addCounts(a, b) {
  const out = { ...a };
  for (const k of [...COUNT_KEYS, 'spendCents']) out[k] = num(a[k]) + num(b?.[k]);
  return out;
}

// Divisione sicura: null se il divisore è zero o mancante.
export const safeDiv = (a, b) => (Number.isFinite(a) && Number.isFinite(b) && b > 0 ? a / b : null);

export function metrics(t = {}) {
  const contacts = num(t.whatsapp) + num(t.phone);
  return {
    contacts,
    ctr: safeDiv(num(t.clicks), num(t.impressions)),
    cpcCents: t.spendCents == null ? null : safeDiv(num(t.spendCents), num(t.clicks)),
    cpaCents: t.spendCents == null ? null : safeDiv(num(t.spendCents), contacts),
  };
}

// Variazione rispetto al periodo precedente. null se prima non c'era nulla.
export function delta(current, previous) {
  if (!Number.isFinite(current) || !Number.isFinite(previous) || previous === 0) return null;
  return (current - previous) / previous;
}

export function formatDelta(d) {
  if (d == null) return '—';
  const pct = new Intl.NumberFormat('it-IT', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(Math.abs(d) * 100);
  if (pct === '0,0') return '0,0%';
  return `${d > 0 ? '+' : '−'}${pct}%`;
}

// Per i costi medi una diminuzione è positiva.
const LOWER_IS_BETTER = new Set(['cpcCents', 'cpaCents']);
export function deltaTone(key, d) {
  if (d == null || Math.abs(d) < 0.0005) return 'neutral';
  const good = LOWER_IS_BETTER.has(key) ? d < 0 : d > 0;
  return good ? 'success' : 'alert';
}

// Valori con trattino quando non calcolabili.
export const fmt = {
  euro: (c) => (c == null ? '—' : formatEuro(Math.round(c))),
  count: (n) => (n == null ? '—' : formatCount(n)),
  ctr: (v) => formatCtr(v),
};

// Definizioni delle card: l'ordine è quello mostrato.
export const KPI_DEFS = [
  { key: 'spendCents', label: 'Investimento', hint: 'Valore dei giorni di sponsorizzazione nel periodo', format: 'euro' },
  { key: 'activeCampaigns', label: 'Campagne attive', hint: 'In corso oggi', format: 'count', noDelta: true },
  { key: 'impressions', label: 'Visualizzazioni', hint: 'Volte in cui un tuo annuncio è apparso', format: 'count' },
  { key: 'clicks', label: 'Clic sugli annunci', hint: 'Aperture dell’annuncio', format: 'count' },
  { key: 'storeVisits', label: 'Visite alla vetrina', hint: 'Arrivate da un annuncio', format: 'count' },
  { key: 'whatsapp', label: 'Clic WhatsApp', hint: 'Pulsante WhatsApp premuto', format: 'count' },
  { key: 'phone', label: 'Clic sul telefono', hint: 'Pulsante Chiama premuto', format: 'count' },
  { key: 'contacts', label: 'Azioni di contatto', hint: 'WhatsApp più telefono. Non sono prenotazioni', format: 'count' },
  { key: 'ctr', label: 'CTR', hint: 'Clic su visualizzazioni', format: 'ctr' },
  { key: 'cpcCents', label: 'Costo medio per clic', hint: 'Investimento diviso per i clic', format: 'euro' },
  { key: 'cpaCents', label: 'Costo medio per contatto', hint: 'Investimento diviso per le azioni di contatto', format: 'euro' },
];

// Valori delle card con variazione. activeCampaigns non ha confronto.
export function kpiValues(report) {
  const cur = { ...report.totals, ...metrics(report.totals), activeCampaigns: report.activeCampaigns };
  const prev = report.previousTotals ? { ...report.previousTotals, ...metrics(report.previousTotals) } : null;
  return KPI_DEFS.map(def => {
    const value = cur[def.key] ?? null;
    const d = def.noDelta || !prev ? null : delta(value, prev[def.key] ?? null);
    return { ...def, value, delta: d, tone: deltaTone(def.key, d), text: fmt[def.format](value) };
  });
}

// ─── Serie e distribuzioni ───────────────────────────────────────────────

export const CHART_METRICS = [
  { key: 'impressions', label: 'Visualizzazioni', format: 'count' },
  { key: 'clicks', label: 'Clic', format: 'count' },
  { key: 'contacts', label: 'Contatti', format: 'count' },
  { key: 'spendCents', label: 'Investimento giornaliero', format: 'euro' },
];

// Una riga per ogni giorno del periodo, anche senza dati (zero).
export function fillSeries(series = [], period) {
  const byDay = new Map(series.map(r => [r.day, r]));
  const out = [];
  if (!period || period.error) return out;
  for (let d = period.from; d <= period.to; d = addDays(d, 1)) {
    const r = byDay.get(d) || {};
    const counts = addCounts(emptyCounts(), r);
    out.push({ day: d, ...counts, contacts: counts.whatsapp + counts.phone });
  }
  return out;
}

export const WEEKDAYS = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'];
export const HOUR_BANDS = [
  { id: 'night', label: '0–6', from: 0, to: 6 },
  { id: 'early', label: '6–9', from: 6, to: 9 },
  { id: 'morning', label: '9–12', from: 9, to: 12 },
  { id: 'lunch', label: '12–15', from: 12, to: 15 },
  { id: 'afternoon', label: '15–18', from: 15, to: 18 },
  { id: 'evening', label: '18–21', from: 18, to: 21 },
  { id: 'late', label: '21–24', from: 21, to: 24 },
];

export const DEVICES = { mobile: 'Smartphone', desktop: 'Computer', tablet: 'Tablet' };

// Percentuali su un totale: null se il totale è zero.
export function shares(rows, key = 'impressions') {
  const total = rows.reduce((s, r) => s + num(r[key]), 0);
  return rows.map(r => ({ ...r, share: safeDiv(num(r[key]), total) }));
}

export function hourBands(hours = []) {
  return HOUR_BANDS.map(b => {
    let impressions = 0, clicks = 0;
    for (let h = b.from; h < b.to; h++) { impressions += num(hours[h]?.impressions); clicks += num(hours[h]?.clicks); }
    return { key: b.id, label: b.label, impressions, clicks };
  });
}

// Primi N luoghi più "Altre località".
export function topPlaces(places = [], n = 6) {
  const sorted = [...places].sort((a, b) => num(b.impressions) - num(a.impressions));
  const top = sorted.slice(0, n);
  const rest = sorted.slice(n);
  if (rest.length) top.push({ key: 'other', label: 'Altre località', impressions: rest.reduce((s, r) => s + num(r.impressions), 0), clicks: rest.reduce((s, r) => s + num(r.clicks), 0) });
  return top;
}

export function funnel(t = {}) {
  const contacts = num(t.whatsapp) + num(t.phone);
  const steps = [
    { key: 'impressions', label: 'Visualizzazioni', value: num(t.impressions) },
    { key: 'clicks', label: 'Clic sugli annunci', value: num(t.clicks) },
    { key: 'contacts', label: 'Azioni di contatto', value: contacts },
  ];
  return steps.map((s, i) => ({ ...s, rate: i === 0 ? null : safeDiv(s.value, steps[i - 1].value) }));
}

// ─── Tabelle ─────────────────────────────────────────────────────────────

// Righe del rendimento campagne: dati del periodo uniti all'anagrafica.
export function campaignRows(report, campaigns = [], today = romeToday()) {
  const stats = new Map((report?.campaigns || []).map(r => [r.campaignId, r]));
  return campaigns
    .filter(c => c.status !== 'draft')
    .map(c => {
      const s = addCounts(emptyCounts(), stats.get(c.id));
      const m = metrics(s);
      const p = campaignPeriod(c);
      return {
        id: c.id, name: c.name || 'Campagna senza nome', format: c.format, status: c.status,
        start: p.start, days: p.days, end: p.start && p.days ? addDays(p.start, p.days - 1) : null,
        area: c.area?.label || null, carIds: c.carIds,
        totalCents: c.payment?.status === 'paid' ? c.totalCents : null,
        ...s, contacts: m.contacts, ctr: m.ctr, cpaCents: m.cpaCents, cpcCents: m.cpcCents,
        daysLeft: daysLeft(c, today),
      };
    });
}

export function vehicleRows(report, cars = []) {
  const byId = new Map(cars.map(c => [c.id, c]));
  return (report?.vehicles || [])
    .filter(v => byId.has(v.carId))
    .map(v => {
      const s = addCounts(emptyCounts(), v);
      return { ...s, carId: v.carId, car: byId.get(v.carId), ctr: safeDiv(s.clicks, s.impressions), contacts: s.whatsapp + s.phone };
    })
    .sort((a, b) => b.clicks - a.clicks || b.impressions - a.impressions);
}

export function sortRows(rows, key, dir = 'desc') {
  const k = dir === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    const x = a[key], y = b[key];
    if (x == null && y == null) return 0;
    if (x == null) return 1; // i valori mancanti vanno sempre in fondo
    if (y == null) return -1;
    if (typeof x === 'string' || typeof y === 'string') return String(x).localeCompare(String(y), 'it') * k;
    return (x - y) * k;
  });
}

const fold = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export function searchRows(rows, text, keys) {
  const q = fold(text).trim();
  if (!q) return rows;
  return rows.filter(r => keys.some(k => fold(r[k]).includes(q)));
}

export function paginate(rows, page, size) {
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const p = Math.min(Math.max(1, page), pages);
  return { page: p, pages, total: rows.length, rows: rows.slice((p - 1) * size, p * size) };
}

// ─── Filtri ──────────────────────────────────────────────────────────────

export const EMPTY_FILTERS = { campaignId: '', carId: '', format: '', areaId: '', status: '' };

export function filterOptions(campaigns = [], cars = []) {
  const live = campaigns.filter(c => c.status !== 'draft');
  const areas = new Map();
  for (const c of live) if (c.area?.placeId) areas.set(c.area.placeId, c.area.label);
  const carIds = new Set(live.flatMap(c => c.carIds || []));
  return {
    campaigns: live.map(c => ({ id: c.id, label: c.name || 'Campagna senza nome' })),
    cars: cars.filter(c => carIds.has(c.id)).map(c => ({ id: c.id, label: [c.brand, c.model].filter(Boolean).join(' ') || c.id })),
    areas: [...areas].map(([id, label]) => ({ id, label })).sort((a, b) => a.label.localeCompare(b.label, 'it')),
    formats: [...new Set(live.map(c => c.format))],
    statuses: [...new Set(live.map(c => c.status))],
  };
}

// Campagne che rispettano i filtri anagrafici (il veicolo si filtra sui dati).
export function matchCampaign(c, f = EMPTY_FILTERS) {
  if (f.campaignId && c.id !== f.campaignId) return false;
  if (f.format && c.format !== f.format) return false;
  if (f.areaId && c.area?.placeId !== f.areaId) return false;
  if (f.status && c.status !== f.status) return false;
  if (f.carId && !(c.carIds || []).includes(f.carId) && c.creative?.destination?.carId !== f.carId) return false;
  return true;
}

// ─── Suggerimenti ────────────────────────────────────────────────────────
// Solo fatti osservati nei dati del titolare, mai previsioni. Soglie minime
// per evitare conclusioni su numeri troppo piccoli.

export const SUGGESTION_RULES = {
  endingWithinDays: 3,
  topVehicleMinClicks: 10,
  topVehicleRatio: 1.5,
  ctrMinImpressions: 300,
  ctrMinCampaigns: 2,
  ctrRatio: 1.25,
};

export function buildSuggestions({ report, campaigns = [], cars = [], brand = null, today = romeToday(), rules = SUGGESTION_RULES } = {}) {
  const out = [];
  for (const c of campaigns) {
    if (c.status !== 'active') continue;
    const left = daysLeft(c, today);
    if (left != null && left <= rules.endingWithinDays) {
      out.push({
        id: `ending-${c.id}`, kind: 'ending', tone: 'accent', campaignId: c.id,
        title: left === 0 ? `«${c.name}» termina oggi` : `«${c.name}» termina tra ${left === 1 ? '1 giorno' : `${left} giorni`}`,
        body: 'Se vuoi restare visibile, prepara una nuova sponsorizzazione con gli stessi contenuti.',
        action: { id: 'duplicate', label: 'Crea una nuova da questa' },
      });
    }
  }
  const vehicles = vehicleRows(report, cars);
  if (vehicles.length >= 2) {
    const [top, second] = vehicles;
    if (top.clicks >= rules.topVehicleMinClicks && top.clicks >= second.clicks * rules.topVehicleRatio) {
      const name = [top.car.brand, top.car.model].filter(Boolean).join(' ');
      out.push({
        id: `top-${top.carId}`, kind: 'topVehicle', tone: 'success', carId: top.carId,
        title: `${name} ha ricevuto più clic delle altre auto`,
        body: `${formatCount(top.clicks)} clic contro ${formatCount(second.clicks)} della seconda, nel periodo selezionato.`,
        action: { id: 'sponsor', label: 'Sponsorizza di nuovo' },
      });
    }
  }
  const rows = campaignRows(report, campaigns, today).filter(r => r.impressions >= rules.ctrMinImpressions);
  if (rows.length >= rules.ctrMinCampaigns) {
    const avg = safeDiv(rows.reduce((s, r) => s + r.clicks, 0), rows.reduce((s, r) => s + r.impressions, 0));
    const best = [...rows].sort((a, b) => b.ctr - a.ctr)[0];
    if (avg && best.ctr >= avg * rules.ctrRatio) {
      out.push({
        id: `ctr-${best.id}`, kind: 'ctr', tone: 'success', campaignId: best.id,
        title: `«${best.name}» ha un CTR superiore alla media`,
        body: `${formatCtr(best.ctr)} contro una media delle tue campagne del ${formatCtr(avg)}.`,
        action: { id: 'stats', label: 'Vedi le statistiche' },
      });
    }
  }
  if (brand && !brand.coverUrl) {
    out.push({ id: 'cover', kind: 'cover', tone: 'info', title: 'La tua vetrina non ha ancora una copertina', body: 'Chi apre la vetrina da un annuncio vede per prima l’immagine di copertina.', action: { id: 'storefront', label: 'Aggiungi la copertina' } });
  }
  if (brand && !brand.logoUrl) {
    out.push({ id: 'logo', kind: 'logo', tone: 'info', title: 'La tua vetrina non ha ancora un logo', body: 'Il logo compare negli annunci dell’autonoleggio e nella vetrina.', action: { id: 'storefront', label: 'Aggiungi il logo' } });
  }
  return out.slice(0, 4);
}

// ─── Whitelist della risposta ────────────────────────────────────────────
// Dal backend arrivano solo questi campi: qualsiasi altro (quote Google,
// margini, rotazione, dati di altri inserzionisti) viene scartato.

const countsOf = (r = {}) => {
  const out = {};
  for (const k of COUNT_KEYS) out[k] = num(r[k]);
  out.spendCents = r.spendCents == null ? null : num(r.spendCents);
  return out;
};
const rangeOf = (r) => (r && isIsoDate(r.from) && isIsoDate(r.to) ? { from: r.from, to: r.to, days: diffDays(r.from, r.to) + 1 } : null);
const pair = (r = {}) => ({ impressions: num(r.impressions), clicks: num(r.clicks) });

export function normalizeHostReport(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const b = raw.breakdowns || {};
  return {
    range: rangeOf(raw.range),
    previous: rangeOf(raw.previous),
    simulated: !!raw.simulated,
    activeCampaigns: Number.isInteger(raw.activeCampaigns) ? raw.activeCampaigns : null,
    totals: countsOf(raw.totals),
    previousTotals: raw.previousTotals ? countsOf(raw.previousTotals) : null,
    series: (raw.series || []).filter(r => isIsoDate(r.day)).map(r => ({ day: r.day, ...countsOf(r) })),
    breakdowns: {
      device: (b.device || []).filter(r => DEVICES[r.key]).map(r => ({ key: r.key, label: DEVICES[r.key], ...pair(r) })),
      places: (b.places || []).map(r => ({ key: String(r.key), label: String(r.label || r.key).slice(0, 80), ...pair(r) })),
      weekday: Array.from({ length: 7 }, (_, i) => ({ key: String(i), label: WEEKDAYS[i], ...pair(b.weekday?.[i]) })),
      hour: Array.from({ length: 24 }, (_, i) => pair(b.hour?.[i])),
    },
    campaigns: (raw.campaigns || []).map(r => ({ campaignId: String(r.campaignId), ...countsOf(r) })),
    vehicles: (raw.vehicles || []).map(r => ({ carId: String(r.carId), ...countsOf(r) })),
  };
}

// Storico stati visibile al titolare: niente identità degli operatori.
export function normalizeHistory(rows = []) {
  return rows
    .filter(r => r && r.status && r.at)
    .map(r => ({ status: String(r.status), at: String(r.at), note: r.note ? String(r.note).slice(0, 300) : null }))
    .sort((a, b) => a.at.localeCompare(b.at));
}

export const PAYMENT_STATUS = {
  pending: { label: 'In attesa', tone: 'accent' },
  paid: { label: 'Pagato', tone: 'success' },
  failed: { label: 'Non riuscito', tone: 'alert' },
  refunded: { label: 'Rimborsato', tone: 'neutral' },
  partially_refunded: { label: 'Rimborsato in parte', tone: 'neutral' },
};

export function normalizePayment(r) {
  if (!r || !r.id) return null;
  return {
    id: String(r.id),
    campaignId: r.campaignId ? String(r.campaignId) : null,
    campaignName: String(r.campaignName || ''),
    paidAt: r.paidAt || null,
    amountCents: num(r.amountCents),
    status: PAYMENT_STATUS[r.status] ? r.status : 'pending',
    reference: r.reference ? String(r.reference) : null,
    invoiceUrl: typeof r.invoiceUrl === 'string' && /^https:\/\//.test(r.invoiceUrl) ? r.invoiceUrl : null,
    refunds: (r.refunds || []).map(x => ({ at: x.at || null, amountCents: num(x.amountCents), status: x.status === 'done' ? 'done' : 'pending' })),
    simulated: !!r.simulated,
  };
}

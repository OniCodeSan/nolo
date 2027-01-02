// SOLO ANTEPRIMA ADV-07. Implementazione simulata del contratto api di
// analytics/analyticsService.js. Genera eventi giornalieri deterministici a
// partire dalle campagne del mock ADV-04 (periodo, stato, budget, auto) e li
// aggrega come dovrà fare il server (STEP 06 di Codex).
// Non contiene né restituisce quote Google, margini, rotazione o dati di
// altri inserzionisti. Ogni risposta ha simulated: true.
// Non è importato da index.js: resta fuori dalla build di produzione.

import { addDays, romeToday } from '../../services/campaignModel.js';
import { matchCampaign } from '../../analytics/analyticsModel.js';
import { PLACE_DATA } from '../mockPlaces.js';
import { distanceKm } from '../../../../utils/geo.js';
import { rng, around } from './rng.js';

const FAIL_KEY = 'moviq.adv.preview.fail';
class MockError extends Error { constructor(code) { super(code); this.code = code; } }

// Profilo orario delle ricerche (peso relativo per ora, Europe/Rome).
const HOURS = [1, 0.6, 0.4, 0.3, 0.3, 0.5, 1.2, 2.4, 3.6, 4.6, 5, 5.2, 4.8, 4.2, 3.9, 4.1, 4.5, 5.1, 5.6, 5.4, 4.6, 3.6, 2.6, 1.6];
const HOURS_SUM = HOURS.reduce((a, b) => a + b, 0);
const WEEKDAY = [0.92, 0.9, 0.95, 1, 1.18, 1.32, 1.12]; // lun → dom

const weekdayIdx = (iso) => (new Date(`${iso}T12:00:00Z`).getUTCDay() + 6) % 7;
const dayOf = (ts) => (ts ? String(ts).slice(0, 10) : null);

function romeHour(now = new Date()) {
  return Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', hour: '2-digit', hourCycle: 'h23' }).format(now));
}

// Ultimo giorno in cui la campagna è stata visibile.
function lastServedDay(c, today) {
  if (!c.period?.start) return null;
  const end = addDays(c.period.endExclusive, -1);
  let stop = end < today ? end : today;
  if (c.status === 'paused') stop = min(stop, addDays(dayOf(c.updatedAt) || today, -1));
  if (c.status === 'suspended') stop = min(stop, addDays(dayOf(c.suspension?.at) || today, -1));
  return stop;
}
const min = (a, b) => (a < b ? a : b);

function nearbyPlaces(area) {
  if (!area?.center) return [];
  return PLACE_DATA.places
    .map(p => ({ p, d: distanceKm(area.center, p.center) }))
    .filter(x => x.d <= Math.max(area.radiusKm || 10, 8) * 1.6)
    .sort((a, b) => a.d - b.d)
    .slice(0, 7)
    .map((x, i) => ({ key: x.p.id, label: `${x.p.name} (${x.p.province})`, weight: i === 0 ? 5 : Math.max(0.4, 2.4 - i * 0.3) }));
}

// Righe giornaliere per campagna e auto. La somma di spendCents di un giorno
// è il budget giornaliero della campagna (valore del giorno erogato).
export function campaignFacts(c, { today = romeToday(), hour = romeHour() } = {}) {
  const paid = c.payment?.status === 'paid' && ['active', 'paused', 'suspended', 'ended', 'scheduled'].includes(c.status);
  if (!paid || !c.period?.start || c.period.start > today) return [];
  const stop = lastServedDay(c, today);
  if (!stop || stop < c.period.start) return [];
  const base = rng(`ctr:${c.id}`);
  const ctrBase = 0.018 + base() * 0.022;
  const places = nearbyPlaces(c.area);
  const placeSum = places.reduce((s, p) => s + p.weight, 0);
  const cars = c.format === 'vehicle' || c.format === 'fleet' ? c.carIds : [null];
  const carWeights = cars.map((_, i) => (cars.length === 1 ? 1 : i === 0 ? 0.58 : 0.42 / (cars.length - 1)));
  const out = [];
  for (let day = c.period.start; day <= stop; day = addDays(day, 1)) {
    const r = rng(`${c.id}:${day}`);
    const partial = day === today ? Math.max(0.05, hour / 24) : 1;
    const impressionsDay = around(r, (c.dailyCents / 100) * 46 * WEEKDAY[weekdayIdx(day)] * partial, 0.3);
    let spendLeft = c.dailyCents;
    cars.forEach((carId, ci) => {
      const impressions = Math.round(impressionsDay * carWeights[ci]);
      const clicks = around(r, impressions * ctrBase * (ci === 0 ? 1.15 : 0.8), 0.35);
      const spend = ci === cars.length - 1 ? spendLeft : Math.round(c.dailyCents * carWeights[ci]);
      spendLeft -= spend;
      const hourRows = HOURS.map(w => ({ impressions: Math.round((impressions * w) / HOURS_SUM), clicks: Math.round((clicks * w) / HOURS_SUM) }));
      const mobile = 0.66 + r() * 0.08, tablet = 0.04 + r() * 0.03;
      out.push({
        campaignId: c.id, carId, day,
        impressions, clicks,
        storeVisits: around(r, clicks * (c.format === 'brand' || c.format === 'display' ? 0.7 : 0.28), 0.4),
        vehicleViews: carId ? around(r, clicks * 0.72, 0.3) : 0,
        whatsapp: around(r, clicks * 0.13, 0.6),
        phone: around(r, clicks * 0.06, 0.7),
        spendCents: spend,
        device: { mobile: Math.round(impressions * mobile), tablet: Math.round(impressions * tablet), desktop: impressions - Math.round(impressions * mobile) - Math.round(impressions * tablet) },
        deviceClicks: { mobile: Math.round(clicks * (mobile + 0.04)), tablet: Math.round(clicks * tablet), desktop: Math.max(0, clicks - Math.round(clicks * (mobile + 0.04)) - Math.round(clicks * tablet)) },
        hours: hourRows,
        places: places.map(p => ({ key: p.key, label: p.label, impressions: Math.round((impressions * p.weight) / placeSum), clicks: Math.round((clicks * p.weight) / placeSum) })),
      });
    });
  }
  return out;
}

const COUNT = ['impressions', 'clicks', 'storeVisits', 'vehicleViews', 'whatsapp', 'phone', 'spendCents'];
const zero = () => Object.fromEntries(COUNT.map(k => [k, 0]));
const add = (acc, f) => { for (const k of COUNT) acc[k] += f[k] || 0; return acc; };

export function aggregate(facts, from, to) {
  const rows = facts.filter(f => f.day >= from && f.day <= to);
  const totals = rows.reduce(add, zero());
  const byDay = new Map(), byCampaign = new Map(), byCar = new Map(), places = new Map();
  const device = { mobile: [0, 0], desktop: [0, 0], tablet: [0, 0] };
  const weekday = Array.from({ length: 7 }, () => ({ impressions: 0, clicks: 0 }));
  const hour = Array.from({ length: 24 }, () => ({ impressions: 0, clicks: 0 }));
  for (const f of rows) {
    add(byDay.get(f.day) || byDay.set(f.day, zero()).get(f.day), f);
    add(byCampaign.get(f.campaignId) || byCampaign.set(f.campaignId, zero()).get(f.campaignId), f);
    if (f.carId) add(byCar.get(f.carId) || byCar.set(f.carId, zero()).get(f.carId), f);
    for (const k of Object.keys(device)) { device[k][0] += f.device[k]; device[k][1] += f.deviceClicks[k]; }
    const w = weekday[weekdayIdx(f.day)]; w.impressions += f.impressions; w.clicks += f.clicks;
    f.hours.forEach((h, i) => { hour[i].impressions += h.impressions; hour[i].clicks += h.clicks; });
    for (const p of f.places) {
      const cur = places.get(p.key) || places.set(p.key, { key: p.key, label: p.label, impressions: 0, clicks: 0 }).get(p.key);
      cur.impressions += p.impressions; cur.clicks += p.clicks;
    }
  }
  return {
    totals,
    series: [...byDay].map(([day, v]) => ({ day, ...v })).sort((a, b) => a.day.localeCompare(b.day)),
    campaigns: [...byCampaign].map(([campaignId, v]) => ({ campaignId, ...v })),
    vehicles: [...byCar].map(([carId, v]) => ({ carId, ...v })),
    breakdowns: {
      device: Object.entries(device).map(([key, [impressions, clicks]]) => ({ key, impressions, clicks })),
      places: [...places.values()],
      weekday, hour,
    },
  };
}

export function createMockAnalyticsApi({ getCampaigns, session = window.sessionStorage, today = () => romeToday() } = {}) {
  const calls = [];
  const guard = async (op) => {
    calls.push(op);
    await new Promise(r => setTimeout(r, 90));
    const fail = session.getItem(FAIL_KEY);
    if (fail === '*' || fail === op) throw new MockError('NETWORK');
  };
  const factsFor = (campaigns, filters = {}) => {
    const d = today();
    return campaigns
      .filter(c => matchCampaign(c, filters))
      .flatMap(c => campaignFacts(c, { today: d }))
      .filter(f => !filters.carId || f.carId === filters.carId);
  };
  const mine = async (hostId, id) => {
    const c = (await getCampaigns(hostId)).find(x => x.id === id);
    if (!c) throw new MockError('NOT_FOUND');
    return c;
  };

  const api = {
    calls,
    async hostReport(hostId, { from, to, previousFrom, previousTo, filters = {} }) {
      await guard('hostReport');
      const campaigns = await getCampaigns(hostId);
      const facts = factsFor(campaigns, filters);
      const cur = aggregate(facts, from, to);
      const prev = previousFrom ? aggregate(facts, previousFrom, previousTo) : null;
      return {
        simulated: true,
        range: { from, to },
        previous: previousFrom ? { from: previousFrom, to: previousTo } : null,
        activeCampaigns: campaigns.filter(c => c.status === 'active' && matchCampaign(c, filters)).length,
        totals: cur.totals,
        previousTotals: prev ? prev.totals : null,
        series: cur.series, breakdowns: cur.breakdowns, campaigns: cur.campaigns, vehicles: cur.vehicles,
      };
    },
    async campaignReport(hostId, id) {
      await guard('campaignReport');
      const c = await mine(hostId, id);
      const facts = campaignFacts(c, { today: today() });
      if (!c.period?.start) return { simulated: true, range: null, totals: zero(), series: [], breakdowns: {}, campaigns: [], vehicles: [] };
      const to = min(addDays(c.period.endExclusive, -1), today());
      const from = c.period.start;
      const agg = aggregate(facts, from, to < from ? from : to);
      return { simulated: true, range: { from, to: to < from ? from : to }, activeCampaigns: c.status === 'active' ? 1 : 0, totals: agg.totals, series: agg.series, breakdowns: agg.breakdowns, campaigns: agg.campaigns, vehicles: agg.vehicles };
    },
    async campaignHistory(hostId, id) {
      await guard('campaignHistory');
      return historyOf(await mine(hostId, id));
    },
    async payments(hostId) {
      await guard('payments');
      return (await getCampaigns(hostId))
        .filter(c => c.payment?.status === 'paid' && c.period?.start)
        .map(c => ({
          id: `pay-${c.id}`, campaignId: c.id, campaignName: c.name,
          paidAt: `${addDays(c.period.start, -1)}T10:14:00.000Z`, amountCents: c.totalCents,
          status: 'paid', reference: `SIM-${c.id.toUpperCase()}`, invoiceUrl: null, refunds: [], simulated: true,
        }));
    },
  };
  return api;
}

// Storico degli stati ricostruito dai campi della campagna (solo anteprima).
export function historyOf(c) {
  const h = [];
  const push = (status, at, note) => { if (at) h.push({ status, at, note: note || null }); };
  push('draft', c.createdAt);
  if (c.review?.reason) { push('review', addTs(c.review.at, -1)); push('draft', c.review.at, c.review.reason); }
  if (c.submittedAt) push('review', c.submittedAt);
  if (['approved', 'scheduled', 'active', 'paused', 'suspended', 'ended'].includes(c.status)) {
    const approvedAt = c.period?.start ? `${addDays(c.period.start, -2)}T15:00:00.000Z` : addTs(c.submittedAt, 1);
    if (!c.submittedAt) push('review', c.period?.start ? `${addDays(c.period.start, -3)}T09:00:00.000Z` : c.createdAt);
    push('approved', approvedAt);
  }
  if (c.period?.start && c.payment?.status === 'paid') {
    push('scheduled', `${addDays(c.period.start, -1)}T10:14:00.000Z`, 'Pagamento ricevuto');
    if (c.period.start <= romeToday()) push('active', `${c.period.start}T00:00:00.000Z`);
  }
  if (c.status === 'paused') push('paused', c.updatedAt);
  if (c.status === 'suspended') push('suspended', c.suspension?.at, c.suspension?.reason);
  if (c.status === 'ended' && c.period) push('ended', `${c.period.endExclusive}T00:00:00.000Z`);
  return h;
}

function addTs(ts, days) {
  if (!ts) return null;
  const d = new Date(ts);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString();
}

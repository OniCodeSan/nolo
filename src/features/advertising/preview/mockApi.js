// SOLO ANTEPRIMA. Implementazione in localStorage del contratto api di
// services/campaignService.js. Replica i vincoli che il server dovrà applicare
// (supabase/adv/001_core.sql e docs/adv/campaign-data-contract.md): proprietà e
// pubblicazione delle auto, stati, revisioni, destinazioni solo interne.
// Non contiene né restituisce quote Google, margini o dati di altri inserzionisti.
// Non è importato da index.js: resta fuori dalla build di produzione.

import {
  FORMATS, DESTINATIONS, CTAS, TEXT_LIMITS, containsLink, validateAll, duplicateDraft, normalizeCampaign, draftPayload,
  romeToday, addDays, diffDays,
} from '../services/campaignModel.js';

export const MOCK_KEY = 'moviq.adv.preview.v1';
const FAIL_KEY = 'moviq.adv.preview.fail';

// Valori di prova, NON commerciali: servono solo a provare l'interfaccia.
export const MOCK_CONFIG = {
  minDailyCents: 300,
  maxDailyCents: 50000,
  dailyOptionsCents: [300, 500, 1000, 2000],
  minDays: 7,
  maxDays: 90,
  durationOptions: [7, 15, 30],
  leadDays: 1,
  radiusOptionsKm: [5, 10, 20, 30, 50],
  defaultRadiusKm: 20,
  maxRadiusKm: 50,
  maxFleetCars: 6,
  paymentsEnabled: false,
  mapTiles: null,
};

class MockError extends Error { constructor(code) { super(code); this.code = code; } }
const fail = (code) => { throw new MockError(code); };

const CREATIVE_KEYS = ['title', 'description', 'cta', 'imageUrl', 'destination'];
const DRAFT_KEYS = ['name', 'format', 'carIds', 'creative', 'area', 'schedule', 'dailyCents'];

export function createMockAdvApi({ storage = window.localStorage, session = window.sessionStorage, ownCars, seed = () => [] } = {}) {
  const calls = [];
  const read = () => {
    try { const s = JSON.parse(storage.getItem(MOCK_KEY)); if (s && Array.isArray(s.campaigns)) return s; } catch {}
    const fresh = { campaigns: seed(), seq: 100 };
    storage.setItem(MOCK_KEY, JSON.stringify(fresh));
    return fresh;
  };
  const write = (s) => storage.setItem(MOCK_KEY, JSON.stringify(s));
  const now = () => new Date().toISOString();
  const wait = (ms = 120) => new Promise(r => setTimeout(r, ms));

  async function guard(op) {
    calls.push(op);
    await wait();
    const failing = session.getItem(FAIL_KEY);
    // Resta attivo finché non si ripristina la rete: con StrictMode ogni caricamento parte due volte.
    if (failing && (failing === op || failing === '*')) fail('NETWORK');
  }
  const mine = (s, hostId, id) => {
    const c = s.campaigns.find(x => x.id === id);
    if (!c) fail('NOT_FOUND');
    if (c.hostId !== hostId) fail('NOT_FOUND');
    return c;
  };
  // Risposta verso il browser: solo i campi del contratto, mai hostId interni o altro.
  const out = (c) => {
    const { hostId, ...rest } = c;
    return JSON.parse(JSON.stringify(rest));
  };

  async function checkDraft(hostId, draft) {
    if (!draft || typeof draft !== 'object') fail('INVALID_INPUT');
    if (Object.keys(draft).some(k => !DRAFT_KEYS.includes(k))) fail('INVALID_INPUT');
    if (draft.format != null && !FORMATS.includes(draft.format)) fail('INVALID_INPUT');
    const cr = draft.creative || {};
    if (Object.keys(cr).some(k => !CREATIVE_KEYS.includes(k))) fail('INVALID_DESTINATION');
    const dest = cr.destination || {};
    if (Object.keys(dest).some(k => !['type', 'carId'].includes(k)) || (dest.type && !DESTINATIONS[dest.type])) fail('INVALID_DESTINATION');
    if (cr.cta && !CTAS[cr.cta]) fail('INVALID_INPUT');
    if (cr.imageUrl && !/^data:image\/(jpeg|png|webp);base64,/.test(cr.imageUrl) && !/^https:\/\/res\.cloudinary\.com\//.test(cr.imageUrl)) fail('INVALID_INPUT');
    for (const [v, max] of [[draft.name, TEXT_LIMITS.name], [cr.title, TEXT_LIMITS.title], [cr.description, TEXT_LIMITS.description]]) {
      if (v && (String(v).length > max || containsLink(v))) fail('INVALID_INPUT');
    }
    const own = new Set((await ownCars(hostId)).map(c => c.id));
    const ids = [...(draft.carIds || []), ...(dest.type === 'vehicle' && dest.carId ? [dest.carId] : [])];
    if (ids.some(id => !own.has(id))) fail('INVALID_CAR');
    if (draft.dailyCents != null && (!Number.isInteger(draft.dailyCents) || draft.dailyCents <= 0)) fail('INVALID_INPUT');
    if (draft.schedule?.days != null && (!Number.isInteger(draft.schedule.days) || draft.schedule.days <= 0 || draft.schedule.days > 366)) fail('INVALID_INPUT');
    return own;
  }

  const bump = (c, patch) => Object.assign(c, patch, { revision: c.revision + 1, updatedAt: now() });

  const api = {
    calls,
    async getConfig() { await guard('getConfig'); return { ...MOCK_CONFIG }; },
    async listMyCampaigns(hostId) {
      await guard('listMyCampaigns');
      return read().campaigns.filter(c => c.hostId === hostId).sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || '')).map(out);
    },
    async getCampaign(hostId, id) {
      await guard('getCampaign');
      return out(mine(read(), hostId, id));
    },
    async saveDraft(hostId, { id, expectedRevision, draft }) {
      await guard('saveDraft');
      await checkDraft(hostId, draft);
      const s = read();
      if (!id) {
        const c = { id: `cmp-${++s.seq}`, hostId, revision: 1, status: 'draft', ...draft, payment: { status: 'none' }, createdAt: now(), updatedAt: now() };
        s.campaigns.push(c); write(s); return out(c);
      }
      const c = mine(s, hostId, id);
      if (c.status !== 'draft') fail('NOT_EDITABLE');
      if (c.revision !== expectedRevision) fail('CONFLICT');
      bump(c, draft); write(s); return out(c);
    },
    async submitForReview(hostId, id, expectedRevision) {
      await guard('submitForReview');
      const s = read();
      const c = mine(s, hostId, id);
      if (c.status !== 'draft') fail('NOT_EDITABLE');
      if (c.revision !== expectedRevision) fail('CONFLICT');
      const cars = await ownCars(hostId);
      const errors = validateAll(normalizeCampaign(c), { config: MOCK_CONFIG, ownCarIds: cars.map(x => x.id), today: romeToday() });
      if (Object.keys(errors).length) fail('INVALID_INPUT');
      bump(c, { status: 'review', review: null, submittedAt: now() }); write(s); return out(c);
    },
    async changeStatus(hostId, id, expectedRevision, action) {
      await guard('changeStatus');
      const s = read();
      const c = mine(s, hostId, id);
      if (c.revision !== expectedRevision) fail('CONFLICT');
      const today = romeToday();
      if (action === 'pause' && c.status === 'active') bump(c, { status: 'paused' });
      else if (action === 'resume' && c.status === 'paused' && c.period && today < c.period.endExclusive) bump(c, { status: 'active' });
      else fail('INVALID_INPUT');
      write(s); return out(c);
    },
    async duplicate(hostId, id) {
      await guard('duplicate');
      const s = read();
      const src = mine(s, hostId, id);
      const own = new Set((await ownCars(hostId)).map(x => x.id));
      const copy = draftPayload(duplicateDraft(normalizeCampaign(src)));
      copy.carIds = copy.carIds.filter(x => own.has(x));
      if (copy.creative.destination.type === 'vehicle' && !own.has(copy.creative.destination.carId)) copy.creative.destination = { type: 'store', carId: null };
      const c = { id: `cmp-${++s.seq}`, hostId, revision: 1, status: 'draft', ...copy, payment: { status: 'none' }, createdAt: now(), updatedAt: now() };
      s.campaigns.push(c); write(s); return out(c);
    },
    async deleteDraft(hostId, id, expectedRevision) {
      await guard('deleteDraft');
      const s = read();
      const c = mine(s, hostId, id);
      if (c.status !== 'draft') fail('NOT_EDITABLE');
      if (c.revision !== expectedRevision) fail('CONFLICT');
      s.campaigns = s.campaigns.filter(x => x.id !== id); write(s);
    },
    async uploadCreative(hostId, file) {
      await guard('uploadCreative');
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 2_000_000) fail('INVALID_INPUT');
      const url = await new Promise((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(r.result); r.onerror = () => reject(r.error); r.readAsDataURL(file); });
      return { url };
    },
  };

  // Simulazione del lato MoviQ (moderazione, pagamento, calendario). Solo anteprima.
  const sim = {
    list: () => read().campaigns.map(c => ({ id: c.id, name: c.name, status: c.status })),
    reset(seedName) { storage.removeItem(MOCK_KEY); if (seedName === 'empty') write({ campaigns: [], seq: 100 }); else read(); },
    failNext(op = '*') { session.setItem(FAIL_KEY, op); },
    restoreNetwork() { session.removeItem(FAIL_KEY); },
    transition(id, action, reason) {
      const s = read();
      const c = s.campaigns.find(x => x.id === id);
      if (!c) return false;
      const today = romeToday();
      const start = c.schedule?.startMode === 'date' && c.schedule.startDate > today ? c.schedule.startDate : addDays(today, 1);
      const rules = {
        approve: () => c.status === 'review' && { status: 'approved' },
        reject: () => c.status === 'review' && { status: 'draft', review: { reason: reason || 'Annuncio non conforme alle linee guida.', at: now() } },
        pay: () => c.status === 'approved' && { status: 'scheduled', payment: { status: 'paid' }, period: { start, endExclusive: addDays(start, c.schedule.days) }, stats: { impressions: 0, clicks: 0, simulated: true } },
        activate: () => (c.status === 'scheduled') && { status: 'active', period: { start: today, endExclusive: addDays(today, c.schedule.days) } },
        suspend: () => ['active', 'paused', 'scheduled'].includes(c.status) && { status: 'suspended', suspension: { reason: reason || 'Segnalazione in verifica.', at: now() } },
        end: () => ['active', 'paused', 'suspended', 'scheduled'].includes(c.status) && { status: 'ended' },
      };
      const patch = rules[action]?.();
      if (!patch) return false;
      bump(c, patch); write(s); return true;
    },
  };

  return { api, sim };
}

// ─── Dati dimostrativi per AutoLuca (auto polo e c3 del Supabase locale) ──

const promoSvg = (bg, fg, text) => `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 800"><rect width="1200" height="800" fill="${bg}"/><circle cx="1020" cy="160" r="220" fill="${fg}" opacity=".35"/><text x="80" y="420" font-family="Arial" font-weight="700" font-size="120" fill="${fg}">${text}</text></svg>`)}`;

const area = (placeId, label, province, region, regionId, center, radiusKm) => ({ placeId, label, level: 'municipality', province, region, regionId, center, radiusKm });
const SESTO = area('it-sesto-san-giovanni', 'Sesto San Giovanni (MI)', 'MI', 'Lombardia', 'lom', [45.5350, 9.2370], 10);
const MILANO = area('it-milano', 'Milano (MI)', 'MI', 'Lombardia', 'lom', [45.4642, 9.1900], 20);
const MONZA = area('it-monza', 'Monza (MB)', 'MB', 'Lombardia', 'lom', [45.5845, 9.2744], 10);

export function demoCampaigns(hostId = 'autoluca') {
  const today = romeToday();
  const t = (d) => addDays(today, d);
  const stamp = (d) => `${t(d)}T09:00:00.000Z`;
  const period = (startOffset, days) => ({ start: t(startOffset), endExclusive: t(startOffset + days) });
  const base = (id, name, format, extra) => ({
    id, hostId, revision: 3, name, format, carIds: [],
    creative: { title: '', description: '', cta: null, imageUrl: null, destination: { type: 'store', carId: null } },
    area: MILANO, schedule: { startMode: 'asap', startDate: null, days: 15 }, dailyCents: 500,
    payment: { status: 'none' }, createdAt: stamp(-20), updatedAt: stamp(-1), ...extra,
  });
  return [
    base('cmp-1', 'Citroën C3 · Sesto', 'vehicle', { status: 'active', carIds: ['c3'], creative: { title: '', description: '', cta: 'check_availability', imageUrl: null, destination: { type: 'vehicle', carId: 'c3' } }, area: SESTO, period: period(-5, 15), payment: { status: 'paid' }, stats: { impressions: 1240, clicks: 37, simulated: true }, updatedAt: stamp(-5) }),
    base('cmp-2', 'Flotta weekend · Milano', 'fleet', { status: 'scheduled', carIds: ['polo', 'c3'], creative: { title: '', description: '', cta: 'see_cars', imageUrl: null, destination: { type: 'fleet', carId: null } }, schedule: { startMode: 'date', startDate: t(6), days: 7 }, dailyCents: 1000, period: period(6, 7), payment: { status: 'paid' }, stats: { impressions: 0, clicks: 0, simulated: true }, updatedAt: stamp(-2) }),
    base('cmp-3', 'AutoLuca · Sesto', 'brand', { status: 'review', creative: { title: '', description: 'Auto pulite e pronte a due passi dalla metro.', cta: 'visit_store', imageUrl: null, destination: { type: 'store', carId: null } }, area: { ...SESTO, radiusKm: 20 }, dailyCents: 300, submittedAt: stamp(-1) }),
    base('cmp-4', 'Promo inverno', 'display', { status: 'approved', creative: { title: 'Inverno in citycar da 25€ al giorno', description: 'Prenota entro fine mese: consegna gratuita in stazione.', cta: 'see_offer', imageUrl: promoSvg('#1F8F5F', '#F5C518', 'INVERNO'), destination: { type: 'fleet', carId: null } }, schedule: { startMode: 'asap', startDate: null, days: 30 }, submittedAt: stamp(-3) }),
    base('cmp-5', 'Polo · Monza', 'vehicle', { status: 'paused', carIds: ['polo'], creative: { title: '', description: '', cta: 'check_availability', imageUrl: null, destination: { type: 'vehicle', carId: 'polo' } }, area: MONZA, dailyCents: 300, period: period(-3, 15), payment: { status: 'paid' }, stats: { impressions: 410, clicks: 9, simulated: true } }),
    base('cmp-6', 'Vetrina · autunno', 'brand', { status: 'suspended', creative: { title: '', description: 'Noleggio a Sesto San Giovanni.', cta: 'visit_store', imageUrl: null, destination: { type: 'store', carId: null } }, dailyCents: 300, period: period(-8, 30), payment: { status: 'paid' }, suspension: { reason: 'Segnalazione di un utente in verifica.', at: stamp(-1) }, stats: { impressions: 620, clicks: 11, simulated: true } }),
    base('cmp-7', 'Flotta · ottobre', 'fleet', { status: 'ended', carIds: ['c3', 'polo'], creative: { title: '', description: '', cta: 'see_cars', imageUrl: null, destination: { type: 'fleet', carId: null } }, schedule: { startMode: 'asap', startDate: null, days: 7 }, period: period(-17, 7), payment: { status: 'paid' }, stats: { impressions: 980, clicks: 21, simulated: true }, updatedAt: stamp(-10) }),
    base('cmp-8', 'Promo stazione', 'display', { status: 'draft', creative: { title: 'Ritiro in stazione senza attese', description: 'Chiamaci al 333 000 0000 e prenota.', cta: 'learn_more', imageUrl: promoSvg('#15110A', '#F5C518', 'STAZIONE'), destination: { type: 'store', carId: null } }, review: { reason: 'Il testo contiene un numero di telefono: i contatti passano dai pulsanti di MoviQ.', at: stamp(-1) } }),
    base('cmp-9', 'Bozza C3', 'vehicle', { status: 'draft', revision: 1, carIds: ['c3'], area: null, creative: { title: '', description: '', cta: 'check_availability', imageUrl: null, destination: { type: 'vehicle', carId: 'c3' } }, updatedAt: stamp(0) }),
  ];
}

export { diffDays };

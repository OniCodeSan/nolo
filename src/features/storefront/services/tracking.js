// Punti di aggancio ADV della vetrina (ADV-02). Solo eventi statistici:
// nessun addebito, nessun movimento contabile (docs/adv/README.md, "track").
// Il collegamento al servizio ADV arriva con i contratti di Codex (ADV-03/06):
// basta registrare un sink con registerStorefrontSink.

export const STOREFRONT_EVENTS = ['storefront_view', 'vehicle_click', 'whatsapp_click', 'phone_click', 'share'];

// Parametri di campagna riconosciuti. cmp/dlv sono quelli interni di MoviQ ADV
// (campaignId e deliveryId del contratto), gli utm_* quelli standard.
const CAMPAIGN_PARAMS = {
  campaignId: ['cmp', 'adv_campaign'],
  deliveryId: ['dlv', 'adv_delivery'],
  utmSource: ['utm_source'],
  utmMedium: ['utm_medium'],
  utmCampaign: ['utm_campaign'],
  utmContent: ['utm_content'],
  utmTerm: ['utm_term'],
};
const ID_RE = /^[\w.:-]{1,80}$/;
const SESSION_KEY = 'moviq.storefront.campaign.v1';

const clean = (v) => (typeof v === 'string' && ID_RE.test(v.trim()) ? v.trim() : null);

// Provenienza del traffico: solo il dominio del referrer, mai il percorso
// (può contenere dati personali). gclid conta solo come presenza.
export function parseCampaignContext(search = '', referrer = '', ownHost = '') {
  const params = new URLSearchParams(search);
  const ctx = {};
  for (const [key, names] of Object.entries(CAMPAIGN_PARAMS)) {
    for (const n of names) {
      const v = clean(params.get(n));
      if (v) { ctx[key] = v; break; }
    }
  }
  if (params.has('gclid')) ctx.googleClick = true;
  let refHost = null;
  try { refHost = referrer ? new URL(referrer).hostname : null; } catch { refHost = null; }
  if (refHost && refHost !== ownHost) ctx.referrerHost = refHost;
  ctx.source = ctx.deliveryId || ctx.campaignId ? 'moviq_adv'
    : ctx.googleClick || ctx.utmSource ? 'campaign'
    : ctx.referrerHost ? 'referral'
    : 'direct';
  return ctx;
}

// La campagna vale per tutta la visita alla vetrina: se l'utente torna dalla
// scheda veicolo l'URL non ha più i parametri, la sessione sì.
export function campaignContext(hostId, loc = typeof window !== 'undefined' ? window.location : null) {
  if (!loc) return { source: 'direct' };
  const fresh = parseCampaignContext(loc.search, typeof document !== 'undefined' ? document.referrer : '', loc.hostname);
  let stored = {};
  try { stored = JSON.parse(sessionStorage.getItem(SESSION_KEY) || '{}'); } catch { stored = {}; }
  if (fresh.source !== 'direct' && fresh.source !== 'referral') {
    stored[hostId] = fresh;
    try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(stored)); } catch { /* storage non disponibile */ }
    return fresh;
  }
  return stored[hostId] || fresh;
}

const sinks = new Set();

// Un sink riceve ogni evento: (event) => void. Ritorna la funzione per rimuoverlo.
export function registerStorefrontSink(fn) {
  sinks.add(fn);
  return () => sinks.delete(fn);
}

const newId = () => (globalThis.crypto?.randomUUID ? globalThis.crypto.randomUUID() : `sf-${Date.now()}-${Math.random().toString(16).slice(2)}`);

// Evento nel formato del contratto "track" (eventId unico, deliveryId, kind) più
// il contesto della vetrina. Con enabled=false (anteprime del backoffice) non
// parte nulla: le anteprime non contano come visite.
export function trackStorefront(kind, { hostId, carId = null, campaign = {}, enabled = true } = {}) {
  if (!enabled || !STOREFRONT_EVENTS.includes(kind) || !hostId) return null;
  const event = {
    eventId: newId(),
    kind,
    hostId,
    carId,
    deliveryId: campaign.deliveryId || null,
    campaignId: campaign.campaignId || null,
    source: campaign.source || 'direct',
    utm: {
      source: campaign.utmSource || null, medium: campaign.utmMedium || null, campaign: campaign.utmCampaign || null,
      content: campaign.utmContent || null, term: campaign.utmTerm || null,
    },
    referrerHost: campaign.referrerHost || null,
    at: new Date().toISOString(),
  };
  for (const fn of sinks) {
    try { fn(event); } catch (err) { console.warn('[storefront] sink', err); }
  }
  return event;
}

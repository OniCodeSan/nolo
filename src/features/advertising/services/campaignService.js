// Adapter delle campagne (ADV-04). I componenti parlano solo con queste funzioni.
//
// Il backend (Codex, ADV-03/05) non espone ancora le API delle campagne: finché
// non arriva, configureAdvertising() riceve un'implementazione del contratto
// documentato in docs/adv/campaign-data-contract.md. L'anteprima locale passa
// un mock in localStorage (preview/mockApi.js), che NON è importato da qui e
// quindi non entra nella build di produzione. Senza adapter l'area mostra
// "Pubblicità non ancora disponibile".
//
// api:
//   getConfig() → { minDailyCents, maxDailyCents, minDays, maxDays, leadDays,
//                   dailyOptionsCents, durationOptions, radiusOptionsKm,
//                   defaultRadiusKm, maxRadiusKm, maxFleetCars, paymentsEnabled,
//                   mapTiles }
//   listMyCampaigns(hostId) → Campaign[]
//   getCampaign(hostId, id) → Campaign
//   saveDraft(hostId, { id, expectedRevision, requestId, draft }) → Campaign
//   submitForReview(hostId, id, expectedRevision) → Campaign
//   changeStatus(hostId, id, expectedRevision, action: 'pause'|'resume') → Campaign
//   duplicate(hostId, id) → Campaign
//   deleteDraft(hostId, id, expectedRevision) → void
//   uploadCreative(hostId, file) → { url }
// places:
//   regions() · provinces(regionId) · municipalities(provinceId)
//   search(text) · nearby(center, radiusKm, limit) · resolve(cityText)
//
// Brand e auto arrivano dalla vetrina (ADV-02): solo colonne pubbliche di
// hosts_public e cars_public, già filtrate su auto pubblicate del titolare.

import { getMyStorefront } from '../../storefront/services/storefrontService.js';
import { buildStorefront } from '../../storefront/services/storefrontModel.js';
import { normalizeCampaign, draftPayload, romeToday } from './campaignModel.js';

let adapter = { api: null, places: null };

export function configureAdvertising(next) {
  adapter = { ...adapter, ...next };
}

export const isAdvertisingAvailable = () => !!adapter.api;
export const hasPlaces = () => !!adapter.places;

export class AdvError extends Error {
  constructor(code, message) {
    super(message || MESSAGES[code] || MESSAGES.UNKNOWN);
    this.code = code;
  }
}

const MESSAGES = {
  UNAVAILABLE: 'La pubblicità non è ancora disponibile.',
  INVALID_INPUT: 'Controlla i dati inseriti.',
  INVALID_CAR: 'Puoi promuovere solo le tue auto pubblicate.',
  INVALID_DESTINATION: 'Scegli una destinazione su MoviQ.',
  FORBIDDEN: 'Non puoi modificare questa campagna.',
  NOT_FOUND: 'Campagna non trovata.',
  CONFLICT: 'La campagna è stata modificata in un’altra scheda. Ricarica la pagina.',
  NOT_EDITABLE: 'Questa campagna non si può più modificare. Puoi duplicarla.',
  NETWORK: 'Connessione non riuscita. Riprova.',
  UNKNOWN: 'Qualcosa non ha funzionato. Riprova.',
};

function api() {
  if (!adapter.api) throw new AdvError('UNAVAILABLE');
  return adapter.api;
}

async function call(fn) {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof AdvError) throw err;
    const code = err?.code || err?.message;
    throw new AdvError(MESSAGES[code] ? code : 'UNKNOWN');
  }
}

const requestId = () => (globalThis.crypto?.randomUUID ? crypto.randomUUID() : `r-${Date.now()}-${Math.random().toString(16).slice(2)}`);

export async function getAdConfig() {
  const c = await call(() => api().getConfig());
  return {
    currency: 'EUR',
    timezone: 'Europe/Rome',
    minDailyCents: c.minDailyCents,
    maxDailyCents: c.maxDailyCents ?? null,
    minDays: c.minDays,
    maxDays: c.maxDays ?? 366,
    leadDays: c.leadDays ?? 0,
    dailyOptionsCents: c.dailyOptionsCents || [],
    durationOptions: c.durationOptions || [],
    radiusOptionsKm: c.radiusOptionsKm || [],
    defaultRadiusKm: c.defaultRadiusKm ?? c.radiusOptionsKm?.[0] ?? null,
    maxRadiusKm: c.maxRadiusKm ?? null,
    maxFleetCars: c.maxFleetCars ?? 10,
    paymentsEnabled: !!c.paymentsEnabled,
    mapTiles: c.mapTiles === undefined ? 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png' : c.mapTiles,
  };
}

export async function listMyCampaigns(hostId) {
  const rows = await call(() => api().listMyCampaigns(hostId));
  return (rows || []).map(normalizeCampaign).filter(Boolean);
}

export async function getCampaign(hostId, id) {
  const row = await call(() => api().getCampaign(hostId, id));
  if (!row) throw new AdvError('NOT_FOUND');
  return normalizeCampaign(row);
}

export async function saveCampaignDraft(hostId, campaign) {
  const row = await call(() => api().saveDraft(hostId, {
    id: campaign.id, expectedRevision: campaign.revision, requestId: requestId(), draft: draftPayload(campaign),
  }));
  return normalizeCampaign(row);
}

export async function submitCampaign(hostId, campaign) {
  return normalizeCampaign(await call(() => api().submitForReview(hostId, campaign.id, campaign.revision)));
}

export async function pauseCampaign(hostId, campaign) {
  return normalizeCampaign(await call(() => api().changeStatus(hostId, campaign.id, campaign.revision, 'pause')));
}

export async function resumeCampaign(hostId, campaign) {
  return normalizeCampaign(await call(() => api().changeStatus(hostId, campaign.id, campaign.revision, 'resume')));
}

export async function duplicateCampaign(hostId, campaign) {
  return normalizeCampaign(await call(() => api().duplicate(hostId, campaign.id)));
}

export async function deleteCampaignDraft(hostId, campaign) {
  await call(() => api().deleteDraft(hostId, campaign.id, campaign.revision));
}

export async function uploadCreativeImage(hostId, file) {
  const res = await call(() => api().uploadCreative(hostId, file));
  if (!res?.url) throw new AdvError('UNKNOWN', 'Caricamento non riuscito.');
  return res.url;
}

// Dati pubblici del noleggiatore e sue auto pubblicate, dalla vetrina del
// titolare (versione pubblicata, non la bozza).
export async function getAdvertiserProfile(hostId) {
  const res = await call(() => getMyStorefront(hostId));
  const published = res.record?.published || null;
  const store = buildStorefront(res.host, published, res.cars);
  const { cars, featured, contacts, policies, vatNumber, hours, ...brand } = store;
  return { brand: { ...brand, slug: published?.slug || res.host.id, published: !!published }, cars };
}

// ─── Luoghi ──────────────────────────────────────────────────────────────

function places() {
  if (!adapter.places) throw new AdvError('UNAVAILABLE', 'Ricerca delle località non disponibile.');
  return adapter.places;
}

export const listRegions = () => call(() => places().regions());
export const listProvinces = (regionId) => call(() => places().provinces(regionId));
export const listMunicipalities = (provinceId) => call(() => places().municipalities(provinceId));
export const searchPlaces = (text) => call(() => places().search(String(text || '').trim()));
export const nearbyPlaces = (center, radiusKm, limit = 12) => call(() => places().nearby(center, radiusKm, limit));
export const resolvePlace = (text) => call(() => places().resolve(String(text || '').trim()));

export { romeToday };

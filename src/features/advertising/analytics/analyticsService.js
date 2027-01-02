// Adapter delle statistiche del noleggiatore (ADV-07A). I componenti parlano
// solo con queste funzioni. Codex (STEP 06) fornirà l'implementazione reale con
// configureAnalytics({ api }); contratto in docs/adv/dashboard-data-contract.md.
// L'anteprima passa un mock (preview/dashboard/mockAnalytics.js) che NON è
// importato da qui e quindi resta fuori dalla build di produzione.
//
// api:
//   hostReport(hostId, { from, to, previousFrom, previousTo, filters }) → HostReport
//   campaignReport(hostId, campaignId) → HostReport limitato alla campagna
//   campaignHistory(hostId, campaignId) → [{ status, at, note }]
//   payments(hostId) → Payment[]
//
// Identità e ruolo arrivano dalla sessione sul server: hostId serve solo a
// scegliere l'attività se l'utente ne gestisce più di una.

import { AdvError } from '../services/campaignService.js';
import { normalizeHostReport, normalizeHistory, normalizePayment, previousPeriod, EMPTY_FILTERS } from './analyticsModel.js';

let adapter = { api: null };

export function configureAnalytics(next) {
  adapter = { ...adapter, ...next };
}

export const isAnalyticsAvailable = () => !!adapter.api;

function api() {
  if (!adapter.api) throw new AdvError('UNAVAILABLE', 'Le statistiche non sono ancora disponibili.');
  return adapter.api;
}

async function call(fn) {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof AdvError) throw err;
    const code = err?.code || err?.message;
    throw new AdvError(['UNAVAILABLE', 'FORBIDDEN', 'NOT_FOUND', 'NETWORK', 'INVALID_INPUT'].includes(code) ? code : 'UNKNOWN');
  }
}

const cleanFilters = (f = {}) => {
  const out = {};
  for (const k of Object.keys(EMPTY_FILTERS)) if (f[k]) out[k] = String(f[k]);
  return out;
};

export async function getHostReport(hostId, { period, preset, filters } = {}) {
  const prev = previousPeriod(period, preset);
  const raw = await call(() => api().hostReport(hostId, {
    from: period.from, to: period.to,
    previousFrom: prev?.from || null, previousTo: prev?.to || null,
    filters: cleanFilters(filters),
  }));
  return normalizeHostReport(raw);
}

export async function getCampaignReport(hostId, campaignId) {
  return normalizeHostReport(await call(() => api().campaignReport(hostId, campaignId)));
}

export async function getCampaignHistory(hostId, campaignId) {
  return normalizeHistory(await call(() => api().campaignHistory(hostId, campaignId)));
}

export async function listPayments(hostId) {
  const rows = await call(() => api().payments(hostId));
  return (rows || []).map(normalizePayment).filter(Boolean).sort((a, b) => String(b.paidAt).localeCompare(String(a.paidAt)));
}

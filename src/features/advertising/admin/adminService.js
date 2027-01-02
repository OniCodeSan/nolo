// Adapter della sezione "MoviQ Advertising" (ADV-07B/C/D). Le pagine parlano
// solo con queste funzioni. Codex fornirà l'implementazione reale con
// configureAdvAdmin({ api }); contratto in docs/adv/dashboard-data-contract.md.
// L'anteprima passa un mock (preview/dashboard/mockAdmin.js), non importato da qui.
//
// Ruolo e operatore arrivano SEMPRE dalla sessione sul server: il client non
// li dichiara. Il server deve rifiutare (FORBIDDEN) ogni richiesta economica
// di chi non è Super Admin e non includere campi economici nelle risposte per
// l'amministratore normale. Qui si applica comunque un filtro di sicurezza.

import { AdvError } from '../services/campaignService.js';
import { stripEconomic } from './adminModel.js';

let adapter = { api: null };
let role = null;

export function configureAdvAdmin(next) {
  adapter = { ...adapter, ...next };
  role = null;
}

export const isAdvAdminAvailable = () => !!adapter.api;
// Il mock dell'anteprima dichiara simulated: true; l'implementazione reale no.
export const isAdvAdminSimulated = () => !!adapter.api?.simulated;

const MESSAGES = {
  FORBIDDEN: 'Questa sezione è riservata al Super Admin.',
  CONFLICT: 'I dati sono cambiati nel frattempo. Ricarica e riprova.',
  INVALID_INPUT: 'Controlla i dati inseriti.',
  INVALID_TRANSITION: 'Questa azione non è possibile nello stato attuale.',
  NOT_FOUND: 'Elemento non trovato.',
  NETWORK: 'Connessione non riuscita. Riprova.',
};

function api() {
  if (!adapter.api) throw new AdvError('UNAVAILABLE', 'La sezione pubblicità non è ancora collegata.');
  return adapter.api;
}

async function call(fn, { economic = false } = {}) {
  if (economic && role && role !== 'superadmin') throw new AdvError('FORBIDDEN', MESSAGES.FORBIDDEN);
  try {
    const res = await fn();
    return role === 'superadmin' ? res : stripEconomic(res);
  } catch (err) {
    if (err instanceof AdvError) throw err;
    const code = err?.code || err?.message;
    throw new AdvError(MESSAGES[code] ? code : 'UNKNOWN', MESSAGES[code]);
  }
}

export async function getAccess() {
  const a = await call(() => api().access());
  role = a?.role === 'superadmin' || a?.role === 'admin' ? a.role : null;
  return { role, operator: a?.operator ? { id: String(a.operator.id), email: String(a.operator.email || '') } : null };
}

// Sola lettura
export const getDashboard = (q) => call(() => api().dashboard(q));
export const listCampaigns = (q) => call(() => api().campaigns(q));
export const getCampaign = (id) => call(() => api().campaign(id));
export const getModerationQueue = () => call(() => api().moderationQueue());
export const listAdvertisers = (q) => call(() => api().advertisers(q));
export const listAnomalies = () => call(() => api().anomalies());

// Economiche: solo Super Admin
export const getTerritories = (q) => call(() => api().territories(q), { economic: true });
export const getGoogleAds = () => call(() => api().googleAds(), { economic: true });
export const listLedger = (q) => call(() => api().ledger(q), { economic: true });
export const getEconomicConfig = () => call(() => api().config(), { economic: true });
export const listScenarios = () => call(() => api().scenarios(), { economic: true });
export const getAuditLog = (q) => call(() => api().audit(q), { economic: true });

// Scritture: requestId per idempotenza, revisione attesa dove esiste.
const requestId = () => (globalThis.crypto?.randomUUID ? crypto.randomUUID() : `r-${Date.now()}-${Math.random().toString(16).slice(2)}`);

export const campaignAction = (id, { action, reasonCode, note, expectedRevision }) =>
  call(() => api().campaignAction({ id, action, reasonCode: reasonCode || null, note: note || null, expectedRevision, requestId: requestId() }));
export const anomalyAction = (id, { action, note }) => call(() => api().anomalyAction({ id, action, note: note || null, requestId: requestId() }));
export const saveEconomicConfig = ({ values, effectiveAt, reason, expectedVersion }) =>
  call(() => api().saveConfig({ values, effectiveAt, reason, expectedVersion, requestId: requestId() }), { economic: true });
export const setTerritoryRate = ({ level, id, bps, effectiveAt, reason }) =>
  call(() => api().setTerritoryRate({ level, id, bps, effectiveAt, reason, requestId: requestId() }), { economic: true });
export const updateGoogleControls = ({ patch, reason }) => call(() => api().updateGoogleControls({ patch, reason, requestId: requestId() }), { economic: true });
export const saveScenario = (scenario) => call(() => api().saveScenario({ ...scenario, requestId: requestId() }), { economic: true });
export const deleteScenario = (id) => call(() => api().deleteScenario({ id }), { economic: true });

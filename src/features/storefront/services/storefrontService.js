// Adapter dati della vetrina (ADV-02).
//
// Dati reali: hosts_public e cars_public, colonne scelte per whitelist
// (HOST_SELECT, CAR_SELECT). Nessuna scrittura sullo schema condiviso.
//
// Impostazioni della vetrina (copertina, orari, sedi, slug, in evidenza, bozza e
// pubblicazione): i campi non esistono ancora. Passano da uno "store" che
// implementa il contratto di docs/adv/storefront-data-contract.md:
//   getBySlug(slug) → { hostId, published } | null
//   getForHost(hostId) → { draft, published, revision, publishedAt, updatedAt } | null
//   saveDraft(hostId, draft, expectedRevision) → record (CONFLICT se la revisione è cambiata)
//   publish(hostId, expectedRevision) → record
//   isSlugTaken(slug, hostId) → boolean
//   storeImage(file, kind) → url
// Finché Codex non consegna le RPC (ADV-03) lo store è configurato solo
// dall'anteprima locale (createBrowserStore). Senza store la pagina pubblica
// usa i dati del profilo e il backoffice mostra il salvataggio come non attivo.

import { supabase, hasSupabase } from '../../../lib/supabase.js';
import { HOST_SELECT, CAR_SELECT, toPublicHost, toPublicCar, buildStorefront, normalizeSettings, validateSettings, slugError } from './storefrontModel.js';

let config = { store: null, demo: null };

// demo: { hosts: { [id]: row }, cars: [row], reviews: { [hostId]: [...] } } — solo anteprima.
export function configureStorefront(next) {
  config = { ...config, ...next };
}

export const storefrontConfig = () => config;
export const hasSettingsStore = () => !!config.store;

export class StorefrontError extends Error {
  constructor(code, message) { super(message || code); this.code = code; }
}

async function fetchHost(id) {
  const demo = config.demo?.hosts?.[id];
  if (demo) return toPublicHost(demo);
  if (!hasSupabase) return null;
  const { data, error } = await supabase.from('hosts_public').select(HOST_SELECT).eq('id', id).maybeSingle();
  if (error) throw error;
  return toPublicHost(data);
}

async function fetchCars(hostId) {
  const demo = (config.demo?.cars || []).filter(c => c.host_id === hostId);
  if (config.demo?.hosts?.[hostId]) return demo.map(toPublicCar);
  if (!hasSupabase) return [];
  // cars_public contiene solo auto pubblicate (status = active).
  const { data, error } = await supabase.from('cars_public').select(CAR_SELECT).eq('host_id', hostId).order('price_per_day', { ascending: true });
  if (error) throw error;
  return (data || []).map(toPublicCar);
}

// Slug → noleggiatore. Prima lo slug personalizzato, poi l'id del noleggiatore
// (sempre valido: le vetrine esistono anche prima di essere personalizzate).
async function resolveSlug(slug) {
  const clean = String(slug || '').toLowerCase();
  if (!clean || clean.length > 80) return null;
  const custom = config.store ? await config.store.getBySlug(clean) : null;
  if (custom) return { hostId: custom.hostId, published: custom.published };
  if (!config.demo) return {hostId:clean,published:null};
  const record = config.store ? await config.store.getForHost(clean) : null;
  return { hostId: clean, published: record?.published || null };
}

// Pagina pubblica. null = vetrina inesistente o noleggiatore non visibile.
export async function getPublicStorefront(slug) {
  const ref = await resolveSlug(slug);
  if (!ref) return null;
  const host = await fetchHost(ref.hostId);
  if (!host) return null;
  const cars = await fetchCars(host.id);
  const store = buildStorefront(host, ref.published, cars);
  return {
    store,
    reviews: config.demo?.reviews?.[host.id] || [],
    // Slug canonico: se la vetrina ha un indirizzo personalizzato l'id porta lì.
    canonicalSlug: ref.published?.slug || host.id,
    customized: !!ref.published,
  };
}

// Backoffice: impostazioni del titolare e anteprima con le sue auto pubblicate.
export async function getMyStorefront(hostId) {
  const host = await fetchHost(hostId);
  if (!host) throw new StorefrontError('NOT_FOUND', 'Profilo noleggiatore non trovato.');
  const cars = await fetchCars(hostId);
  const record = config.store ? await config.store.getForHost(hostId) : null;
  const settings = normalizeSettings(record?.draft || record?.published, host);
  return { host, cars, record, settings };
}

export async function saveStorefrontDraft(hostId, settings, expectedRevision, { ownCarIds }) {
  if (!config.store) throw new StorefrontError('UNAVAILABLE', 'Salvataggio non ancora attivo.');
  const errors = validateSettings(settings, { ownCarIds });
  if (Object.keys(errors).length) throw Object.assign(new StorefrontError('INVALID_INPUT', 'Controlla i campi evidenziati.'), { errors });
  if (await config.store.isSlugTaken(settings.slug, hostId)) {
    throw Object.assign(new StorefrontError('INVALID_INPUT', 'Indirizzo già in uso.'), { errors: { slug: 'taken' } });
  }
  return config.store.saveDraft(hostId, settings, expectedRevision);
}

export async function publishStorefront(hostId, expectedRevision) {
  if (!config.store) throw new StorefrontError('UNAVAILABLE', 'Pubblicazione non ancora attiva.');
  return config.store.publish(hostId, expectedRevision);
}

export async function checkSlug(slug, hostId) {
  const err = slugError(slug);
  if (err) return err;
  if (config.store && await config.store.isSlugTaken(slug, hostId)) return 'taken';
  if (slug !== hostId && await fetchHost(slug)) return 'taken';
  return null;
}

export async function storeStorefrontImage(file, kind) {
  if (!config.store) throw new StorefrontError('UNAVAILABLE', 'Caricamento non ancora attivo.');
  return config.store.storeImage(file, kind);
}

// ─── Store simulato per l'anteprima locale ───────────────────────────────

const KEY = 'moviq.storefront.preview.v1';

function readAll(storage) {
  try { return JSON.parse(storage.getItem(KEY) || '{}'); } catch { return {}; }
}

// Simula le RPC del contratto nel browser: revisione attesa, CONFLICT, slug
// univoco. Le immagini restano data URL locali: nessun servizio esterno.
export function createBrowserStore(storage = window.localStorage, seed = {}) {
  const load = () => ({ ...seed, ...readAll(storage) });
  const write = (all) => storage.setItem(KEY, JSON.stringify(all));
  const clone = (x) => (x ? JSON.parse(JSON.stringify(x)) : x);
  return {
    async getBySlug(slug) {
      const all = load();
      const hostId = Object.keys(all).find(id => all[id]?.published?.slug === slug);
      return hostId ? { hostId, published: clone(all[hostId].published) } : null;
    },
    async getForHost(hostId) {
      return clone(load()[hostId]) || null;
    },
    async saveDraft(hostId, draft, expectedRevision) {
      const all = load();
      const cur = all[hostId] || { revision: 0, published: null, publishedAt: null };
      if ((cur.revision || 0) !== (expectedRevision || 0)) throw new StorefrontError('CONFLICT', 'La vetrina è stata modificata in un’altra scheda. Ricarica la pagina.');
      all[hostId] = { ...cur, draft: clone(draft), revision: (cur.revision || 0) + 1, updatedAt: new Date().toISOString() };
      write(all);
      return clone(all[hostId]);
    },
    async publish(hostId, expectedRevision) {
      const all = load();
      const cur = all[hostId];
      if (!cur?.draft) throw new StorefrontError('INVALID_INPUT', 'Salva la bozza prima di pubblicare.');
      if (cur.revision !== expectedRevision) throw new StorefrontError('CONFLICT', 'La vetrina è stata modificata in un’altra scheda. Ricarica la pagina.');
      all[hostId] = { ...cur, published: clone(cur.draft), publishedAt: new Date().toISOString() };
      write(all);
      return clone(all[hostId]);
    },
    async isSlugTaken(slug, hostId) {
      const all = load();
      return Object.entries(all).some(([id, r]) => id !== hostId && (r?.published?.slug === slug || r?.draft?.slug === slug));
    },
    async storeImage(file) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new StorefrontError('UPLOAD_FAILED', 'Immagine non leggibile.'));
        reader.readAsDataURL(file);
      });
    },
    reset() { storage.removeItem(KEY); },
  };
}

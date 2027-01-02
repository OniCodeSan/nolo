// Logica pura delle campagne (ADV-04): niente React, niente rete.
// Formati e stati seguono supabase/adv/001_core.sql e docs/adv/README.md.
// Importi sempre in centesimi EUR, giorni commerciali Europe/Rome.
// I valori commerciali (minimi, proposte di budget e durata) NON stanno qui:
// arrivano dall'adapter con getConfig() (docs/adv/campaign-data-contract.md).

export const FORMATS = ['vehicle', 'fleet', 'brand', 'display'];

export const FORMAT_INFO = {
  vehicle: { label: 'Una singola auto', short: 'Singola auto', hint: 'Promuovi uno specifico veicolo.', icon: 'car' },
  fleet: { label: 'Più auto', short: 'Più auto', hint: 'Promuovi una selezione della tua flotta.', icon: 'grid' },
  brand: { label: 'Il tuo autonoleggio', short: 'Autonoleggio', hint: 'Promuovi la tua attività e la tua vetrina.', icon: 'home' },
  display: { label: 'Una promozione', short: 'Promozione', hint: 'Carica una grafica per un’offerta commerciale.', icon: 'sparkle' },
};

export const STATUSES = ['draft', 'review', 'approved', 'scheduled', 'active', 'paused', 'suspended', 'ended'];

export const STATUS_INFO = {
  draft: { label: 'Bozza', tone: 'neutral' },
  review: { label: 'In revisione', tone: 'accent' },
  approved: { label: 'Approvata, in attesa di pagamento', short: 'Da pagare', tone: 'accent' },
  scheduled: { label: 'Programmata', tone: 'neutral' },
  active: { label: 'Attiva', tone: 'success' },
  paused: { label: 'In pausa', tone: 'neutral' },
  suspended: { label: 'Sospesa', tone: 'alert' },
  ended: { label: 'Terminata', tone: 'neutral' },
};

// Ordine delle sezioni nella pagina principale. paused raccoglie anche le sospese.
export const STATUS_GROUPS = [
  { id: 'approved', title: 'Approvate, da pagare', statuses: ['approved'] },
  { id: 'active', title: 'Attive', statuses: ['active'] },
  { id: 'scheduled', title: 'Programmate', statuses: ['scheduled'] },
  { id: 'review', title: 'In revisione', statuses: ['review'] },
  { id: 'paused', title: 'In pausa', statuses: ['paused', 'suspended'] },
  { id: 'ended', title: 'Terminate', statuses: ['ended'] },
  { id: 'draft', title: 'Bozze', statuses: ['draft'] },
];

export const CTAS = {
  learn_more: 'Scopri di più',
  see_cars: 'Vedi le auto',
  see_offer: 'Scopri l’offerta',
  visit_store: 'Visita l’autonoleggio',
  check_availability: 'Verifica disponibilità',
};

export const DEFAULT_CTA = { vehicle: 'check_availability', fleet: 'see_cars', brand: 'visit_store', display: 'see_offer' };

// Destinazioni interne MoviQ. Nessun campo URL: il percorso si calcola qui.
export const DESTINATIONS = {
  store: { label: 'La tua vetrina' },
  fleet: { label: 'Le auto della tua vetrina' },
  vehicle: { label: 'La pagina di un’auto' },
};

export const TEXT_LIMITS = { name: 80, title: 60, description: 150 };

export const STEPS = [
  { id: 'format', title: 'Cosa promuovere' },
  { id: 'creative', title: 'Annuncio' },
  { id: 'area', title: 'Zona' },
  { id: 'budget', title: 'Budget e date' },
  { id: 'summary', title: 'Riepilogo' },
];

// ─── Testi: niente link ──────────────────────────────────────────────────

const LINK_RE = /(https?:|ftp:|mailto:|www\.|wa\.me|t\.me|bit\.ly|\/\/|@|\b[a-z0-9-]+\.(it|com|net|org|eu|info|biz|io|me|app|shop|store|online|site|link|ly)\b)/i;
export const containsLink = (text) => LINK_RE.test(String(text || ''));

const clean = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

// ─── Importi ─────────────────────────────────────────────────────────────

export const totalCents = (dailyCents, days) =>
  Number.isInteger(dailyCents) && Number.isInteger(days) && dailyCents > 0 && days > 0 ? dailyCents * days : 0;

export function formatEuro(cents) {
  if (!Number.isFinite(cents)) return '—';
  const whole = cents % 100 === 0;
  return new Intl.NumberFormat('it-IT', {
    style: 'currency', currency: 'EUR',
    minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2,
  }).format(cents / 100);
}

// "12,50" o "12.5" o "12" → 1250. Valori non validi → null.
export function eurosToCents(input) {
  const s = String(input ?? '').trim().replace(/\s|€/g, '').replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  return Math.round(Number(s) * 100);
}

export const centsToEuroInput = (cents) =>
  Number.isFinite(cents) ? (cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2).replace('.', ',')) : '';

// ─── Date (giorni commerciali Europe/Rome, stringhe YYYY-MM-DD) ──────────

const ISO_RE = /^\d{4}-\d{2}-\d{2}$/;
export const isIsoDate = (s) => ISO_RE.test(String(s || '')) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));

export function romeToday(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

export function addDays(iso, n) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export const diffDays = (a, b) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 864e5);

// Ultimo giorno incluso del periodo.
export const lastDay = (start, days) => (isIsoDate(start) && days > 0 ? addDays(start, days - 1) : null);

export function formatDay(iso, { year = true, weekday = false } = {}) {
  if (!isIsoDate(iso)) return '—';
  return new Intl.DateTimeFormat('it-IT', {
    timeZone: 'UTC', day: 'numeric', month: 'short', ...(year ? { year: 'numeric' } : {}), ...(weekday ? { weekday: 'short' } : {}),
  }).format(new Date(`${iso}T00:00:00Z`));
}

export function formatPeriod(start, days) {
  if (!isIsoDate(start) || !days) return null;
  const end = lastDay(start, days);
  const sameYear = start.slice(0, 4) === end.slice(0, 4);
  return `${formatDay(start, { year: !sameYear })} – ${formatDay(end)}`;
}

export const daysLabel = (n) => (n === 1 ? '1 giorno' : `${n} giorni`);

// Periodo effettivo: quello fissato dal server dopo il pagamento, altrimenti
// quello richiesto. Con avvio "appena approvata" la data non è ancora nota.
export function campaignPeriod(c) {
  if (c?.period?.start) return { start: c.period.start, days: c.schedule?.days || diffDays(c.period.start, c.period.endExclusive), fixed: true };
  if (c?.schedule?.startMode === 'date' && isIsoDate(c.schedule.startDate)) return { start: c.schedule.startDate, days: c.schedule.days, fixed: false };
  return { start: null, days: c?.schedule?.days || null, fixed: false };
}

export function daysLeft(c, today = romeToday()) {
  if (!['scheduled', 'active', 'paused'].includes(c?.status)) return null;
  const p = campaignPeriod(c);
  if (!p.start || !p.days) return null;
  const endExclusive = addDays(p.start, p.days);
  const from = p.start > today ? p.start : today;
  return Math.max(0, diffDays(from, endExclusive));
}

// ─── Campagna vuota e normalizzazione ────────────────────────────────────

export function emptyDraft(config = {}) {
  return {
    id: null,
    revision: 0,
    status: 'draft',
    name: '',
    format: null,
    carIds: [],
    creative: { title: '', description: '', cta: null, imageUrl: null, destination: { type: 'store', carId: null } },
    area: null,
    schedule: { startMode: 'asap', startDate: null, days: config.durationOptions?.[1] ?? config.minDays ?? null },
    dailyCents: config.dailyOptionsCents?.[1] ?? config.minDailyCents ?? null,
  };
}

const int = (v) => (Number.isInteger(v) ? v : Number.isFinite(Number(v)) && String(v).trim() !== '' && Number(v) % 1 === 0 ? Number(v) : null);

// Whitelist: dal backend arrivano solo questi campi. Tutto il resto (ripartizioni,
// quote, dati di altri inserzionisti) viene scartato prima di arrivare alla UI.
export function normalizeCampaign(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const creative = raw.creative || {};
  const dest = creative.destination || {};
  const area = raw.area && typeof raw.area === 'object' ? raw.area : null;
  const schedule = raw.schedule || {};
  const stats = raw.stats || null;
  const period = raw.period || null;
  return {
    id: raw.id ? String(raw.id) : null,
    revision: int(raw.revision) ?? 0,
    status: STATUSES.includes(raw.status) ? raw.status : 'draft',
    name: clean(raw.name, TEXT_LIMITS.name),
    format: FORMATS.includes(raw.format) ? raw.format : null,
    carIds: Array.isArray(raw.carIds) ? raw.carIds.map(String) : [],
    creative: {
      title: String(creative.title || '').slice(0, TEXT_LIMITS.title),
      description: String(creative.description || '').slice(0, TEXT_LIMITS.description),
      cta: CTAS[creative.cta] ? creative.cta : null,
      imageUrl: typeof creative.imageUrl === 'string' ? creative.imageUrl : null,
      destination: { type: DESTINATIONS[dest.type] ? dest.type : 'store', carId: dest.carId ? String(dest.carId) : null },
    },
    area: area && area.placeId ? {
      placeId: String(area.placeId),
      label: clean(area.label, 120),
      level: area.level || 'municipality',
      province: area.province || null,
      region: area.region || null,
      regionId: area.regionId || null,
      center: Array.isArray(area.center) && area.center.length === 2 ? area.center.map(Number) : null,
      radiusKm: int(area.radiusKm),
    } : null,
    schedule: {
      startMode: schedule.startMode === 'date' ? 'date' : 'asap',
      startDate: isIsoDate(schedule.startDate) ? schedule.startDate : null,
      days: int(schedule.days),
    },
    dailyCents: int(raw.dailyCents),
    totalCents: totalCents(int(raw.dailyCents), int(schedule.days)),
    period: period && isIsoDate(period.start) && isIsoDate(period.endExclusive) ? { start: period.start, endExclusive: period.endExclusive } : null,
    review: raw.review && raw.review.reason ? { reason: clean(raw.review.reason, 500), at: raw.review.at || null } : null,
    suspension: raw.suspension && raw.suspension.reason ? { reason: clean(raw.suspension.reason, 500), at: raw.suspension.at || null } : null,
    payment: { status: ['none', 'pending', 'paid', 'failed'].includes(raw.payment?.status) ? raw.payment.status : 'none' },
    stats: stats ? {
      impressions: int(stats.impressions) ?? 0,
      clicks: int(stats.clicks) ?? 0,
      simulated: !!stats.simulated,
    } : null,
    createdAt: raw.createdAt || null,
    updatedAt: raw.updatedAt || null,
    submittedAt: raw.submittedAt || null,
  };
}

// Corpo inviato a saveDraft: solo campi modificabili dal titolare.
export function draftPayload(c) {
  return {
    name: clean(c.name, TEXT_LIMITS.name),
    format: c.format,
    carIds: c.format === 'vehicle' || c.format === 'fleet' ? [...c.carIds] : [],
    creative: {
      title: c.format === 'display' ? clean(c.creative.title, TEXT_LIMITS.title) : '',
      description: c.format === 'display' || c.format === 'brand' ? clean(c.creative.description, TEXT_LIMITS.description) : '',
      cta: c.format === 'display' ? c.creative.cta : DEFAULT_CTA[c.format] || null,
      imageUrl: c.format === 'display' ? c.creative.imageUrl : null,
      destination: destinationFor(c),
    },
    area: c.area ? { ...c.area } : null,
    schedule: {
      startMode: c.schedule.startMode,
      startDate: c.schedule.startMode === 'date' ? c.schedule.startDate : null,
      days: c.schedule.days,
    },
    dailyCents: c.dailyCents,
  };
}

// Vehicle e fleet hanno una destinazione fissa; display la sceglie il titolare.
export function destinationFor(c) {
  if (c.format === 'vehicle') return { type: 'vehicle', carId: c.carIds[0] || null };
  if (c.format === 'fleet') return { type: 'fleet', carId: null };
  if (c.format === 'brand') return { type: 'store', carId: null };
  const d = c.creative?.destination || {};
  return { type: DESTINATIONS[d.type] ? d.type : 'store', carId: d.type === 'vehicle' ? d.carId || null : null };
}

export function destinationPath(dest, { slug } = {}) {
  if (!dest || !DESTINATIONS[dest.type]) return null;
  if (dest.type === 'vehicle') return dest.carId ? `/auto/${encodeURIComponent(dest.carId)}` : null;
  if (!slug) return null;
  const base = `/autonoleggio/${encodeURIComponent(slug)}`;
  return dest.type === 'fleet' ? `${base}#sf-fleet` : base;
}

export function destinationLabel(dest, cars = []) {
  if (!dest) return '—';
  if (dest.type === 'vehicle') {
    const car = cars.find(c => c.id === dest.carId);
    return car ? `Pagina dell’auto · ${car.brand} ${car.model}` : DESTINATIONS.vehicle.label;
  }
  return DESTINATIONS[dest.type]?.label || '—';
}

export function suggestedName(c, { hostName, cars = [] } = {}) {
  const parts = [];
  if (c.format === 'vehicle') {
    const car = cars.find(x => x.id === c.carIds[0]);
    parts.push(car ? `${car.brand} ${car.model}` : 'Auto');
  } else if (c.format === 'fleet') parts.push(`${c.carIds.length || ''} auto`.trim());
  else if (c.format === 'display') parts.push(clean(c.creative.title, 40) || 'Promozione');
  else parts.push(hostName || 'Autonoleggio');
  if (c.area?.label) parts.push(c.area.label.split(',')[0]);
  return parts.filter(Boolean).join(' · ').slice(0, TEXT_LIMITS.name);
}

// ─── Validazione per passaggio ───────────────────────────────────────────
// ownCarIds = auto pubblicate del noleggiatore autenticato (cars_public).

export function validateStep(stepId, c, { config = {}, ownCarIds = [], today = romeToday() } = {}) {
  const e = {};
  const own = new Set(ownCarIds);
  if (stepId === 'format') {
    if (!FORMATS.includes(c.format)) e.format = 'required';
  }
  if (stepId === 'creative') {
    if (c.format === 'vehicle') {
      if (c.carIds.length !== 1) e.cars = 'pick_one';
    } else if (c.format === 'fleet') {
      const max = config.maxFleetCars || 10;
      if (c.carIds.length < 2) e.cars = 'pick_two';
      else if (c.carIds.length > max) e.cars = 'too_many';
    }
    if ((c.format === 'vehicle' || c.format === 'fleet') && c.carIds.some(id => !own.has(id))) e.cars = 'not_owned';
    if (c.format === 'display') {
      const title = clean(c.creative.title, 999);
      if (!c.creative.imageUrl) e.image = 'required';
      if (!title) e.title = 'required';
      else if (title.length > TEXT_LIMITS.title) e.title = 'too_long';
      if (!CTAS[c.creative.cta]) e.cta = 'required';
      const d = c.creative.destination || {};
      if (!DESTINATIONS[d.type]) e.destination = 'required';
      else if (d.type === 'vehicle' && !own.has(d.carId)) e.destination = 'vehicle';
    }
    if (c.format === 'display' || c.format === 'brand') {
      if (String(c.creative.description || '').trim().length > TEXT_LIMITS.description) e.description = 'too_long';
    }
    if (c.format === 'display' && containsLink(c.creative.title)) e.title = 'link';
    if ((c.format === 'display' || c.format === 'brand') && containsLink(c.creative.description)) e.description = 'link';
  }
  if (stepId === 'area') {
    if (!c.area?.placeId || !c.area.center) e.place = 'required';
    const options = config.radiusOptionsKm || [];
    const max = config.maxRadiusKm || Math.max(0, ...options);
    if (!Number.isInteger(c.area?.radiusKm) || c.area.radiusKm < 1 || (max && c.area.radiusKm > max)) e.radius = 'invalid';
  }
  if (stepId === 'budget') {
    const { minDailyCents = 1, maxDailyCents = Infinity, minDays = 1, maxDays = 366, leadDays = 0 } = config;
    if (!Number.isInteger(c.dailyCents) || c.dailyCents <= 0) e.daily = 'required';
    else if (c.dailyCents < minDailyCents) e.daily = 'too_low';
    else if (c.dailyCents > maxDailyCents) e.daily = 'too_high';
    const days = c.schedule.days;
    if (!Number.isInteger(days) || days <= 0) e.days = 'required';
    else if (days < minDays) e.days = 'too_short';
    else if (days > maxDays) e.days = 'too_long';
    if (c.schedule.startMode === 'date') {
      if (!isIsoDate(c.schedule.startDate)) e.startDate = 'required';
      else if (c.schedule.startDate < addDays(today, leadDays)) e.startDate = 'too_soon';
    }
  }
  if (stepId === 'summary') {
    if (!clean(c.name, 999)) e.name = 'required';
    else if (clean(c.name, 999).length > TEXT_LIMITS.name) e.name = 'too_long';
    else if (containsLink(c.name)) e.name = 'link';
  }
  return e;
}

export function validateAll(c, opts) {
  const out = {};
  for (const s of STEPS) {
    const e = validateStep(s.id, c, opts);
    if (Object.keys(e).length) out[s.id] = e;
  }
  return out;
}

// Primo passaggio non completo: da lì riparte una bozza riaperta.
export function firstIncompleteStep(c, opts) {
  const errors = validateAll(c, opts);
  const idx = STEPS.findIndex(s => errors[s.id]);
  return idx === -1 ? STEPS.length - 1 : idx;
}

// ─── Azioni consentite ───────────────────────────────────────────────────
// Dopo l'invio nessuna modifica economica: si duplica in una nuova bozza.

export function campaignActions(c, today = romeToday()) {
  const a = new Set(['view']);
  switch (c?.status) {
    case 'draft': a.add('edit').add('duplicate').add('delete'); break;
    case 'review': case 'approved': case 'scheduled': case 'suspended': a.add('duplicate'); break;
    case 'active': a.add('pause').add('duplicate'); break;
    case 'paused': {
      const p = campaignPeriod(c);
      if (p.start && p.days && today < addDays(p.start, p.days)) a.add('resume');
      a.add('duplicate');
      break;
    }
    case 'ended': a.add('recreate'); break;
    default: break;
  }
  return a;
}

// Copia in bozza: stesso annuncio, zona e budget. Date da rifare.
export function duplicateDraft(c) {
  const copy = normalizeCampaign({ ...c, id: null, revision: 0, status: 'draft', period: null, review: null, suspension: null, payment: null, stats: null });
  copy.name = `${c.name || 'Campagna'} (copia)`.slice(0, TEXT_LIMITS.name);
  copy.schedule = { startMode: 'asap', startDate: null, days: c.schedule?.days ?? null };
  return copy;
}

// ─── Statistiche ─────────────────────────────────────────────────────────

export function ctr(impressions, clicks) {
  if (!impressions) return null;
  return clicks / impressions;
}

export function formatCtr(value) {
  if (value == null) return '—';
  return new Intl.NumberFormat('it-IT', { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(value);
}

export const formatCount = (n) => (Number.isFinite(n) ? new Intl.NumberFormat('it-IT').format(n) : '—');

const PAID = new Set(['scheduled', 'active', 'paused', 'suspended', 'ended']);

// Riepilogo della pagina principale: solo dati del titolare.
export function summarize(campaigns = []) {
  let investedCents = 0, awaitingCents = 0, impressions = 0, clicks = 0, simulated = false, running = 0;
  for (const c of campaigns) {
    if (PAID.has(c.status) && c.payment?.status === 'paid') investedCents += c.totalCents || 0;
    if (c.status === 'approved') awaitingCents += c.totalCents || 0;
    if (c.status === 'active' || c.status === 'scheduled') running += 1;
    if (c.stats) { impressions += c.stats.impressions; clicks += c.stats.clicks; simulated = simulated || c.stats.simulated; }
  }
  return { investedCents, awaitingCents, impressions, clicks, ctr: ctr(impressions, clicks), simulated, running, count: campaigns.length };
}

export function groupCampaigns(campaigns = []) {
  return STATUS_GROUPS
    .map(g => ({ ...g, items: campaigns.filter(c => g.statuses.includes(c.status)) }))
    .filter(g => g.items.length);
}

// ─── Annuncio pubblico ───────────────────────────────────────────────────
// Stessa forma di publicCreative del contratto serve: niente dati economici.

export function buildAd(c, { brand, cars = [] } = {}) {
  const byId = new Map(cars.map(x => [x.id, x]));
  const picked = c.carIds.map(id => byId.get(id)).filter(Boolean);
  const dest = destinationFor(c);
  const slug = brand?.slug || brand?.hostId || null;
  const cta = c.format === 'display' ? c.creative.cta : DEFAULT_CTA[c.format];
  return {
    format: c.format,
    label: 'Sponsorizzato',
    title: c.format === 'display' ? clean(c.creative.title, TEXT_LIMITS.title) : c.format === 'brand' ? brand?.name || '' : '',
    description: c.format === 'display' || c.format === 'brand' ? clean(c.creative.description, TEXT_LIMITS.description) || (c.format === 'brand' ? brand?.tagline || '' : '') : '',
    cta: cta ? { id: cta, label: CTAS[cta] } : null,
    imageUrl: c.format === 'display' ? c.creative.imageUrl : null,
    host: brand ? {
      id: brand.hostId, name: brand.name, slug, logoUrl: brand.logoUrl || null, coverUrl: brand.coverUrl || null,
      rating: brand.reviewsCount > 0 ? brand.rating : null, reviewsCount: brand.reviewsCount || 0,
      verified: !!brand.verified, city: brand.city || null,
    } : null,
    cars: picked,
    href: destinationPath(dest, { slug }),
  };
}

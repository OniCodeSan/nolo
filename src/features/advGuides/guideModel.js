// Logica pura del centro guide (ricerca, categorie, navigazione). Nessuna
// dipendenza da React: testata con node --test.

export const GUIDES_BASE = '/noleggia/guide';
export const guidePath = (slug) => (slug ? `${GUIDES_BASE}/${slug}` : GUIDES_BASE);

// Minuscole, senza accenti e punteggiatura: "Pubblicità" → "pubblicita".
export function normalize(s) {
  return String(s ?? '')
    .toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const STOP = new Set(['a', 'ad', 'al', 'alla', 'alle', 'come', 'con', 'cosa', 'da', 'dal', 'del', 'della', 'delle', 'dei', 'di', 'e', 'ed', 'fare', 'faccio', 'gli', 'i', 'il', 'in', 'la', 'le', 'lo', 'ma', 'mi', 'mia', 'mie', 'mio', 'miei', 'nel', 'nella', 'o', 'per', 'posso', 'si', 'su', 'sul', 'sulla', 'tra', 'un', 'una', 'uno', 'voglio', 'devo', 'serve', 'servono', 'quando', 'perche', 'dove', 'quale', 'quali', 'che', 'non']);

// Parole che i noleggiatori usano al posto dei termini dell'interfaccia.
export const SYNONYMS = {
  registrazione: ['iscrizione', 'iscriversi', 'registrarsi', 'registrati', 'account', 'nuovo'],
  iscrizione: ['registrazione', 'registrarsi', 'iscriversi', 'account'],
  account: ['iscrizione', 'accesso'],
  accesso: ['login', 'entrare', 'accedere'],
  login: ['accesso'],
  password: ['accesso'],
  verifica: ['kyc', 'documenti', 'partita', 'iva', 'azienda', 'approvazione'],
  kyc: ['verifica'],
  iva: ['verifica', 'azienda'],
  documenti: ['verifica'],
  azienda: ['verifica', 'attivita'],
  auto: ['veicolo', 'veicoli', 'macchina', 'macchine', 'mezzo'],
  macchina: ['auto', 'veicolo'],
  veicolo: ['auto'],
  prezzo: ['prezzi', 'tariffa', 'tariffe', 'costo', 'listino', 'cauzione'],
  tariffa: ['prezzi'],
  costo: ['prezzi', 'importo', 'budget'],
  cauzione: ['prezzi', 'deposito'],
  foto: ['immagini', 'immagine', 'fotografie', 'copertina'],
  immagini: ['foto'],
  vetrina: ['pagina', 'negozio', 'profilo', 'link'],
  pagina: ['vetrina'],
  logo: ['vetrina', 'personalizzazione'],
  pubblicita: ['campagna', 'campagne', 'sponsorizzata', 'sponsorizzare', 'promozione', 'annuncio', 'visibilita'],
  campagna: ['pubblicita', 'promozione'],
  sponsorizzare: ['pubblicita', 'campagna'],
  promuovere: ['pubblicita', 'campagna'],
  risultati: ['statistiche', 'visualizzazioni', 'clic', 'contatti'],
  statistiche: ['risultati'],
  rifiutata: ['correzioni', 'modifiche', 'revisione'],
  correggere: ['correzioni', 'modifiche', 'rifiutata'],
  zona: ['raggio', 'area', 'citta', 'comune'],
  pagamento: ['pagamenti', 'importo', 'totale'],
};

export function tokens(query) {
  return normalize(query).split(' ').filter(t => t.length > 1 && !STOP.has(t));
}

// Testo indicizzato di una guida, per campo e con peso.
function fieldsOf(g) {
  const steps = (g.steps || []).flatMap(s => [s.title, ...[].concat(s.text || []), s.tip || '']);
  const errors = (g.errors || []).flatMap(e => [e.problem, e.solution]);
  return [
    [normalize(g.title), 6],
    [normalize((g.keywords || []).join(' ')), 5],
    [normalize(g.summary), 3],
    [normalize([...steps, ...errors, ...(g.prerequisites || [])].join(' ')), 1],
  ];
}

const wordsHave = (text, t) => (` ${text} `).includes(` ${t}`); // inizio di parola: "pubbl" trova "pubblicita"

// Punteggio di una guida per la ricerca. 0 = non pertinente.
// Ogni parola cercata (o un suo sinonimo) deve comparire in qualche campo.
export function scoreGuide(g, query) {
  const ts = tokens(query);
  if (!ts.length) return 0;
  const fields = fieldsOf(g);
  let total = 0;
  for (const t of ts) {
    const variants = [t, ...(SYNONYMS[t] || [])];
    let best = 0;
    for (const [text, weight] of fields) {
      for (const [i, v] of variants.entries()) {
        if (wordsHave(text, v)) best = Math.max(best, i === 0 ? weight : weight * 0.6);
      }
    }
    if (!best) return 0;
    total += best;
  }
  return total;
}

export function searchGuides(guides, query, { category = '' } = {}) {
  const pool = category ? guides.filter(g => g.category === category) : guides;
  if (!tokens(query).length) return pool;
  return pool
    .map((g, i) => ({ g, i, s: scoreGuide(g, query) }))
    .filter(x => x.s > 0)
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .map(x => x.g);
}

export function countByCategory(guides, categories) {
  return Object.fromEntries(categories.map(c => [c.id, guides.filter(g => g.category === c.id).length]));
}

export const getGuide = (guides, slug) => guides.find(g => g.slug === slug) || null;

// Precedente e successiva nell'ordine del centro guide (un percorso unico).
export function neighbours(guides, slug) {
  const i = guides.findIndex(g => g.slug === slug);
  if (i === -1) return { prev: null, next: null };
  return { prev: guides[i - 1] || null, next: guides[i + 1] || null };
}

export function relatedOf(guides, g, n = 3) {
  const chosen = (g.related || []).map(s => getGuide(guides, s)).filter(Boolean);
  for (const x of guides) if (chosen.length < n && x.slug !== g.slug && x.category === g.category && !chosen.includes(x)) chosen.push(x);
  return chosen.slice(0, n);
}

// "**Salva bozza**" → [{ strong: true, text: 'Salva bozza' }]. Solo grassetto.
export function inlineParts(text) {
  const out = [];
  const re = /\*\*(.+?)\*\*/g;
  let last = 0, m;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push({ text: text.slice(last, m.index) });
    out.push({ text: m[1], strong: true });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}

export const stepCount = (g) => (g.steps || []).length;

export function formatDuration(seconds) {
  if (!Number.isFinite(seconds)) return '—';
  const s = Math.round(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function formatMB(bytes) {
  if (!Number.isFinite(bytes)) return '—';
  return `${(bytes / 1048576).toLocaleString('it-IT', { maximumFractionDigits: 1, minimumFractionDigits: 1 })} MB`;
}

// Controlli di coerenza dei contenuti (usati dai test).
export function validateGuides(guides, categories) {
  const problems = [];
  const slugs = new Set();
  const cats = new Set(categories.map(c => c.id));
  for (const g of guides) {
    if (!/^[a-z0-9-]+$/.test(g.slug)) problems.push(`${g.slug}: slug non valido`);
    if (slugs.has(g.slug)) problems.push(`${g.slug}: slug duplicato`);
    slugs.add(g.slug);
    if (!cats.has(g.category)) problems.push(`${g.slug}: categoria sconosciuta`);
    for (const k of ['title', 'summary']) if (!g[k]) problems.push(`${g.slug}: manca ${k}`);
    if (!g.prerequisites?.length) problems.push(`${g.slug}: mancano i prerequisiti`);
    if (!g.steps?.length) problems.push(`${g.slug}: mancano i passaggi`);
    if (!g.result) problems.push(`${g.slug}: manca il risultato verificabile`);
    if (!g.errors?.length) problems.push(`${g.slug}: mancano gli errori comuni`);
    if (!g.action?.to || !g.action?.label) problems.push(`${g.slug}: manca il collegamento all'azione`);
    for (const r of g.related || []) if (!guides.some(x => x.slug === r)) problems.push(`${g.slug}: guida collegata inesistente ${r}`);
  }
  return problems;
}

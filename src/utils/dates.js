const MONTHS_SHORT = ['gen','feb','mar','apr','mag','giu','lug','ago','set','ott','nov','dic'];
const MONTHS_LONG = ['gennaio','febbraio','marzo','aprile','maggio','giugno','luglio','agosto','settembre','ottobre','novembre','dicembre'];
const DAY_MS = 24 * 60 * 60 * 1000;

// Le date dell'app sono oggetti { d, m, y } con mese 0-based. I dati salvati prima
// dell'introduzione dell'anno possono non avere `y`.
function isDay(x) {
  return Boolean(x) && Number.isInteger(x.d) && Number.isInteger(x.m);
}

function key(x) {
  return Date.UTC(x.y, x.m, x.d);
}

// Completa gli anni mancanti: ritiro nell'anno corrente, riconsegna nel primo anno
// che la rende successiva al ritiro (30 dic → 4 gen = anno dopo).
function withYears(from, to) {
  const f = isDay(from) ? { ...from, y: from.y ?? new Date().getFullYear() } : null;
  let t = isDay(to) ? { ...to } : null;
  if (t && t.y == null) {
    t.y = f ? f.y : new Date().getFullYear();
    if (f && key(t) < key(f)) t.y += 1;
  }
  return [f, t];
}

// { d, m, y } → Date locale (null se non valida).
export function toDate(x) {
  if (!isDay(x)) return null;
  return new Date(x.y ?? new Date().getFullYear(), x.m, x.d);
}

// Intervallo utilizzabile per una nuova ricerca: scarta i ritiri già passati
// (es. ricerca salvata mesi fa) e le riconsegne non successive al ritiro.
export function normalizeRange(from, to, now = new Date()) {
  const [f, t] = withYears(from, to);
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  if (!f || key(f) < today) return { from: null, to: null };
  return { from: f, to: t && key(t) > key(f) ? t : null };
}

export function formatDates(from, to) {
  const [f, t] = withYears(from, to);
  if (!f || !t) return '';
  if (f.m === t.m && f.y === t.y) return `${f.d} — ${t.d} ${MONTHS_SHORT[f.m]}`;
  return `${f.d} ${MONTHS_SHORT[f.m]} — ${t.d} ${MONTHS_SHORT[t.m]}`;
}

// Giorni di calendario tra le date: stesso calcolo della RPC create_booking.
export function daysBetween(a, b) {
  const [f, t] = withYears(a, b);
  if (!f || !t) return 0;
  return Math.max(1, Math.round((key(t) - key(f)) / DAY_MS));
}

export function monthName(m, long = false) {
  return (long ? MONTHS_LONG : MONTHS_SHORT)[m];
}

export function dateToParam(d) {
  if (!d) return null;
  return d.y ? `${d.d}-${d.m}-${d.y}` : `${d.d}-${d.m}`;
}

export function paramToDate(s) {
  if (!s) return null;
  const [d, m, y] = s.split('-').map(n => parseInt(n, 10));
  if (Number.isNaN(d) || Number.isNaN(m)) return null;
  return Number.isInteger(y) ? { d, m, y } : { d, m };
}

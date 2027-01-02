// Utilità pure per i grafici SVG (ADV-07). Nessuna libreria esterna.

// Tacche "rotonde" (1, 2, 2.5, 5 × 10^n) da 0 al massimo.
export function niceTicks(max, count = 4) {
  if (!Number.isFinite(max) || max <= 0) return [0, 1];
  const raw = max / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= raw) || 10 * mag;
  const top = Math.ceil(max / step) * step;
  const ticks = [];
  for (let v = 0; v <= top + step / 2; v += step) ticks.push(Math.round(v * 1e6) / 1e6);
  return ticks;
}

export const scale = (d0, d1, r0, r1) => (v) => (d1 === d0 ? r0 : r0 + ((v - d0) / (d1 - d0)) * (r1 - r0));

// Etichette compatte: 1.200 → "1,2k", 2.500.000 → "2,5 Mln".
export function compact(n) {
  if (!Number.isFinite(n)) return '—';
  const f = (v) => new Intl.NumberFormat('it-IT', { maximumFractionDigits: 1 }).format(v);
  if (Math.abs(n) >= 1e6) return `${f(n / 1e6)} Mln`;
  if (Math.abs(n) >= 1e4) return `${f(n / 1e3)}k`;
  return new Intl.NumberFormat('it-IT', { maximumFractionDigits: 0 }).format(n);
}

// Indici delle etichette dell'asse X da mostrare senza sovrapposizioni.
export function labelEvery(n, width, minGap = 56) {
  if (n <= 1) return 1;
  const fit = Math.max(1, Math.floor(width / minGap));
  return Math.max(1, Math.ceil(n / fit));
}

// Tavolozza coerente con il tema MoviQ (T): serie in ordine fisso.
export function palette(T) {
  return [T.ink1, T.accentDeep, T.green, T.blue, T.coral];
}

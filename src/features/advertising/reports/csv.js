// Esportazione CSV (ADV-07). Logica pura, nessuna dipendenza.
// Formato pensato per Excel in italiano: separatore ";", decimali con la
// virgola, BOM UTF-8 iniziale, righe CRLF. Gli importi arrivano in centesimi.

const SEP = ';';

// Evita che un valore venga interpretato come formula da Excel o LibreOffice.
const FORMULA_RE = /^[=+\-@\t\r]/;

export function csvCell(value) {
  if (value == null) return '';
  let s = typeof value === 'number' ? (Number.isFinite(value) ? String(value).replace('.', ',') : '') : String(value);
  if (typeof value !== 'number' && FORMULA_RE.test(s)) s = `'${s}`;
  return /[";\r\n]/.test(s) || s !== s.trim() ? `"${s.replace(/"/g, '""')}"` : s;
}

// Colonne: [{ key, label, value?(row) , type?: 'cents'|'percent'|'int'|'text' }]
export function toCsv(rows, columns) {
  const head = columns.map(c => csvCell(c.label)).join(SEP);
  const body = rows.map(row => columns.map(c => csvCell(formatValue(c, c.value ? c.value(row) : row[c.key]))).join(SEP));
  return `\uFEFF${[head, ...body].join('\r\n')}\r\n`;
}

function formatValue(col, v) {
  if (v == null || (typeof v === 'number' && !Number.isFinite(v))) return '';
  if (col.type === 'cents') return Number((v / 100).toFixed(2));
  if (col.type === 'percent') return Number((v * 100).toFixed(2));
  if (col.type === 'int') return Math.round(v);
  return v;
}

export function csvFileName(base, today) {
  const slug = String(base || 'report').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'report';
  return `moviq-${slug}-${today}.csv`;
}

// Solo browser: scarica il file senza passare da un server.
export function downloadCsv(filename, text) {
  const blob = new Blob([text], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

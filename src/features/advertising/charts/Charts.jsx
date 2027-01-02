import { useState } from 'react';
import { Txt } from '../../../components/ui.jsx';
import { niceTicks, scale, compact, labelEvery, palette } from './chartUtils.js';
import { useWidth } from './useWidth.js';

// Grafici SVG leggeri per ADV-07. Ogni grafico ha:
// - dimensioni responsive (ResizeObserver), nessuna dipendenza esterna;
// - tooltip al passaggio del mouse e navigazione da tastiera (frecce);
// - una tabella con i dati in <details> per lettori di schermo e verifica.

const srOnly = { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' };

function DataTable({ T, columns, rows, caption }) {
  return (
    <details style={{ marginTop: 8 }}>
      <summary style={{ cursor: 'pointer', fontFamily: T.fontBody, fontSize: 12, color: T.ink3 }}>Dati del grafico</summary>
      <div style={{ overflowX: 'auto', marginTop: 6 }}>
        <table style={{ borderCollapse: 'collapse', fontFamily: T.fontBody, fontSize: 12, minWidth: '100%' }}>
          <caption style={srOnly}>{caption}</caption>
          <thead><tr>{columns.map(c => <th key={c.key} scope="col" style={{ textAlign: c.align || 'left', padding: '4px 8px', borderBottom: `1px solid ${T.line}`, color: T.ink2, fontWeight: 600, whiteSpace: 'nowrap' }}>{c.label}</th>)}</tr></thead>
          <tbody>{rows.map((r, i) => <tr key={i}>{columns.map(c => <td key={c.key} style={{ textAlign: c.align || 'left', padding: '3px 8px', borderBottom: `1px solid ${T.line}`, whiteSpace: 'nowrap' }}>{c.render(r)}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </details>
  );
}

function Tooltip({ T, x, width, children }) {
  const left = Math.min(Math.max(x, 80), width - 80);
  return (
    <div role="status" style={{
      position: 'absolute', top: 0, left, transform: 'translateX(-50%)', pointerEvents: 'none', zIndex: 2,
      background: T.ink1, color: '#fff', borderRadius: 8, padding: '6px 9px', fontFamily: T.fontBody, fontSize: 12,
      boxShadow: T.sh.raised, whiteSpace: 'nowrap',
    }}>{children}</div>
  );
}

// ─── Andamento nel tempo: un pannello per metrica, cursore condiviso ─────
// Metriche con ordini di grandezza diversi non condividono l'asse: ogni
// pannello ha la propria scala, così i clic non spariscono sotto le visualizzazioni.

export function TrendChart({ T, rows, metrics, format, xLabel, panelHeight = 110, testId = 'adv-trend', caption = 'Andamento' }) {
  const [ref, width] = useWidth(640);
  const [hover, setHover] = useState(null);
  const colors = palette(T);
  const pad = { l: 46, r: 10, t: 10, b: 22 };
  const n = rows.length;
  const x = scale(0, Math.max(1, n - 1), pad.l, width - pad.r);
  const band = n > 1 ? (width - pad.l - pad.r) / (n - 1) : width - pad.l - pad.r;
  const every = labelEvery(n, width - pad.l - pad.r);
  const empty = rows.every(r => metrics.every(m => !r[m.key]));

  const pick = (clientX, el) => {
    const box = el.getBoundingClientRect();
    const px = ((clientX - box.left) / box.width) * width;
    setHover(Math.max(0, Math.min(n - 1, Math.round((px - pad.l) / (band || 1)))));
  };
  const onKey = (e) => {
    if (!n) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); setHover(h => (h == null ? 0 : Math.min(n - 1, h + 1))); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); setHover(h => (h == null ? n - 1 : Math.max(0, h - 1))); }
    if (e.key === 'Escape') setHover(null);
  };

  return (
    <div data-testid={testId} ref={ref} style={{ position: 'relative', width: '100%' }}>
      <div tabIndex={0} role="group" aria-label={`${caption}. Usa le frecce per scorrere i giorni.`} onKeyDown={onKey} onBlur={() => setHover(null)} style={{ outline: 'none', display: 'grid', gap: 6 }}>
        {metrics.map((m, mi) => {
          const last = mi === metrics.length - 1;
          const h = panelHeight + (last ? pad.b : 0);
          const values = rows.map(r => r[m.key] || 0);
          const ticks = niceTicks(Math.max(...values, 0), 3);
          const top = ticks[ticks.length - 1] || 1;
          const y = scale(0, top, panelHeight - 4, pad.t);
          const color = colors[mi % colors.length];
          const isBar = m.kind === 'bar';
          const line = values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('');
          const area = n ? `${line}L${x(n - 1).toFixed(1)},${y(0)}L${x(0).toFixed(1)},${y(0)}Z` : '';
          const bw = Math.max(2, Math.min(18, band * 0.6));
          return (
            <div key={m.key} data-metric={m.key}>
              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, paddingLeft: pad.l }}>
                <Txt T={T} size={12} weight={600} color={T.ink2}><span aria-hidden="true" style={{ display: 'inline-block', width: 10, height: 3, borderRadius: 2, background: color, marginRight: 6, verticalAlign: 'middle' }} />{m.label}</Txt>
                <Txt T={T} size={12} weight={700}>{hover != null ? format(m, values[hover]) : format(m, values.reduce((s, v) => s + v, 0))}<Txt T={T} size={11} color={T.ink3}>{hover != null ? '' : ' in totale'}</Txt></Txt>
              </div>
              <svg width="100%" height={h} viewBox={`0 0 ${width} ${h}`} role="img" aria-label={`${m.label}: ${format(m, values.reduce((s, v) => s + v, 0))} nel periodo`}
                onMouseMove={(e) => pick(e.clientX, e.currentTarget)} onMouseLeave={() => setHover(null)} style={{ display: 'block', overflow: 'visible', touchAction: 'pan-y' }}
                onTouchStart={(e) => pick(e.touches[0].clientX, e.currentTarget)} onTouchMove={(e) => pick(e.touches[0].clientX, e.currentTarget)}>
                {ticks.map(t => (
                  <g key={t}>
                    <line x1={pad.l} x2={width - pad.r} y1={y(t)} y2={y(t)} stroke={T.line} strokeDasharray={t ? '3 3' : undefined} />
                    <text x={pad.l - 6} y={y(t) + 4} textAnchor="end" fontFamily={T.fontBody} fontSize="10" fill={T.ink3}>{m.format === 'euro' ? `${compact(t / 100)} €` : compact(t)}</text>
                  </g>
                ))}
                {isBar ? values.map((v, i) => v > 0 && (
                  <rect key={i} x={x(i) - bw / 2} y={y(v)} width={bw} height={Math.max(0, y(0) - y(v))} rx="2" fill={color} opacity={hover == null || hover === i ? 0.85 : 0.35} />
                )) : (
                  <>
                    <path d={area} fill={color} opacity="0.08" />
                    <path d={line} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
                  </>
                )}
                {hover != null && (
                  <>
                    <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={y(0)} stroke={T.ink3} strokeWidth="1" />
                    {!isBar && <circle cx={x(hover)} cy={y(values[hover])} r="4" fill={T.surface} stroke={color} strokeWidth="2" />}
                  </>
                )}
                {last && rows.map((r, i) => ((i % every === 0 && n - 1 - i >= Math.max(1, every * 0.7)) || i === n - 1) && (
                  <text key={r.day} x={x(i)} y={panelHeight + 16} textAnchor={i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'} fontFamily={T.fontBody} fontSize="10" fill={T.ink3}>{xLabel(r.day, true)}</text>
                ))}
              </svg>
            </div>
          );
        })}
      </div>
      {empty && <Txt T={T} size={13} color={T.ink3} style={{ position: 'absolute', top: '40%', left: 0, right: 0, textAlign: 'center' }}>Nessun dato nel periodo selezionato</Txt>}
      {hover != null && rows[hover] && (
        <Tooltip T={T} x={x(hover)} width={width}>
          <strong style={{ display: 'block', marginBottom: 2 }}>{xLabel(rows[hover].day)}</strong>
          {metrics.map(m => <span key={m.key} style={{ display: 'block' }}>{m.label}: {format(m, rows[hover][m.key] || 0)}</span>)}
        </Tooltip>
      )}
      <DataTable T={T} caption={caption} rows={rows}
        columns={[{ key: 'day', label: 'Giorno', render: r => xLabel(r.day) }, ...metrics.map(m => ({ key: m.key, label: m.label, align: 'right', render: r => format(m, r[m.key] || 0) }))]} />
    </div>
  );
}

// ─── Barre verticali (giorni della settimana, fasce orarie) ─────────────

export function BarChart({ T, rows, format = compact, height = 150, color, testId, caption, valueLabel = 'Valore' }) {
  const [ref, width] = useWidth(320);
  const [hover, setHover] = useState(null);
  const pad = { l: 8, r: 8, t: 18, b: 22 };
  const max = Math.max(...rows.map(r => r.value || 0), 0);
  const y = scale(0, max || 1, height - pad.b, pad.t);
  const slot = (width - pad.l - pad.r) / Math.max(1, rows.length);
  const bw = Math.max(6, Math.min(40, slot * 0.62));
  const best = max > 0 ? rows.findIndex(r => r.value === max) : -1;
  return (
    <div data-testid={testId} ref={ref} style={{ position: 'relative' }}>
      <svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={caption} style={{ display: 'block' }} onMouseLeave={() => setHover(null)}>
        <line x1={pad.l} x2={width - pad.r} y1={y(0)} y2={y(0)} stroke={T.line} />
        {rows.map((r, i) => {
          const cx = pad.l + slot * i + slot / 2;
          const v = r.value || 0;
          const active = hover === i;
          return (
            <g key={r.key} onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} tabIndex={0} aria-label={`${r.label}: ${format(v)}`} style={{ outline: 'none', cursor: 'default' }}>
              <rect x={cx - slot / 2} y={pad.t} width={slot} height={height - pad.t - pad.b} fill="transparent" />
              <rect x={cx - bw / 2} y={y(v)} width={bw} height={Math.max(v > 0 ? 2 : 0, y(0) - y(v))} rx="3" fill={color || (i === best ? T.accentDeep : T.accent)} opacity={hover == null || active ? 1 : 0.55} />
              {(active || (hover == null && i === best)) && v > 0 && <text x={cx} y={y(v) - 5} textAnchor="middle" fontFamily={T.fontBody} fontSize="10" fontWeight="600" fill={T.ink1}>{format(v)}</text>}
              <text x={cx} y={height - 6} textAnchor="middle" fontFamily={T.fontBody} fontSize="10" fill={T.ink3}>{r.label}</text>
            </g>
          );
        })}
      </svg>
      {max === 0 && <Txt T={T} size={12} color={T.ink3} style={{ position: 'absolute', top: '38%', left: 0, right: 0, textAlign: 'center' }}>Nessun dato</Txt>}
      <DataTable T={T} caption={caption} rows={rows} columns={[{ key: 'label', label: 'Voce', render: r => r.label }, { key: 'value', label: valueLabel, align: 'right', render: r => format(r.value || 0) }]} />
    </div>
  );
}

// ─── Barre orizzontali con quota (dispositivi, località) ────────────────

export function HBars({ T, rows, format = compact, testId, caption, valueLabel = 'Valore' }) {
  const max = Math.max(...rows.map(r => r.value || 0), 0);
  const total = rows.reduce((s, r) => s + (r.value || 0), 0);
  const pct = (v) => (total > 0 ? new Intl.NumberFormat('it-IT', { style: 'percent', maximumFractionDigits: 0 }).format(v / total) : '—');
  return (
    <div data-testid={testId} role="list" aria-label={caption} style={{ display: 'grid', gap: 9 }}>
      {!rows.length || max === 0 ? <Txt T={T} size={12} color={T.ink3}>Nessun dato</Txt> : rows.map(r => (
        <div key={r.key} role="listitem" title={`${r.label}: ${format(r.value || 0)}`} style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', gap: '3px 10px', alignItems: 'center' }}>
          <Txt T={T} size={12} style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.label}</Txt>
          <Txt T={T} size={12} weight={600}>{format(r.value || 0)} <Txt T={T} size={11} color={T.ink3}>· {pct(r.value || 0)}</Txt></Txt>
          <span aria-hidden="true" style={{ gridColumn: '1 / -1', height: 6, borderRadius: 99, background: T.surfaceAlt, overflow: 'hidden' }}>
            <span style={{ display: 'block', height: '100%', width: `${max ? ((r.value || 0) / max) * 100 : 0}%`, background: r.key === 'other' ? T.lineStrong : T.accent, borderRadius: 99 }} />
          </span>
        </div>
      ))}
      <span style={srOnly}>{caption}. {valueLabel}.</span>
    </div>
  );
}

// ─── Ciambella con legenda (formati, dispositivi) ───────────────────────

export function Donut({ T, rows, format = compact, size = 132, testId, caption, centerLabel }) {
  const [hover, setHover] = useState(null);
  const colors = [T.accent, T.ink1, T.green, T.blue, T.coral, T.lineStrong];
  const total = rows.reduce((s, r) => s + (r.value || 0), 0);
  const r = size / 2 - 10, c = 2 * Math.PI * r;
  let acc = 0;
  const pct = (v) => (total > 0 ? new Intl.NumberFormat('it-IT', { style: 'percent', maximumFractionDigits: 0 }).format(v / total) : '—');
  const focus = hover != null ? rows[hover] : null;
  return (
    <div data-testid={testId} style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={caption} style={{ flex: 'none' }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={T.surfaceAlt} strokeWidth="16" />
        {total > 0 && rows.map((row, i) => {
          const len = ((row.value || 0) / total) * c;
          const seg = <circle key={row.key} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={colors[i % colors.length]} strokeWidth={hover === i ? 20 : 16}
            strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-acc} transform={`rotate(-90 ${size / 2} ${size / 2})`}
            onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} />;
          acc += len;
          return seg;
        })}
        <text x={size / 2} y={size / 2 - 2} textAnchor="middle" fontFamily={T.fontDisplay} fontSize="18" fontWeight="700" fill={T.ink1}>{focus ? pct(focus.value || 0) : format(total)}</text>
        <text x={size / 2} y={size / 2 + 15} textAnchor="middle" fontFamily={T.fontBody} fontSize="10" fill={T.ink3}>{focus ? focus.label : centerLabel}</text>
      </svg>
      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 6, flex: 1, minWidth: 140 }}>
        {rows.map((row, i) => (
          <li key={row.key} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span aria-hidden="true" style={{ width: 10, height: 10, borderRadius: 3, background: colors[i % colors.length], flex: 'none' }} />
            <Txt T={T} size={12} style={{ flex: 1 }}>{row.label}</Txt>
            <Txt T={T} size={12} weight={600}>{format(row.value || 0)}</Txt>
            <Txt T={T} size={11} color={T.ink3} style={{ width: 36, textAlign: 'right' }}>{pct(row.value || 0)}</Txt>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ─── Imbuto: visualizzazioni → clic → contatti ──────────────────────────

export function Funnel({ T, steps, format = compact, testId = 'adv-funnel' }) {
  const first = steps[0]?.value || 0;
  const rate = (v) => (v == null ? '—' : new Intl.NumberFormat('it-IT', { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(v));
  return (
    <ol data-testid={testId} style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 10 }}>
      {steps.map((s, i) => (
        <li key={s.key}>
          {i > 0 && <Txt T={T} size={11} color={T.ink3} style={{ display: 'block', margin: '-4px 0 4px 2px' }}>↓ {rate(s.rate)} del passaggio precedente</Txt>}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ flex: 1, minWidth: 0, height: 30, background: T.surfaceAlt, borderRadius: 8, overflow: 'hidden' }}>
              <div style={{ height: '100%', width: `${first ? Math.max(s.value ? 3 : 0, (s.value / first) * 100) : 0}%`, background: [T.accent, T.accentDeep, T.green][i] || T.ink1, borderRadius: 8 }} />
            </div>
            <div style={{ width: 130, flex: 'none' }}>
              <Txt T={T} size={13} weight={700} style={{ display: 'block' }}>{format(s.value)}</Txt>
              <Txt T={T} size={11} color={T.ink2}>{s.label}</Txt>
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}

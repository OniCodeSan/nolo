import { useState } from 'react';
import { Txt } from '../../../components/ui.jsx';
import { useWidth } from './useWidth.js';

// Mappa d'Italia in SVG senza servizi esterni: sagoma indicativa (poche
// decine di punti, non un confine ufficiale) e cerchi proporzionali per comune.
// points: [{ id, label, center: [lat, lng], value, tone: 'accent'|'alert'|'muted', title }]

const MAINLAND = [[43.78, 7.53], [44.1, 8.2], [44.42, 8.9], [44.1, 9.8], [43.55, 10.3], [42.95, 10.5], [42.4, 11.2], [41.75, 12.2], [41.2, 13.1], [40.9, 13.9], [40.6, 14.4], [40.25, 14.9], [40.0, 15.4], [39.8, 15.8], [39.0, 16.1], [38.6, 15.85], [38.0, 15.65], [37.95, 16.05], [38.45, 16.55], [38.9, 17.1], [39.4, 17.15], [40.0, 16.6], [40.45, 17.2], [40.2, 17.9], [39.8, 18.38], [40.35, 18.5], [40.65, 18.0], [41.12, 16.9], [41.45, 16.0], [41.9, 16.15], [41.95, 15.3], [42.45, 14.3], [43.0, 13.85], [43.62, 13.5], [44.05, 12.6], [44.5, 12.3], [45.0, 12.4], [45.45, 12.35], [45.65, 13.1], [45.6, 13.8], [46.0, 13.6], [46.5, 13.7], [46.65, 12.7], [47.05, 12.2], [46.9, 11.0], [46.6, 10.45], [46.5, 9.9], [46.3, 9.25], [46.45, 8.45], [45.95, 7.85], [45.85, 7.0], [45.3, 7.1], [44.85, 6.7], [44.4, 6.9], [44.1, 7.7]];
const SICILY = [[38.27, 15.65], [37.9, 15.3], [37.5, 15.1], [37.05, 15.3], [36.65, 15.08], [36.8, 14.5], [37.1, 13.9], [37.5, 12.6], [37.85, 12.45], [38.1, 12.8], [38.2, 13.35], [38.0, 14.0], [38.1, 14.8]];
const SARDINIA = [[41.25, 9.2], [40.95, 9.75], [40.5, 9.8], [39.9, 9.7], [39.2, 9.6], [39.0, 9.0], [38.9, 8.6], [39.1, 8.4], [39.6, 8.45], [40.2, 8.45], [40.6, 8.15], [40.9, 8.2], [41.1, 8.6]];

const BOUNDS = { latMin: 36.5, latMax: 47.2, lngMin: 6.5, lngMax: 18.7 };
const K = Math.cos((42 * Math.PI) / 180); // correzione della longitudine alla latitudine media

export function ItalyMap({ T, points = [], selected, onSelect, format = String, metricLabel = 'Valore', testId = 'adm-map', maxHeight = 520 }) {
  const [ref, width] = useWidth(420);
  const [hover, setHover] = useState(null);
  const w = Math.min(width, maxHeight * ((BOUNDS.lngMax - BOUNDS.lngMin) * K) / (BOUNDS.latMax - BOUNDS.latMin));
  const h = w * (BOUNDS.latMax - BOUNDS.latMin) / ((BOUNDS.lngMax - BOUNDS.lngMin) * K);
  const xy = ([lat, lng]) => [((lng - BOUNDS.lngMin) / (BOUNDS.lngMax - BOUNDS.lngMin)) * w, ((BOUNDS.latMax - lat) / (BOUNDS.latMax - BOUNDS.latMin)) * h];
  const path = (poly) => `M${poly.map(p => xy(p).map(n => n.toFixed(1)).join(',')).join('L')}Z`;
  const max = Math.max(1, ...points.map(p => p.value || 0));
  const radius = (v) => (v > 0 ? 3 + Math.sqrt(v / max) * 16 : 2.5);
  const color = { accent: T.accentDeep, alert: T.alert, muted: T.lineStrong, dark: T.ink1 };
  const focus = points.find(p => p.id === (hover ?? selected));
  const sorted = [...points].sort((a, b) => (b.value || 0) - (a.value || 0));

  return (
    <div ref={ref} data-testid={testId} style={{ position: 'relative' }}>
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`Mappa d’Italia: ${metricLabel} per comune`} style={{ display: 'block', margin: '0 auto' }}>
        {[MAINLAND, SICILY, SARDINIA].map((p, i) => <path key={i} d={path(p)} fill={T.surfaceAlt} stroke={T.lineStrong} strokeWidth="1" />)}
        {sorted.map(p => {
          const [x, y] = xy(p.center);
          const on = p.id === selected || p.id === hover;
          return (
            <circle key={p.id} cx={x} cy={y} r={radius(p.value || 0)} fill={color[p.tone] || color.accent} fillOpacity={on ? 0.95 : 0.55} stroke={on ? T.ink1 : '#fff'} strokeWidth={on ? 2 : 1}
              tabIndex={0} role="button" aria-label={`${p.label}: ${format(p.value || 0)}`} data-point={p.id}
              onMouseEnter={() => setHover(p.id)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(p.id)} onBlur={() => setHover(null)}
              onClick={() => onSelect?.(p.id)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect?.(p.id); } }}
              style={{ cursor: onSelect ? 'pointer' : 'default', outline: 'none' }} />
          );
        })}
      </svg>
      {focus && (
        <div role="status" style={{ position: 'absolute', top: 6, left: 6, background: T.ink1, color: '#fff', borderRadius: 8, padding: '6px 9px', fontFamily: T.fontBody, fontSize: 12, boxShadow: T.sh.raised, pointerEvents: 'none', maxWidth: 220 }}>
          <strong>{focus.label}</strong><br />{metricLabel}: {format(focus.value || 0)}{focus.title ? <><br />{focus.title}</> : null}
        </div>
      )}
      <Txt T={T} size={11} color={T.ink3} style={{ display: 'block', textAlign: 'center', marginTop: 4 }}>Sagoma indicativa · area dei cerchi proporzionale a «{metricLabel}»</Txt>
    </div>
  );
}

import { useState } from 'react';
import { Txt } from '../../../../components/ui.jsx';
import { TrendChart, BarChart, HBars, Donut, Funnel } from '../../charts/Charts.jsx';
import { formatDay, formatCount } from '../../services/campaignModel.js';
import { CHART_METRICS, fillSeries, hourBands, topPlaces, funnel } from '../analyticsModel.js';
import { Section, formatMetric } from './StatsBits.jsx';

const xLabel = (day, short) => formatDay(day, { year: false, weekday: !short });

export function MainChart({ T, report, period, defaultMetrics = ['impressions', 'clicks', 'contacts'], title = 'Andamento', hint }) {
  const [selected, setSelected] = useState(defaultMetrics);
  const toggle = (key) => setSelected(s => (s.includes(key) ? (s.length > 1 ? s.filter(k => k !== key) : s) : CHART_METRICS.map(m => m.key).filter(k => s.includes(k) || k === key)));
  const rows = fillSeries(report.series, period);
  const metrics = CHART_METRICS.filter(m => selected.includes(m.key)).map(m => ({ ...m, kind: m.key === 'spendCents' ? 'bar' : 'line' }));
  return (
    <Section T={T} title={title} hint={hint || 'Scegli le metriche da mostrare. Ogni metrica ha la sua scala.'} data-testid="adv-main-chart">
      <div role="group" aria-label="Metriche del grafico" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 14 }}>
        {CHART_METRICS.map(m => {
          const on = selected.includes(m.key);
          return (
            <button key={m.key} type="button" aria-pressed={on} onClick={() => toggle(m.key)} data-metric-toggle={m.key} style={{
              padding: '6px 12px', borderRadius: 999, cursor: 'pointer', fontFamily: T.fontBody, fontSize: 12, fontWeight: 600,
              background: on ? T.accentSoft : T.surface, color: T.ink1, border: `1px solid ${on ? T.accentDeep : T.line}`,
            }}>{on ? '✓ ' : ''}{m.label}</button>
          );
        })}
      </div>
      <TrendChart T={T} rows={rows} metrics={metrics} format={formatMetric} xLabel={xLabel} caption="Andamento giornaliero" />
    </Section>
  );
}

export function Breakdowns({ T, report, isDesktop }) {
  const b = report.breakdowns;
  const device = b.device.map(d => ({ key: d.key, label: d.label, value: d.impressions }));
  const places = topPlaces(b.places).map(p => ({ key: p.key, label: p.label, value: p.impressions }));
  const weekday = b.weekday.map(d => ({ key: d.key, label: d.label, value: d.impressions }));
  const hours = hourBands(b.hour).map(h => ({ key: h.key, label: h.label, value: h.impressions }));
  const grid = { display: 'grid', gridTemplateColumns: isDesktop ? 'repeat(2, minmax(0, 1fr))' : 'minmax(0, 1fr)', gap: 16 };
  const card = (title, hint, body, testId) => (
    <Section T={T} title={title} hint={hint} style={{ marginBottom: 0 }} data-testid={testId}>{body}</Section>
  );
  return (
    <div style={{ ...grid, marginBottom: 16 }}>
      {card('Visualizzazioni, clic e contatti', 'Quante visualizzazioni diventano clic e contatti', <Funnel T={T} steps={funnel(report.totals)} format={formatCount} />, 'adv-chart-funnel')}
      {card('Dispositivi', 'Visualizzazioni per tipo di dispositivo', <Donut T={T} rows={device} format={formatCount} centerLabel="visualizzazioni" caption="Visualizzazioni per dispositivo" />, 'adv-chart-device')}
      {card('Dove cercavano', 'Località cercata da chi ha visto l’annuncio', <HBars T={T} rows={places} format={formatCount} caption="Visualizzazioni per località cercata" valueLabel="Visualizzazioni" />, 'adv-chart-places')}
      {card('Giorni della settimana', 'Visualizzazioni per giorno', <BarChart T={T} rows={weekday} format={formatCount} caption="Visualizzazioni per giorno della settimana" valueLabel="Visualizzazioni" />, 'adv-chart-weekday')}
      <div style={{ gridColumn: isDesktop ? '1 / -1' : undefined }}>
        {card('Fasce orarie', 'Visualizzazioni per fascia oraria, ora italiana', <BarChart T={T} rows={hours} format={formatCount} caption="Visualizzazioni per fascia oraria" valueLabel="Visualizzazioni" />, 'adv-chart-hours')}
      </div>
      <Txt T={T} size={11} color={T.ink3} style={{ gridColumn: '1 / -1' }}>Le anteprime dell’annuncio non vengono conteggiate. I clic di contatto indicano che il pulsante è stato premuto, non che sia avvenuta una prenotazione.</Txt>
    </div>
  );
}

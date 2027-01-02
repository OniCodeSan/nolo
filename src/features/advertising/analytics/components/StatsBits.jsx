import { NavLink, useNavigate } from 'react-router-dom';
import { Icon } from '../../../../components/icons.jsx';
import { Badge, H, Txt } from '../../../../components/ui.jsx';
import { Button, Panel, advPath } from '../../components/CampaignBits.jsx';
import { FORMAT_INFO, STATUS_INFO, formatEuro, formatCount } from '../../services/campaignModel.js';
import { PERIOD_PRESETS, periodLabel, formatDelta, filterOptions } from '../analyticsModel.js';

export const statsPath = {
  overview: advPath.home,
  stats: `${advPath.home}/statistiche`,
  payments: `${advPath.home}/pagamenti`,
  campaign: (id) => `${advPath.home}/campagna/${encodeURIComponent(id)}/statistiche`,
};

export const formatMetric = (m, v) => (m.format === 'euro' ? formatEuro(Math.round(v || 0)) : formatCount(v || 0));

export function pagePad(isDesktop) {
  return { padding: isDesktop ? '28px 32px 40px' : '16px 14px 96px', maxWidth: 1180, width: '100%', minWidth: 0, boxSizing: 'border-box', margin: '0 auto' };
}

// Navigazione dell'area Pubblicità.
export function AdvTabs({ T }) {
  const tabs = [
    { to: statsPath.overview, label: 'Panoramica', end: true },
    { to: statsPath.stats, label: 'Statistiche' },
    { to: statsPath.payments, label: 'Pagamenti' },
  ];
  return (
    <nav aria-label="Sezioni della pubblicità" style={{ display: 'flex', gap: 6, overflowX: 'auto', margin: '0 0 20px', paddingBottom: 2 }}>
      {tabs.map(t => (
        <NavLink key={t.to} to={t.to} end={t.end} style={({ isActive }) => ({
          padding: '8px 14px', borderRadius: 999, whiteSpace: 'nowrap', textDecoration: 'none',
          background: isActive ? T.ink1 : T.surface, color: isActive ? '#fff' : T.ink1,
          border: `1px solid ${isActive ? T.ink1 : T.line}`, fontFamily: T.fontBody, fontSize: 13, fontWeight: isActive ? 600 : 500,
        })}>{t.label}</NavLink>
      ))}
    </nav>
  );
}

// Intestazione con la CTA principale. Su mobile la CTA resta fissa in basso.
export function AdvHeader({ T, isDesktop, title, subtitle, back, children }) {
  const navigate = useNavigate();
  return (
    <>
      {back && (
        <NavLink to={back.to} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: T.ink2, textDecoration: 'none', fontFamily: T.fontBody, fontSize: 13, fontWeight: 600, marginBottom: 10 }}>
          <Icon name="arrowLeft" size={15} T={T} />{back.label}
        </NavLink>
      )}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: isDesktop ? 'center' : 'flex-start', gap: 12, marginBottom: 16, flexDirection: isDesktop ? 'row' : 'column' }}>
        <div style={{ minWidth: 0 }}>
          <H T={T} as="h1" size={isDesktop ? 'h1' : 'h2'}>{title}</H>
          {subtitle && <Txt T={T} size={14} color={T.ink2} style={{ display: 'block', marginTop: 4 }}>{subtitle}</Txt>}
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          {children}
          {isDesktop && <Button T={T} variant="accent" size="md" icon="plus" onClick={() => navigate(advPath.create)} data-testid="adv-create">Crea sponsorizzazione</Button>}
        </div>
      </div>
      {!isDesktop && (
        <div style={{ position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 40, padding: '10px 14px calc(10px + env(safe-area-inset-bottom))', background: T.surface, borderTop: `1px solid ${T.line}`, boxShadow: T.sh.raised }}>
          <Button T={T} variant="accent" size="md" icon="plus" full onClick={() => navigate(advPath.create)} data-testid="adv-create">Crea sponsorizzazione</Button>
        </div>
      )}
    </>
  );
}

export function SimulatedBadge({ T, show }) {
  return show ? <Badge T={T} tone="alert" style={{ marginLeft: 4 }}>Dati simulati</Badge> : null;
}

export function Section({ T, title, hint, action, children, style, ...rest }) {
  return (
    <Panel T={T} {...rest} style={{ marginBottom: 16, ...style }}>
      {(title || action) && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, marginBottom: 14, flexWrap: 'wrap' }}>
          <div style={{ minWidth: 0 }}>
            {title && <H T={T} as="h2" size="h4">{title}</H>}
            {hint && <Txt T={T} size={12} color={T.ink3} style={{ display: 'block', marginTop: 2 }}>{hint}</Txt>}
          </div>
          {action}
        </div>
      )}
      {children}
    </Panel>
  );
}

// ─── Indicatori ──────────────────────────────────────────────────────────

const DELTA_COLORS = (T) => ({ success: T.ok, alert: T.alert, neutral: T.ink3 });

export function KpiCard({ T, kpi, compact }) {
  const color = DELTA_COLORS(T)[kpi.tone];
  const arrow = kpi.delta == null ? '' : kpi.delta > 0 ? '↑ ' : kpi.delta < 0 ? '↓ ' : '';
  return (
    <div data-testid="adv-kpi" data-key={kpi.key} title={kpi.hint} style={{ background: T.surface, border: `1px solid ${T.line}`, borderRadius: 14, padding: compact ? 12 : 14, minWidth: 0, boxShadow: T.sh.soft }}>
      <Txt T={T} size={11} weight={600} color={T.ink3} style={{ display: 'block', textTransform: 'uppercase', letterSpacing: '0.06em', lineHeight: 1.3, overflowWrap: 'anywhere' }}>{kpi.label}</Txt>
      <Txt T={T} size={compact ? 20 : 24} weight={700} style={{ display: 'block', marginTop: 4, fontFamily: T.fontDisplay, letterSpacing: '-0.01em' }} data-testid="adv-kpi-value">{kpi.text}</Txt>
      {!kpi.noDelta && (
        <Txt T={T} size={12} weight={600} color={color} style={{ display: 'block', marginTop: 2 }} data-testid="adv-kpi-delta" aria-label={kpi.delta == null ? 'Confronto non disponibile' : `${formatDelta(kpi.delta)} rispetto al periodo precedente`}>
          {kpi.delta == null ? '—' : `${arrow}${formatDelta(kpi.delta)}`}
          <Txt T={T} size={11} weight={400} color={T.ink3}> vs periodo prec.</Txt>
        </Txt>
      )}
      {!compact && <Txt T={T} size={11} color={T.ink3} style={{ display: 'block', marginTop: 4, lineHeight: 1.35 }}>{kpi.hint}</Txt>}
    </div>
  );
}

export function KpiGrid({ T, kpis, isDesktop, columns }) {
  return (
    <div data-testid="adv-kpis" style={{ display: 'grid', gridTemplateColumns: `repeat(${isDesktop ? columns || 4 : 2}, minmax(0, 1fr))`, gap: isDesktop ? 12 : 8 }}>
      {kpis.map(k => <KpiCard key={k.key} T={T} kpi={k} compact={!isDesktop} />)}
    </div>
  );
}

// ─── Periodo e filtri ────────────────────────────────────────────────────

const selectStyle = (T) => ({ height: 38, boxSizing: 'border-box', borderRadius: 10, border: `1px solid ${T.line}`, background: T.surface, color: T.ink1, fontFamily: T.fontBody, fontSize: 13, padding: '0 10px', minWidth: 0, maxWidth: '100%' });

export function PeriodPicker({ T, q, isDesktop }) {
  const s = selectStyle(T);
  return (
    <div data-testid="adv-period" style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
      <label style={{ display: 'flex', alignItems: 'center', gap: 8, flex: isDesktop ? 'none' : '1 1 100%' }}>
        <Txt T={T} size={12} weight={600} color={T.ink2}>Periodo</Txt>
        <select aria-label="Periodo" value={q.preset} onChange={(e) => q.update({ preset: e.target.value })} style={{ ...s, flex: 1 }}>
          {PERIOD_PRESETS.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
        </select>
      </label>
      {q.preset === 'custom' && (
        <>
          <input type="date" aria-label="Dal giorno" value={q.from} max={q.today} onChange={(e) => q.update({ from: e.target.value })} style={{ ...s, flex: isDesktop ? 'none' : 1 }} />
          <input type="date" aria-label="Al giorno" value={q.to} max={q.today} onChange={(e) => q.update({ to: e.target.value })} style={{ ...s, flex: isDesktop ? 'none' : 1 }} />
        </>
      )}
      {q.period.error
        ? <Txt T={T} size={12} color={T.alert} role="alert">{q.period.error}</Txt>
        : <Txt T={T} size={12} color={T.ink3} data-testid="adv-period-label">{periodLabel(q.period)} · confronto con {periodLabel(q.previous)}</Txt>}
    </div>
  );
}

export function FilterBar({ T, q, campaigns, cars, isDesktop }) {
  const o = filterOptions(campaigns, cars);
  const s = { ...selectStyle(T), width: '100%' };
  const fields = [
    { key: 'campaignId', label: 'Campagna', all: 'Tutte le campagne', options: o.campaigns },
    { key: 'carId', label: 'Veicolo', all: 'Tutti i veicoli', options: o.cars },
    { key: 'format', label: 'Formato', all: 'Tutti i formati', options: o.formats.map(f => ({ id: f, label: FORMAT_INFO[f]?.short || f })) },
    { key: 'areaId', label: 'Località', all: 'Tutte le località', options: o.areas },
    { key: 'status', label: 'Stato', all: 'Tutti gli stati', options: o.statuses.map(st => ({ id: st, label: STATUS_INFO[st]?.label || st })) },
  ];
  const grid = (
    <div style={{ display: 'grid', gridTemplateColumns: isDesktop ? 'repeat(5, minmax(0, 1fr))' : '1fr 1fr', gap: 8 }}>
      {fields.map(f => (
        <label key={f.key} style={{ display: 'grid', gap: 4, minWidth: 0 }}>
          <Txt T={T} size={11} weight={600} color={T.ink3}>{f.label}</Txt>
          <select aria-label={f.label} value={q.filters[f.key]} onChange={(e) => q.update({ [f.key]: e.target.value })} style={s}>
            <option value="">{f.all}</option>
            {f.options.map(x => <option key={x.id} value={x.id}>{x.label}</option>)}
          </select>
        </label>
      ))}
    </div>
  );
  return (
    <div data-testid="adv-filters" style={{ marginTop: 12 }}>
      {isDesktop ? grid : (
        <details open={q.activeFilters > 0}>
          <summary style={{ cursor: 'pointer', fontFamily: T.fontBody, fontSize: 13, fontWeight: 600, padding: '6px 0' }}>Filtri{q.activeFilters ? ` (${q.activeFilters})` : ''}</summary>
          <div style={{ marginTop: 8 }}>{grid}</div>
        </details>
      )}
      {q.activeFilters > 0 && (
        <button type="button" onClick={q.reset} style={{ all: 'unset', cursor: 'pointer', marginTop: 8, fontFamily: T.fontBody, fontSize: 12, fontWeight: 600, color: T.ink2, textDecoration: 'underline' }}>Azzera filtri</button>
      )}
    </div>
  );
}

export function EmptyStats({ T, title = 'Ancora nessun dato', children, action }) {
  return (
    <Panel T={T} data-testid="adv-stats-empty" style={{ textAlign: 'center', padding: 28 }}>
      <span style={{ width: 48, height: 48, borderRadius: '50%', background: T.accentSoft, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><Icon name="eye" size={22} T={T} /></span>
      <Txt T={T} size={16} weight={700} style={{ display: 'block', marginTop: 10 }}>{title}</Txt>
      <Txt T={T} size={13} color={T.ink2} style={{ display: 'block', marginTop: 6, lineHeight: 1.5, maxWidth: 460, marginInline: 'auto' }}>{children}</Txt>
      {action && <div style={{ marginTop: 14 }}>{action}</div>}
    </Panel>
  );
}

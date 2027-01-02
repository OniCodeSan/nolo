import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../../../../components/icons.jsx';
import { Badge, H, Txt } from '../../../../components/ui.jsx';
import { Panel, Notice } from '../../components/CampaignBits.jsx';
import { formatDelta } from '../../analytics/analyticsModel.js';
import { formatEuro, formatCount, STATUS_INFO, FORMAT_INFO } from '../../services/campaignModel.js';
import { VERIFICATION, ROLES } from '../adminModel.js';

// Mattoni dell'interfaccia "MoviQ Advertising": densa, da scrivania, con lo
// stesso design system del sito (token T, ui.jsx, Panel/Notice di ADV-04).

export const money = (c) => (Number.isFinite(c) ? formatEuro(c) : '—');
export const count = (n) => (Number.isFinite(n) ? formatCount(n) : '—');
export const pct = (v, digits = 1) => (Number.isFinite(v) ? new Intl.NumberFormat('it-IT', { style: 'percent', minimumFractionDigits: digits, maximumFractionDigits: digits }).format(v) : '—');
export const dateTime = (ts) => (ts ? new Intl.DateTimeFormat('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' }).format(new Date(ts)) : '—');
export const dateOnly = (d) => (d ? new Intl.DateTimeFormat('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${String(d).slice(0, 10)}T00:00:00Z`)) : '—');

export const srOnly = { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' };

export const controlStyle = (T, extra) => ({ height: 34, boxSizing: 'border-box', borderRadius: 8, border: `1px solid ${T.line}`, background: T.surface, color: T.ink1, fontFamily: T.fontBody, fontSize: 13, padding: '0 10px', minWidth: 0, maxWidth: '100%', ...extra });

export function AdminPage({ T, isDesktop, title, subtitle, actions, children, testId }) {
  return (
    <div data-testid={testId} style={{ padding: isDesktop ? '22px 26px 40px' : '14px 12px 60px', minWidth: 0, boxSizing: 'border-box' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: isDesktop ? 'flex-end' : 'flex-start', gap: 12, marginBottom: 16, flexDirection: isDesktop ? 'row' : 'column' }}>
        <div style={{ minWidth: 0 }}>
          <H T={T} as="h1" size={isDesktop ? 'h2' : 'h3'}>{title}</H>
          {subtitle && <Txt T={T} size={13} color={T.ink2} style={{ display: 'block', marginTop: 4, lineHeight: 1.45, maxWidth: 760 }}>{subtitle}</Txt>}
        </div>
        {actions && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>{actions}</div>}
      </div>
      {children}
    </div>
  );
}

export function Card({ T, title, hint, action, children, style, testId, dense = true }) {
  return (
    <Panel T={T} data-testid={testId} style={{ padding: dense ? 14 : 18, marginBottom: 14, minWidth: 0, ...style }}>
      {(title || action) && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, marginBottom: 12, flexWrap: 'wrap' }}>
          <div style={{ minWidth: 0 }}>
            {title && <H T={T} as="h2" size="h4" style={{ fontSize: 15 }}>{title}</H>}
            {hint && <Txt T={T} size={12} color={T.ink3} style={{ display: 'block', marginTop: 2, lineHeight: 1.4 }}>{hint}</Txt>}
          </div>
          {action}
        </div>
      )}
      {children}
    </Panel>
  );
}

const TONE = (T) => ({ success: T.ok, alert: T.alert, neutral: T.ink3 });

// Indicatore compatto. value già formattato; delta facoltativo (numero o null).
export function Tile({ T, label, value, hint, delta, tone = 'neutral', testKey, emphasis, note }) {
  const arrow = delta == null ? '' : delta > 0 ? '↑ ' : delta < 0 ? '↓ ' : '';
  return (
    <div data-testid="adm-tile" data-key={testKey} title={hint} style={{ background: emphasis ? T.accentSoft : T.surface, border: `1px solid ${T.line}`, borderRadius: 12, padding: '10px 12px', minWidth: 0 }}>
      <Txt T={T} size={11} weight={600} color={T.ink3} style={{ display: 'block', letterSpacing: '0.02em', lineHeight: 1.3 }}>{label}</Txt>
      <Txt T={T} size={19} weight={700} data-testid="adm-tile-value" style={{ display: 'block', marginTop: 3, fontFamily: T.fontDisplay, letterSpacing: '-0.01em', overflowWrap: 'anywhere' }}>{value}</Txt>
      {delta !== undefined && (
        <Txt T={T} size={11} weight={600} color={TONE(T)[tone]} style={{ display: 'block', marginTop: 1 }}>
          {delta == null ? '—' : `${arrow}${formatDelta(delta)}`}<Txt T={T} size={11} weight={400} color={T.ink3}> vs prec.</Txt>
        </Txt>
      )}
      {note && <Txt T={T} size={11} color={T.ink3} style={{ display: 'block', marginTop: 2, lineHeight: 1.35 }}>{note}</Txt>}
    </div>
  );
}

export function TileGrid({ T, isDesktop, columns = 4, children, testId }) {
  return <div data-testid={testId} style={{ display: 'grid', gridTemplateColumns: `repeat(${isDesktop ? columns : 2}, minmax(0, 1fr))`, gap: 8 }}>{children}</div>;
}

export function RoleBadge({ T, role }) {
  return <Badge T={T} tone={role === 'superadmin' ? 'dark' : 'neutral'}>{ROLES[role]?.label || 'Nessun ruolo'}</Badge>;
}

export const StatusPill = ({ T, status }) => <Badge T={T} tone={STATUS_INFO[status]?.tone || 'neutral'}>{STATUS_INFO[status]?.short || STATUS_INFO[status]?.label || status}</Badge>;
export const FormatLabel = ({ format }) => FORMAT_INFO[format]?.label || '—';
export const VerificationPill = ({ T, value }) => <Badge T={T} tone={VERIFICATION[value]?.tone || 'neutral'}>{VERIFICATION[value]?.label || '—'}</Badge>;

export const PAYMENT_LABEL = { none: 'Non pagata', pending: 'In attesa', paid: 'Pagata', failed: 'Non riuscito', refunded: 'Rimborsata' };

// Sezione non disponibile per il ruolo: nessuna chiamata ai dati.
export function ReservedNotice({ T, isDesktop }) {
  return (
    <AdminPage T={T} isDesktop={isDesktop} title="Riservato al Super Admin" testId="adm-reserved">
      <Notice T={T} tone="accent" icon="settings" title="Questa sezione contiene dati economici interni">
        Quote Google, margini, contabilità, configurazione e registro sono visibili solo al Super Admin. Il permesso è assegnato dal server e non può essere richiesto da qui.
      </Notice>
      <div style={{ marginTop: 12 }}><Link to="/admin/adv" style={{ fontFamily: T.fontBody, fontSize: 13, color: T.ink1 }}>Torna alla panoramica</Link></div>
    </AdminPage>
  );
}

export function Chips({ T, options, value, onChange, label, testId }) {
  return (
    <div role="group" aria-label={label} data-testid={testId} style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
      {options.map(o => {
        const on = value === o.id;
        return (
          <button key={o.id} type="button" aria-pressed={on} onClick={() => onChange(o.id)} style={{
            height: 30, padding: '0 11px', borderRadius: 999, cursor: 'pointer', fontFamily: T.fontBody, fontSize: 12, fontWeight: on ? 700 : 500,
            background: on ? T.ink1 : T.surface, color: on ? '#fff' : T.ink1, border: `1px solid ${on ? T.ink1 : T.line}`,
          }}>{o.label}{o.count != null && <span style={{ opacity: 0.7, marginLeft: 5 }}>{o.count}</span>}</button>
        );
      })}
    </div>
  );
}

export function SelectFilter({ T, label, value, onChange, options, width = 170 }) {
  return (
    <label style={{ display: 'inline-flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
      <Txt T={T} size={11} weight={600} color={T.ink3}>{label}</Txt>
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} style={controlStyle(T, { width })}>
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
}

// Filtri che restano impostati tornando sulla pagina (sessione del browser).
export function usePersistentState(key, initial) {
  const storageKey = `moviq.adv.admin.${key}`;
  const [value, setValue] = useState(() => {
    try { const v = JSON.parse(sessionStorage.getItem(storageKey)); return v && typeof v === 'object' && !Array.isArray(v) && typeof initial === 'object' ? { ...initial, ...v } : v ?? initial; } catch { return initial; }
  });
  useEffect(() => { try { sessionStorage.setItem(storageKey, JSON.stringify(value)); } catch { /* quota */ } }, [storageKey, value]);
  return [value, setValue];
}

export function Dl({ T, items, columns = 2 }) {
  return (
    <dl style={{ display: 'grid', gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, gap: '8px 14px', margin: 0 }}>
      {items.filter(Boolean).map(([k, v]) => (
        <div key={k} style={{ minWidth: 0 }}>
          <dt style={{ fontFamily: T.fontBody, fontSize: 11, fontWeight: 600, color: T.ink3 }}>{k}</dt>
          <dd style={{ margin: '2px 0 0', fontFamily: T.fontBody, fontSize: 13, color: T.ink1, overflowWrap: 'anywhere' }}>{v ?? '—'}</dd>
        </div>
      ))}
    </dl>
  );
}

export function SmallButton({ T, children, onClick, tone = 'neutral', disabled, icon, type = 'button', testId, ...rest }) {
  const c = { neutral: [T.surface, T.ink1, T.line], dark: [T.ink1, '#fff', T.ink1], success: [T.ok, '#fff', T.ok], alert: [T.alert, '#fff', T.alert], accent: [T.accent, T.ink1, T.accent] }[tone];
  return (
    <button type={type} data-testid={testId} onClick={onClick} disabled={disabled} {...rest} style={{
      height: 34, padding: '0 12px', borderRadius: 8, border: `1px solid ${c[2]}`, background: c[0], color: c[1], cursor: disabled ? 'not-allowed' : 'pointer',
      opacity: disabled ? 0.5 : 1, fontFamily: T.fontBody, fontSize: 13, fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap', ...rest.style,
    }}>{icon && <Icon name={icon} size={14} color={c[1]} T={T} />}{children}</button>
  );
}

export function Glossary({ T, items, testId = 'adm-glossary' }) {
  return (
    <details data-testid={testId} style={{ marginTop: 10 }}>
      <summary style={{ cursor: 'pointer', fontFamily: T.fontBody, fontSize: 12, fontWeight: 600, color: T.ink2 }}>Cosa significano questi numeri</summary>
      <dl style={{ margin: '8px 0 0', display: 'grid', gap: 6 }}>
        {items.map(([k, v]) => (
          <div key={k}><dt style={{ display: 'inline', fontFamily: T.fontBody, fontSize: 12, fontWeight: 700 }}>{k}: </dt><dd style={{ display: 'inline', margin: 0, fontFamily: T.fontBody, fontSize: 12, color: T.ink2 }}>{v}</dd></div>
        ))}
      </dl>
    </details>
  );
}

// Pannello laterale (desktop) o a schermo intero (mobile) per i dettagli.
export function Drawer({ T, open, title, onClose, children, isDesktop, testId = 'adm-drawer' }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const prev = document.activeElement;
    ref.current?.focus();
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); prev?.focus?.(); };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 250, display: 'flex', justifyContent: 'flex-end', background: 'rgba(21,17,10,0.35)' }} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} data-testid={testId} style={{ width: isDesktop ? 560 : '100%', maxWidth: '100%', height: '100%', overflowY: 'auto', background: T.bg, boxShadow: T.sh.deep, outline: 'none', boxSizing: 'border-box' }}>
        <div style={{ position: 'sticky', top: 0, zIndex: 1, display: 'flex', alignItems: 'center', gap: 10, padding: '12px 16px', background: T.surface, borderBottom: `1px solid ${T.line}` }}>
          <H T={T} as="h2" size="h4" style={{ flex: 1, minWidth: 0, fontSize: 15 }}>{title}</H>
          <button type="button" onClick={onClose} aria-label="Chiudi" style={{ width: 32, height: 32, borderRadius: 999, border: `1px solid ${T.line}`, background: T.surface, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><Icon name="x" size={15} T={T} /></button>
        </div>
        <div style={{ padding: 16 }}>{children}</div>
      </div>
    </div>
  );
}

export function LevelBadge({ T, level, levels }) {
  const l = levels[level];
  return <Badge T={T} tone={l?.tone || 'neutral'}>{l?.label || level}</Badge>;
}

// Quota Google personalizzata o ereditata.
export function RateCell({ T, rate }) {
  if (!rate) return '—';
  const p = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 2 }).format(rate.bps / 100);
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }} data-rate={rate.bps} data-custom={rate.custom ? 'true' : 'false'}>
      <strong style={{ fontFamily: T.fontBody, fontSize: 13 }}>{p}%</strong>
      <Txt T={T} size={11} color={rate.custom ? T.ink1 : T.ink3} style={{ padding: '1px 6px', borderRadius: 6, background: rate.custom ? T.accentSoft : T.surfaceAlt }}>{rate.custom ? 'personalizzata' : rate.level === 'global' ? 'globale' : `da ${rate.from}`}</Txt>
    </span>
  );
}

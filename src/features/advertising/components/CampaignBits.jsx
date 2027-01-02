import { Link } from 'react-router-dom';
import { Icon, CarRender } from '../../../components/icons.jsx';
import { Badge, Button as UIButton, H, Txt } from '../../../components/ui.jsx';
import {
  STATUS_INFO, FORMAT_INFO, campaignActions, campaignPeriod, daysLeft, formatEuro, formatPeriod,
  formatCount, formatCtr, ctr, daysLabel, romeToday,
} from '../services/campaignModel.js';

// Button di ui.jsx non distingue lo stato disabilitato: qui sì, senza toccare il componente condiviso.
export function Button({ disabled, style, ...props }) {
  return <UIButton {...props} disabled={disabled} style={disabled ? { opacity: 0.45, cursor: 'not-allowed', ...style } : style} />;
}

export const ADV_BASE = '/noleggia/adv';
export const advPath = {
  home: ADV_BASE,
  create: `${ADV_BASE}/nuova`,
  view: (id) => `${ADV_BASE}/campagna/${encodeURIComponent(id)}`,
  edit: (id, step) => `${ADV_BASE}/campagna/${encodeURIComponent(id)}/modifica${step != null ? `?passo=${step + 1}` : ''}`,
};

export function StatusBadge({ T, status, short }) {
  const s = STATUS_INFO[status] || STATUS_INFO.draft;
  return <Badge T={T} tone={s.tone}>{short && s.short ? s.short : s.label}</Badge>;
}

export function Panel({ T, children, style, ...rest }) {
  return (
    <div {...rest} style={{ background: T.surface, border: `1px solid ${T.line}`, borderRadius: 14, padding: 18, boxShadow: T.sh.soft, ...style }}>
      {children}
    </div>
  );
}

export function Stat({ T, label, value, hint, compact }) {
  return (
    <div style={{ minWidth: 0 }}>
      <Txt T={T} size={compact ? 11 : 11} weight={600} color={T.ink3} style={compact
        ? { display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }
        : { display: 'block', textTransform: 'uppercase', letterSpacing: '0.08em', overflowWrap: 'anywhere' }}>{label}</Txt>
      <Txt T={T} size={compact ? 17 : 20} weight={700} style={{ display: 'block', marginTop: 4, fontFamily: T.fontDisplay, letterSpacing: '-0.01em' }}>{value}</Txt>
      {hint && <Txt T={T} size={11} color={T.ink3} style={{ display: 'block', marginTop: 2 }}>{hint}</Txt>}
    </div>
  );
}

export function Notice({ T, tone = 'info', icon, title, children, action, style, ...rest }) {
  const colors = {
    info: { bg: T.surfaceAlt, fg: T.ink1, bd: T.line },
    accent: { bg: T.accentSoft, fg: T.ink1, bd: 'transparent' },
    alert: { bg: T.coralSoft, fg: T.alert, bd: 'transparent' },
    success: { bg: T.greenSoft, fg: T.ok, bd: 'transparent' },
  }[tone];
  return (
    <div {...rest} role={tone === 'alert' ? 'alert' : undefined} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '12px 14px', borderRadius: 12, background: colors.bg, border: `1px solid ${colors.bd}`, ...style }}>
      {icon && <span style={{ flex: 'none', marginTop: 1 }}><Icon name={icon} size={16} color={colors.fg} T={T} /></span>}
      <div style={{ flex: 1, minWidth: 0 }}>
        {title && <Txt T={T} size={13} weight={700} color={colors.fg} style={{ display: 'block', marginBottom: 2 }}>{title}</Txt>}
        <Txt T={T} size={13} color={tone === 'alert' ? colors.fg : T.ink2} style={{ display: 'block', lineHeight: 1.5 }}>{children}</Txt>
        {action && <div style={{ marginTop: 8 }}>{action}</div>}
      </div>
    </div>
  );
}

export function ErrorState({ T, error, onRetry }) {
  return (
    <Panel T={T} style={{ textAlign: 'center', padding: 28 }}>
      <Txt T={T} size={15} weight={600} style={{ display: 'block' }}>Non è stato possibile caricare i dati.</Txt>
      <Txt T={T} size={13} color={T.ink2} style={{ display: 'block', margin: '6px 0 14px' }}>{error?.message || 'Riprova tra poco.'}</Txt>
      {onRetry && <Button T={T} variant="outline" size="sm" icon="arrowRight" onClick={onRetry}>Riprova</Button>}
    </Panel>
  );
}

export function LoadingState({ T, label = 'Caricamento…' }) {
  return (
    <div role="status" aria-live="polite" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <span className="moviq-skel" style={{ height: 90, borderRadius: 14 }} />
      <span className="moviq-skel" style={{ height: 160, borderRadius: 14 }} />
      <span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>{label}</span>
    </div>
  );
}

export function UnavailableState({ T }) {
  return (
    <Panel T={T} style={{ padding: 28 }}>
      <H T={T} as="h2" size="h3">La pubblicità arriva presto</H>
      <Txt T={T} size={14} color={T.ink2} style={{ display: 'block', marginTop: 8, lineHeight: 1.55 }}>
        Stiamo preparando le sponsorizzazioni su MoviQ. Nel frattempo la tua flotta resta visibile gratuitamente nei risultati.
      </Txt>
    </Panel>
  );
}

// Miniatura: grafica, prima auto o logo, mai un'immagine di repertorio.
export function CampaignThumb({ T, campaign, cars = [], brand, size = 64 }) {
  const box = { width: size, height: size, flex: 'none', borderRadius: 12, overflow: 'hidden', background: T.surfaceAlt, border: `1px solid ${T.line}`, display: 'flex', alignItems: 'center', justifyContent: 'center' };
  if (campaign.format === 'display' && campaign.creative.imageUrl) {
    return <div style={box}><img src={campaign.creative.imageUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /></div>;
  }
  const car = cars.find(c => c.id === campaign.carIds[0]);
  if (car) {
    const img = car.images?.[0];
    return <div style={box}>{img ? <img src={img.url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <CarRender T={T} variant={car.variant} tone={car.tone} />}</div>;
  }
  if (campaign.format === 'brand' && brand?.logoUrl) return <div style={box}><img src={brand.logoUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /></div>;
  return <div style={box} aria-hidden="true"><Icon name={FORMAT_INFO[campaign.format]?.icon || 'sparkle'} size={Math.round(size * 0.38)} color={T.ink3} T={T} /></div>;
}

export function periodText(c) {
  const p = campaignPeriod(c);
  if (p.start) return formatPeriod(p.start, p.days);
  return p.days ? `${daysLabel(p.days)} dall’approvazione` : 'Date da scegliere';
}

// Voce dell'elenco campagne. Le azioni economiche non esistono: solo visualizza,
// modifica bozza, duplica, pausa e ripresa, elimina bozza.
export function CampaignCard({ T, campaign: c, cars, brand, isDesktop, busy, onAction }) {
  const actions = campaignActions(c);
  const left = daysLeft(c);
  const stats = c.stats;
  const showStats = ['active', 'paused', 'suspended', 'ended', 'scheduled'].includes(c.status);
  return (
    <article data-testid="adv-campaign" data-status={c.status} aria-labelledby={`adv-c-${c.id}`} style={{
      background: T.surface, border: `1px solid ${T.line}`, borderRadius: 14, padding: 14, boxShadow: T.sh.soft,
      display: 'flex', flexDirection: 'column', gap: 12,
    }}>
      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
        <CampaignThumb T={T} campaign={c} cars={cars} brand={brand} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <StatusBadge T={T} status={c.status} short={!isDesktop} />
            <Txt T={T} size={11} color={T.ink3}>{FORMAT_INFO[c.format]?.short || 'Formato da scegliere'}</Txt>
          </div>
          <Link id={`adv-c-${c.id}`} to={advPath.view(c.id)} style={{ display: 'block', marginTop: 4, color: T.ink1, textDecoration: 'none' }}>
            <Txt T={T} size={15} weight={700} style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.name || 'Campagna senza nome'}</Txt>
          </Link>
          <Txt T={T} size={12} color={T.ink2} style={{ display: 'block', marginTop: 2 }}>
            {periodText(c)}{c.totalCents ? ` · ${formatEuro(c.totalCents)} in totale` : ''}{left != null ? ` · ${left === 0 ? 'ultimo giorno' : `${daysLabel(left)} rimanenti`}` : ''}
          </Txt>
          {c.status === 'draft' && c.review?.reason && <Txt T={T} size={12} color={T.alert} style={{ display: 'block', marginTop: 4 }}>Da correggere: {c.review.reason}</Txt>}
        </div>
      </div>
      {showStats && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8, padding: '10px 12px', background: T.bg, borderRadius: 10 }}>
          <Stat T={T} compact label="Visualizzazioni" value={formatCount(stats?.impressions ?? 0)} />
          <Stat T={T} compact label="Clic" value={formatCount(stats?.clicks ?? 0)} />
          <Stat T={T} compact label="CTR" value={formatCtr(ctr(stats?.impressions ?? 0, stats?.clicks ?? 0))} />
        </div>
      )}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <Button T={T} variant="ghost" size="sm" onClick={() => onAction('view', c)}>Visualizza</Button>
        {actions.has('edit') && <Button T={T} variant="outline" size="sm" icon="edit" onClick={() => onAction('edit', c)}>Modifica bozza</Button>}
        {actions.has('pause') && <Button T={T} variant="outline" size="sm" disabled={busy} onClick={() => onAction('pause', c)}>Metti in pausa</Button>}
        {actions.has('resume') && <Button T={T} variant="outline" size="sm" disabled={busy} onClick={() => onAction('resume', c)}>Riprendi</Button>}
        {actions.has('duplicate') && <Button T={T} variant="ghost" size="sm" disabled={busy} onClick={() => onAction('duplicate', c)}>Duplica</Button>}
        {actions.has('recreate') && <Button T={T} variant="outline" size="sm" icon="plus" disabled={busy} onClick={() => onAction('duplicate', c)}>Crea una nuova da questa</Button>}
        {actions.has('delete') && <Button T={T} variant="ghost" size="sm" disabled={busy} onClick={() => onAction('delete', c)} style={{ color: T.alert }}>Elimina bozza</Button>}
      </div>
    </article>
  );
}

export const todayRome = romeToday;

import { useMemo, useState } from 'react';
import { Link, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { Icon } from '../../../components/icons.jsx';
import { Badge, H, Txt } from '../../../components/ui.jsx';
import { ConfirmDialog } from '../../../components/ConfirmDialog.jsx';
import { T as THEME } from '../../../theme/tokens.js';
import {
  FORMAT_INFO, buildAd, campaignActions, campaignPeriod, daysLeft, lastDay, formatDay, formatEuro, formatCount, formatCtr, ctr, daysLabel,
} from '../services/campaignModel.js';
import { useAdvertiser, useCampaign } from '../hooks/useAdvData.js';
import { useCampaignActions } from '../hooks/useCampaignActions.js';
import { AdPreview } from '../components/AdPreview.jsx';
import { CampaignRecap } from '../components/StepSummary.jsx';
import { Button, Panel, Notice, Stat, ErrorState, LoadingState, UnavailableState, StatusBadge, CampaignThumb, advPath } from '../components/CampaignBits.jsx';
import '../i18n.js';

// /noleggia/adv/campagna/:id. Nessuna modifica economica dopo l'invio, nessun
// rinnovo automatico, nessun calcolo di rimborsi o estensioni.

function StatusNotice({ T, c, config }) {
  const p = campaignPeriod(c);
  const end = p.start && p.days ? lastDay(p.start, p.days) : null;
  const left = daysLeft(c);
  const link = (to, label) => <Link to={to} style={{ fontFamily: T.fontBody, fontSize: 13, fontWeight: 700, color: T.ink1 }}>{label}</Link>;
  switch (c.status) {
    case 'draft':
      return c.review?.reason
        ? <Notice T={T} tone="alert" icon="x" title="L’annuncio non è stato approvato" action={link(advPath.edit(c.id), 'Correggi la bozza')}>{c.review.reason}</Notice>
        : <Notice T={T} icon="edit" title="Bozza non ancora inviata" action={link(advPath.edit(c.id), 'Continua a modificare')}>Completa i passaggi e inviala per l’approvazione.</Notice>;
    case 'review':
      return <Notice T={T} tone="accent" icon="eye" title="In revisione">Controlliamo l’annuncio prima di pubblicarlo. Ti chiederemo il pagamento solo dopo l’approvazione.</Notice>;
    case 'approved':
      return (
        <Notice T={T} tone="accent" icon="creditCard" title="Approvata, in attesa di pagamento" data-testid="adv-payment">
          Per attivare la campagna serve il pagamento di {formatEuro(c.totalCents)} per l’intero periodo.
          <span style={{ display: 'flex', gap: 10, alignItems: 'center', marginTop: 10, flexWrap: 'wrap' }}>
            <Button T={T} variant="outline" size="sm" icon="creditCard" disabled aria-disabled="true" style={{ opacity: 0.55, cursor: 'not-allowed' }}>Paga {formatEuro(c.totalCents)}</Button>
            <Txt T={T} size={12} color={T.ink2}>{config?.paymentsEnabled ? 'Pagamento in preparazione.' : 'Il pagamento online sarà disponibile a breve.'}</Txt>
          </span>
        </Notice>
      );
    case 'scheduled':
      return <Notice T={T} tone="success" icon="calendar" title="Pagata e programmata">{p.start ? `Parte il ${formatDay(p.start)} e termina il ${formatDay(end)}.` : 'Partirà al primo giorno disponibile.'}</Notice>;
    case 'active':
      return <Notice T={T} tone="success" icon="bolt" title="Attiva">{end ? `Visibile fino al ${formatDay(end)}${left != null ? ` · ${left === 0 ? 'ultimo giorno' : `${daysLabel(left)} rimanenti`}` : ''}.` : 'Visibile nella zona scelta.'}</Notice>;
    case 'paused':
      return <Notice T={T} icon="eye" title="In pausa">{end ? `Puoi riprenderla fino al ${formatDay(end)}. ` : ''}La pausa non allunga il periodo acquistato.</Notice>;
    case 'suspended':
      return <Notice T={T} tone="alert" icon="x" title="Sospesa da MoviQ">{c.suspension?.reason || 'La campagna è stata sospesa.'} Per chiarimenti contatta l’assistenza.</Notice>;
    case 'ended':
      return <Notice T={T} icon="check" title="Terminata">{end ? `Si è conclusa il ${formatDay(end)}.` : 'Il periodo acquistato è concluso.'} Puoi creare una nuova campagna partendo da questa.</Notice>;
    default:
      return null;
  }
}

function Detail({ T, c: initial, data, isDesktop, hostId }) {
  const [c, setC] = useState(initial);
  const [device, setDevice] = useState(isDesktop ? 'desktop' : 'mobile');
  const { brand, cars, config } = data;
  const ad = useMemo(() => (c.format ? buildAd(c, { brand, cars }) : null), [c, brand, cars]);
  const navigate = useNavigate();
  const actions = useCampaignActions(hostId, { onChanged: setC, onDeleted: () => navigate(advPath.home) });
  const allowed = campaignActions(c);
  const stats = c.stats;
  const showStats = ['scheduled', 'active', 'paused', 'suspended', 'ended'].includes(c.status);
  const busy = actions.busyId === c.id;

  return (
    <div style={{ padding: isDesktop ? '28px 32px 40px' : '16px 14px 40px', maxWidth: 1180, width: '100%', boxSizing: 'border-box', margin: '0 auto' }}>
      <Link to={advPath.home} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontFamily: T.fontBody, fontSize: 13, fontWeight: 600, color: T.ink2, textDecoration: 'none' }}>
        <Icon name="arrowLeft" size={14} T={T} /> Pubblicità
      </Link>
      <div style={{ display: 'flex', gap: 14, alignItems: 'center', margin: '10px 0 16px' }}>
        <CampaignThumb T={T} campaign={c} cars={cars} brand={brand} size={isDesktop ? 72 : 56} />
        <div style={{ minWidth: 0 }}>
          <H T={T} as="h1" size={isDesktop ? 'h2' : 'h3'} style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.name || 'Campagna senza nome'}</H>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 6, flexWrap: 'wrap' }}>
            <StatusBadge T={T} status={c.status} />
            <Txt T={T} size={12} color={T.ink3}>{FORMAT_INFO[c.format]?.label || 'Formato da scegliere'}</Txt>
          </div>
        </div>
      </div>
      <StatusNotice T={T} c={c} config={config} />
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', margin: '14px 0 20px' }}>
        {allowed.has('edit') && <Link to={advPath.edit(c.id)} style={{ textDecoration: 'none' }}><Button T={T} variant="primary" size="sm" icon="edit">Modifica bozza</Button></Link>}
        {allowed.has('pause') && <Button T={T} variant="outline" size="sm" disabled={busy} onClick={() => actions.onAction('pause', c)}>Metti in pausa</Button>}
        {allowed.has('resume') && <Button T={T} variant="primary" size="sm" disabled={busy} onClick={() => actions.onAction('resume', c)}>Riprendi</Button>}
        {allowed.has('duplicate') && <Button T={T} variant="outline" size="sm" disabled={busy} onClick={() => actions.onAction('duplicate', c)}>Duplica</Button>}
        {allowed.has('recreate') && <Button T={T} variant="accent" size="sm" icon="plus" disabled={busy} onClick={() => actions.onAction('duplicate', c)}>Crea una nuova da questa</Button>}
        {allowed.has('delete') && <Button T={T} variant="ghost" size="sm" disabled={busy} onClick={() => actions.onAction('delete', c)} style={{ color: T.alert }}>Elimina bozza</Button>}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: isDesktop ? 'minmax(0, 1fr) minmax(360px, 440px)' : 'minmax(0, 1fr)', gap: 20, alignItems: 'start' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {showStats && (
            <Panel T={T} data-testid="adv-stats">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <H T={T} as="h2" size="h4">Risultati</H>
                {stats?.simulated && <Badge T={T} tone="alert">Dati simulati</Badge>}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 12 }}>
                <Stat T={T} compact={!isDesktop} label="Visualizzazioni" value={formatCount(stats?.impressions ?? 0)} />
                <Stat T={T} compact={!isDesktop} label="Clic" value={formatCount(stats?.clicks ?? 0)} />
                <Stat T={T} compact={!isDesktop} label="CTR" value={formatCtr(ctr(stats?.impressions ?? 0, stats?.clicks ?? 0))} />
              </div>
            </Panel>
          )}
          <Panel T={T}>
            <H T={T} as="h2" size="h4" style={{ display: 'block', marginBottom: 4 }}>Dettagli</H>
            <CampaignRecap T={T} campaign={c} cars={cars} brand={brand} readOnly />
          </Panel>
        </div>
        <Panel T={T}>
          <H T={T} as="h2" size="h4" style={{ display: 'block', marginBottom: 12 }}>Annuncio</H>
          <AdPreview T={T} ad={ad} device={device} onDevice={setDevice} placeLabel={c.area?.label} />
        </Panel>
      </div>
      <ConfirmDialog T={T} open={!!actions.confirmDelete} tone="danger" title="Eliminare la bozza?"
        body={`«${c.name || 'Bozza'}» verrà eliminata. Non è possibile annullare.`} confirmLabel="Elimina" cancelLabel="Annulla"
        busy={busy} onConfirm={actions.confirmDeleteNow} onClose={actions.cancelDelete} />
    </div>
  );
}

export function CampaignDetail({ T: TProp }) {
  const T = TProp || THEME;
  const { host, isDesktop } = useOutletContext();
  const { id } = useParams();
  const data = useAdvertiser(host.id);
  const campaign = useCampaign(host.id, id);
  const pad = { padding: isDesktop ? '28px 32px' : '16px 14px' };
  if (data.loading || campaign.loading) return <div style={pad}><LoadingState T={T} /></div>;
  if (data.data?.unavailable) return <div style={pad}><UnavailableState T={T} /></div>;
  if (data.error || campaign.error) {
    const notFound = campaign.error?.code === 'NOT_FOUND';
    return (
      <div style={pad}>
        {notFound
          ? <Notice T={T} tone="alert" icon="x" title="Campagna non trovata" action={<Link to={advPath.home} style={{ fontFamily: T.fontBody, fontSize: 13, fontWeight: 700, color: T.ink1 }}>Torna a Pubblicità</Link>}>Potrebbe essere stata eliminata.</Notice>
          : <ErrorState T={T} error={data.error || campaign.error} onRetry={() => { data.reload(); campaign.reload(); }} />}
      </div>
    );
  }
  return <Detail key={campaign.data.id + campaign.data.revision} T={T} c={campaign.data} data={data.data} isDesktop={isDesktop} hostId={host.id} />;
}

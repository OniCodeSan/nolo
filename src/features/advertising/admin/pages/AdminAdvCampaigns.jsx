import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Badge, Txt } from '../../../../components/ui.jsx';
import { ErrorState, LoadingState, Notice } from '../../components/CampaignBits.jsx';
import { useLoad } from '../../hooks/useAdvData.js';
import { DataTable } from '../../reports/DataTable.jsx';
import { safeDiv } from '../../analytics/analyticsModel.js';
import { FORMAT_INFO, STATUS_INFO, STATUSES } from '../../services/campaignModel.js';
import { PLACE_REGIONS } from '../regions.js';
import { listCampaigns, getCampaign } from '../adminService.js';
import { sectionPath } from '../adminModel.js';
import { useAdvAdmin } from '../AdvAdminLayout.jsx';
import { AdminPage, Card, SelectFilter, StatusPill, PAYMENT_LABEL, money, count, pct, dateOnly, usePersistentState, SmallButton } from '../components/AdminBits.jsx';
import { Previews, CreativeFacts, Vehicles, AdvertiserFacts, Checks, Performance, History, EconomicBox, ActionButtons, useCampaignAction } from '../components/CampaignReview.jsx';

const EMPTY = { status: '', format: '', region: '', payment: '', anomalies: '' };
export const campaignPath = (id) => `${sectionPath('campaigns')}/${encodeURIComponent(id)}`;

export function filterCampaigns(rows, f) {
  return rows.filter(r => (!f.status || r.status === f.status) && (!f.format || r.format === f.format) && (!f.region || r.area?.regionId === f.region)
    && (!f.payment || r.payment?.status === f.payment) && (!f.anomalies || r.anomalies > 0));
}

export function AdminAdvCampaigns() {
  const { T, isDesktop } = useAdvAdmin();
  const [f, setF] = usePersistentState('campaigns', EMPTY);
  const data = useLoad(() => listCampaigns(), []);
  const rows = useMemo(() => filterCampaigns(data.data || [], f).map(r => ({ ...r, advertiserName: r.advertiser.name, areaLabel: r.area?.label || '', ctr: safeDiv(r.clicks, r.impressions) })), [data.data, f]);
  const set = (k) => (v) => setF({ ...f, [k]: v });
  const active = Object.values(f).some(Boolean);

  const columns = [
    { key: 'name', label: 'Campagna', wrap: true, render: r => <span style={{ display: 'block', minWidth: 150 }}><Link to={campaignPath(r.id)} style={{ color: T.ink1, fontWeight: 600 }}>{r.name}</Link><Txt T={T} size={11} mono color={T.ink3} style={{ display: 'block', marginTop: 2 }}>{r.id}</Txt></span> },
    { key: 'id', label: 'ID', hidden: true },
    { key: 'advertiserName', label: 'Inserzionista', wrap: true, render: r => <span style={{ display: 'block', minWidth: 110 }}><Txt T={T} size={13} weight={600} style={{ display: 'block' }}>{r.advertiser.name}</Txt><Txt T={T} size={11} color={T.ink3}>{r.areaLabel || r.advertiser.city}</Txt></span> },
    { key: 'format', label: 'Formato', render: r => FORMAT_INFO[r.format]?.short || '—', csv: { value: r => FORMAT_INFO[r.format]?.label || '' } },
    { key: 'areaLabel', label: 'Località', hidden: true },
    { key: 'totalCents', label: 'Budget', align: 'right', render: r => <span title={`${money(r.dailyCents)} al giorno`}>{money(r.totalCents)}</span>, csv: { type: 'cents' } },
    { key: 'start', label: 'Periodo', render: r => (r.start ? <span style={{ fontSize: 12 }}>{dateOnly(r.start)}<br />{dateOnly(r.end)}</span> : '—'), csv: { label: 'Inizio', value: r => r.start || '' } },
    { key: 'end', label: 'Fine', hidden: true, csv: { value: r => r.end || '' } },
    { key: 'status', label: 'Stato', render: r => <span style={{ display: 'grid', gap: 3, justifyItems: 'start' }}><StatusPill T={T} status={r.status} /><Txt T={T} size={11} color={T.ink3}>{PAYMENT_LABEL[r.payment?.status] || '—'}</Txt></span>, csv: { value: r => STATUS_INFO[r.status]?.label || r.status } },
    { key: 'payment', label: 'Pagamento', hidden: true, csv: { value: r => PAYMENT_LABEL[r.payment?.status] || '' } },
    { key: 'impressions', label: 'Rendimento', align: 'right', render: r => <span style={{ fontSize: 12, lineHeight: 1.35 }}>{count(r.impressions)} visual.<br />{count(r.clicks)} clic · {pct(r.ctr, 1)}</span>, csv: { type: 'int', label: 'Visualizzazioni' } },
    { key: 'clicks', label: 'Clic', hidden: true, csv: { type: 'int' } },
    { key: 'ctr', label: 'CTR', hidden: true, csv: { type: 'percent' } },
    { key: 'anomalies', label: 'Anomalie', align: 'right', render: r => (r.anomalies ? <Badge T={T} tone="alert">{r.anomalies}</Badge> : '—'), csv: { type: 'int' } },
  ];

  return (
    <AdminPage T={T} isDesktop={isDesktop} testId="adm-campaigns" title="Campagne" subtitle="Tutte le campagne dei noleggiatori. Apri una campagna per vederla, moderarla o sospenderla.">
      <Card T={T}>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end', marginBottom: 12 }} data-testid="adm-campaign-filters">
          <SelectFilter T={T} label="Stato" value={f.status} onChange={set('status')} options={[{ value: '', label: 'Tutti' }, ...STATUSES.map(s => ({ value: s, label: STATUS_INFO[s].label }))]} />
          <SelectFilter T={T} label="Formato" value={f.format} onChange={set('format')} options={[{ value: '', label: 'Tutti' }, ...Object.entries(FORMAT_INFO).map(([k, v]) => ({ value: k, label: v.label }))]} />
          <SelectFilter T={T} label="Regione" value={f.region} onChange={set('region')} options={[{ value: '', label: 'Tutte' }, ...PLACE_REGIONS]} />
          <SelectFilter T={T} label="Pagamento" value={f.payment} onChange={set('payment')} options={[{ value: '', label: 'Tutti' }, ...Object.entries(PAYMENT_LABEL).filter(([k]) => k !== 'refunded').map(([k, v]) => ({ value: k, label: v }))]} />
          <SelectFilter T={T} label="Anomalie" value={f.anomalies} onChange={set('anomalies')} options={[{ value: '', label: 'Tutte le campagne' }, { value: 'yes', label: 'Solo con anomalie aperte' }]} />
          {active && <SmallButton T={T} onClick={() => setF(EMPTY)}>Azzera filtri</SmallButton>}
        </div>
        {data.loading && !data.data ? <LoadingState T={T} /> : data.error ? <ErrorState T={T} error={data.error} onRetry={data.reload} /> : (
          <DataTable T={T} rows={rows} columns={columns} testId="adm-campaign-table" initialSort={{ key: 'start', dir: 'desc' }} searchKeys={['id', 'name', 'advertiserName', 'areaLabel']} searchPlaceholder="Cerca ID, campagna, inserzionista"
            pageSize={15} csvName="campagne-admin" isDesktop={isDesktop} dense emptyText="Nessuna campagna con questi filtri."
            rowTone={r => (r.anomalies ? T.coralSoft : undefined)}
            mobileCard={r => (
              <Link to={campaignPath(r.id)} style={{ display: 'block', textDecoration: 'none', color: T.ink1, padding: 12, border: `1px solid ${T.line}`, borderRadius: 12, background: T.surface }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><Txt T={T} size={14} weight={700}>{r.name}</Txt><StatusPill T={T} status={r.status} /></div>
                <Txt T={T} size={12} color={T.ink2} style={{ display: 'block', marginTop: 2 }}>{r.advertiser.name} · {r.areaLabel || '—'}</Txt>
                <Txt T={T} size={12} color={T.ink3} style={{ display: 'block', marginTop: 4 }}>{money(r.totalCents)} · {count(r.impressions)} visual. · {count(r.clicks)} clic{r.anomalies ? ` · ${r.anomalies} anomalie` : ''}</Txt>
              </Link>
            )} />
        )}
      </Card>
    </AdminPage>
  );
}

export function AdminAdvCampaign() {
  const { id } = useParams();
  const { T, isDesktop, operator } = useAdvAdmin();
  const data = useLoad(() => getCampaign(id), [id]);
  const act = useCampaignAction({ operator, onDone: (updated) => data.setData(updated) });
  const c = data.data;
  const back = <Link to={sectionPath('campaigns')} style={{ fontFamily: T.fontBody, fontSize: 13, color: T.ink2 }}>← Tutte le campagne</Link>;
  if (data.loading && !c) return <AdminPage T={T} isDesktop={isDesktop} title="Campagna">{back}<LoadingState T={T} /></AdminPage>;
  if (data.error) {
    return (
      <AdminPage T={T} isDesktop={isDesktop} title={data.error.code === 'NOT_FOUND' ? 'Campagna non trovata' : 'Campagna'}>
        {data.error.code === 'NOT_FOUND' ? <Notice T={T} tone="info">La campagna {id} non esiste o è stata eliminata.</Notice> : <ErrorState T={T} error={data.error} onRetry={data.reload} />}
        <div style={{ marginTop: 12 }}>{back}</div>
      </AdminPage>
    );
  }
  return (
    <AdminPage T={T} isDesktop={isDesktop} testId="adm-campaign" title={c.name} subtitle={<span>{c.advertiser.name} · <span style={{ fontFamily: T.fontMono, fontSize: 12 }}>{c.id}</span></span>}
      actions={<div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}><StatusPill T={T} status={c.status} /><ActionButtons T={T} campaign={c} onAction={act.open} /></div>}>
      <div style={{ marginBottom: 12 }}>{back}</div>
      {c.review?.reason && <Notice T={T} tone="accent" title="Ultima richiesta al noleggiatore" style={{ marginBottom: 12 }}>{c.review.reason}</Notice>}
      {c.suspension?.reason && <Notice T={T} tone="alert" title="Motivo della sospensione" style={{ marginBottom: 12 }}>{c.suspension.reason}</Notice>}
      <div style={{ display: 'grid', gridTemplateColumns: isDesktop ? 'minmax(0, 1.5fr) minmax(0, 1fr)' : '1fr', gap: 14, alignItems: 'start' }}>
        <div style={{ minWidth: 0 }}>
          <Card T={T} title="Anteprima" hint="Come appare nei risultati. L’anteprima non registra visualizzazioni né clic."><Previews T={T} campaign={c} isDesktop={isDesktop} both={false} /></Card>
          <Card T={T} title="Contenuto e pianificazione"><CreativeFacts T={T} campaign={c} isDesktop={isDesktop} /></Card>
          <Card T={T} title="Auto promosse"><Vehicles T={T} cars={c.cars} /></Card>
        </div>
        <div style={{ minWidth: 0 }}>
          <Card T={T} title="Rendimento" hint={c.start ? 'Dall’inizio della campagna' : 'Non ancora erogata'}><Performance T={T} campaign={c} /></Card>
          <EconomicBox T={T} campaign={c} />
          <Card T={T} title="Inserzionista"><AdvertiserFacts T={T} advertiser={c.advertiser} isDesktop={false} /></Card>
          <Card T={T} title="Controlli automatici"><Checks T={T} checks={c.checks} /></Card>
          <Card T={T} title="Storico" testId="adm-campaign-history"><History T={T} items={c.history} /></Card>
        </div>
      </div>
      {act.dialog(T)}
    </AdminPage>
  );
}

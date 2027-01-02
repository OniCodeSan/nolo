import { useMemo } from 'react';
import { Badge, Txt } from '../../../../components/ui.jsx';
import { ErrorState, LoadingState } from '../../components/CampaignBits.jsx';
import { useLoad } from '../../hooks/useAdvData.js';
import { DataTable } from '../../reports/DataTable.jsx';
import { romeToday } from '../../services/campaignModel.js';
import { ADVERTISER_SEGMENTS, VERIFICATION } from '../adminModel.js';
import { PLACE_REGIONS } from '../regions.js';
import { listAdvertisers } from '../adminService.js';
import { useAdvAdmin } from '../AdvAdminLayout.jsx';
import { AdminPage, Card, Chips, SelectFilter, VerificationPill, money, count, dateOnly, usePersistentState, SmallButton } from '../components/AdminBits.jsx';

const EMPTY = { segment: 'all', verification: '', region: '' };

export function segmentCounts(rows, today = romeToday()) {
  return Object.fromEntries(Object.entries(ADVERTISER_SEGMENTS).map(([k, s]) => [k, rows.filter(r => s.test(r, today)).length]));
}

export function AdminAdvAdvertisers() {
  const { T, isDesktop, role } = useAdvAdmin();
  const sup = role === 'superadmin';
  const [f, setF] = usePersistentState('advertisers', EMPTY);
  const data = useLoad(() => listAdvertisers(), []);
  const today = romeToday();
  const all = data.data || [];
  const counts = useMemo(() => segmentCounts(all, today), [all, today]);
  const rows = useMemo(() => all.filter(r => (f.segment === 'all' || ADVERTISER_SEGMENTS[f.segment]?.test(r, today)) && (!f.verification || r.verification === f.verification) && (!f.region || r.regionId === f.region)), [all, f, today]);

  const columns = [
    { key: 'name', label: 'Ragione sociale', render: r => <span><Txt T={T} size={13} weight={600} style={{ display: 'block' }}>{r.name}</Txt><Txt T={T} size={11} color={T.ink3}>{r.city}</Txt></span> },
    { key: 'verification', label: 'Verifica', render: r => <VerificationPill T={T} value={r.verification} />, csv: { value: r => VERIFICATION[r.verification]?.label || '' } },
    { key: 'signupAt', label: 'Iscrizione', render: r => dateOnly(r.signupAt), csv: { value: r => String(r.signupAt || '').slice(0, 10) } },
    { key: 'fleet', label: 'Auto', align: 'right', render: r => count(r.fleet), csv: { type: 'int' } },
    { key: 'orders', label: 'Acquisti', align: 'right', render: r => count(r.orders), csv: { type: 'int' } },
    ...(sup ? [
      { key: 'investedCents', label: 'Investito', align: 'right', render: r => money(r.investedCents), csv: { type: 'cents' } },
      { key: 'avgInvestmentCents', label: 'Medio', align: 'right', render: r => money(r.avgInvestmentCents), csv: { type: 'cents' } },
    ] : []),
    { key: 'lastPurchase', label: 'Ultimo acq.', render: r => dateOnly(r.lastPurchase), csv: { value: r => r.lastPurchase || '' } },
    { key: 'activeCampaigns', label: 'Attive', align: 'right', render: r => count(r.activeCampaigns), csv: { type: 'int' } },
    { key: 'clicks', label: 'Rendimento', align: 'right', render: r => <span style={{ fontSize: 12, lineHeight: 1.35 }}>{count(r.impressions)} visual.<br />{count(r.clicks)} clic · {count(r.contacts)} contatti</span>, csv: { type: 'int', label: 'Clic' } },
    { key: 'impressions', label: 'Visualizzazioni', hidden: true, csv: { type: 'int' } },
    { key: 'contacts', label: 'Contatti', hidden: true, csv: { type: 'int' } },
    { key: 'suspensions', label: 'Sosp.', align: 'right', render: r => (r.suspensions ? <Badge T={T} tone="alert">{r.suspensions}</Badge> : '—'), csv: { type: 'int' } },
  ];

  const chips = [{ id: 'all', label: 'Tutti', count: all.length }, ...Object.entries(ADVERTISER_SEGMENTS).map(([id, s]) => ({ id, label: s.label, count: counts[id] }))];

  return (
    <AdminPage T={T} isDesktop={isDesktop} testId="adm-advertisers" title="Inserzionisti" subtitle={sup ? 'Noleggiatori iscritti, acquisti e rendimento.' : 'Noleggiatori iscritti, acquisti e rendimento. Gli importi investiti sono riservati al Super Admin.'}>
      <Card T={T}>
        <div style={{ display: 'grid', gap: 10, marginBottom: 12 }}>
          <Chips T={T} label="Segmento" options={chips} value={f.segment} onChange={(segment) => setF({ ...f, segment })} testId="adm-segments" />
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
            <SelectFilter T={T} label="Verifica" value={f.verification} onChange={(verification) => setF({ ...f, verification })} options={[{ value: '', label: 'Tutte' }, ...Object.entries(VERIFICATION).map(([k, v]) => ({ value: k, label: v.label }))]} />
            <SelectFilter T={T} label="Regione" value={f.region} onChange={(region) => setF({ ...f, region })} options={[{ value: '', label: 'Tutte' }, ...PLACE_REGIONS]} />
            {(f.segment !== 'all' || f.verification || f.region) && <SmallButton T={T} onClick={() => setF(EMPTY)}>Azzera filtri</SmallButton>}
          </div>
        </div>
        {data.loading && !data.data ? <LoadingState T={T} /> : data.error ? <ErrorState T={T} error={data.error} onRetry={data.reload} /> : (
          <DataTable T={T} rows={rows} columns={columns} testId="adm-advertiser-table" initialSort={{ key: sup ? 'investedCents' : 'orders', dir: 'desc' }} searchKeys={['name', 'city']} searchPlaceholder="Cerca per nome o città"
            pageSize={15} csvName="inserzionisti" isDesktop={isDesktop} dense emptyText="Nessun inserzionista in questo segmento."
            mobileCard={r => (
              <div style={{ padding: 12, border: `1px solid ${T.line}`, borderRadius: 12, background: T.surface }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><Txt T={T} size={14} weight={700}>{r.name}</Txt><VerificationPill T={T} value={r.verification} /></div>
                <Txt T={T} size={12} color={T.ink2} style={{ display: 'block', marginTop: 2 }}>{r.city} · {count(r.fleet)} auto · {count(r.orders)} acquisti{sup ? ` · ${money(r.investedCents)}` : ''}</Txt>
                <Txt T={T} size={12} color={T.ink3} style={{ display: 'block', marginTop: 4 }}>Ultimo acquisto {dateOnly(r.lastPurchase)} · {count(r.clicks)} clic · {count(r.contacts)} contatti</Txt>
              </div>
            )} />
        )}
      </Card>
    </AdminPage>
  );
}

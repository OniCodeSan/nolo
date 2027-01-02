import { Link } from 'react-router-dom';
import { Txt } from '../../../../components/ui.jsx';
import { ErrorState, LoadingState, Notice } from '../../components/CampaignBits.jsx';
import { useLoad } from '../../hooks/useAdvData.js';
import { TrendChart, Donut } from '../../charts/Charts.jsx';
import { PERIOD_PRESETS, resolvePeriod, previousPeriod, periodLabel, delta, safeDiv } from '../../analytics/analyticsModel.js';
import { FORMAT_INFO, formatDay, formatEuro, formatCount, romeToday } from '../../services/campaignModel.js';
import { getDashboard } from '../adminService.js';
import { sectionPath } from '../adminModel.js';
import { useAdvAdmin } from '../AdvAdminLayout.jsx';
import { AdminPage, Card, Tile, TileGrid, Glossary, money, count, pct, usePersistentState, controlStyle } from '../components/AdminBits.jsx';

const PRESETS = PERIOD_PRESETS.filter(p => p.id !== 'today');
const COSTS = new Set(['refundsCents']);
const NEUTRAL = new Set(['googleCommittedCents', 'googleSpentCents', 'googleReservedCents', 'googleAvailableCents']);
const toneOf = (key, d) => (d == null || d === 0 || NEUTRAL.has(key) ? 'neutral' : (COSTS.has(key) ? d < 0 : d > 0) ? 'success' : 'alert');

export const ECONOMIC_GLOSSARY = [
  ['Incassi', 'denaro effettivamente ricevuto dai noleggiatori nel periodo, al netto dei rimborsi già eseguiti. Non è un ricavo.'],
  ['Valore acquistato', 'somma delle campagne pagate nel periodo, anche se verranno erogate più avanti.'],
  ['Valore erogato', 'parte del valore acquistato già goduta (giorni di visibilità trascorsi). È il ricavo di competenza.'],
  ['Quota interna MoviQ', 'parte di ogni acquisto che resta a MoviQ dopo l’accantonamento per Google Ads, con la percentuale in vigore al momento del pagamento.'],
  ['Budget Google destinato / impegnato / speso / residuo', 'destinato: accantonato sugli acquisti; impegnato: assegnato alle campagne Google; speso: confermato da Google; residuo: accantonato e non ancora speso né impegnato. Il residuo è una disponibilità vincolata, non un utile.'],
  ['Margine di contribuzione stimato', 'quota interna meno gli storni per rimborsi. Non comprende commissioni di pagamento e costi fissi: non è l’utile.'],
];

export function AdminAdvDashboard() {
  const { T, isDesktop, role } = useAdvAdmin();
  const sup = role === 'superadmin';
  const [q, setQ] = usePersistentState('dashboard', { preset: 'last30', from: '', to: '' });
  const today = romeToday();
  const period = resolvePeriod(q.preset, { today, from: q.from, to: q.to });
  const prev = previousPeriod(period, q.preset);
  const data = useLoad(() => (period.error ? null : getDashboard({ from: period.from, to: period.to, previousFrom: prev?.from, previousTo: prev?.to })), [period.from, period.to, period.error]);

  const picker = (
    <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', flexWrap: 'wrap' }} data-testid="adm-period">
      <label style={{ display: 'grid', gap: 3 }}>
        <Txt T={T} size={11} weight={600} color={T.ink3}>Periodo</Txt>
        <select aria-label="Periodo" value={q.preset} onChange={(e) => setQ({ ...q, preset: e.target.value })} style={controlStyle(T)}>
          {PRESETS.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
        </select>
      </label>
      {q.preset === 'custom' && (
        <>
          <label style={{ display: 'grid', gap: 3 }}><Txt T={T} size={11} weight={600} color={T.ink3}>Dal giorno</Txt><input type="date" aria-label="Dal giorno" value={q.from} max={today} onChange={(e) => setQ({ ...q, from: e.target.value })} style={controlStyle(T)} /></label>
          <label style={{ display: 'grid', gap: 3 }}><Txt T={T} size={11} weight={600} color={T.ink3}>Al giorno</Txt><input type="date" aria-label="Al giorno" value={q.to} max={today} onChange={(e) => setQ({ ...q, to: e.target.value })} style={controlStyle(T)} /></label>
        </>
      )}
      <Txt T={T} size={12} color={T.ink3} data-testid="adm-period-label" style={{ paddingBottom: 8 }}>{period.error || periodLabel(period)}</Txt>
    </div>
  );

  return (
    <AdminPage T={T} isDesktop={isDesktop} testId="adm-dashboard" title="Panoramica pubblicità" subtitle={sup ? 'Economia, andamento commerciale e traffico delle sponsorizzazioni.' : 'Andamento commerciale e traffico. I dati economici interni sono riservati al Super Admin.'} actions={picker}>
      {period.error ? <Notice T={T} tone="alert" title="Periodo non valido">{period.error}</Notice>
        : data.loading && !data.data ? <LoadingState T={T} />
          : data.error ? <ErrorState T={T} error={data.error} onRetry={data.reload} />
            : data.data && <DashboardBody T={T} isDesktop={isDesktop} d={data.data} sup={sup} />}
    </AdminPage>
  );
}

function DashboardBody({ T, isDesktop, d, sup }) {
  const e = d.economic, pe = d.previousEconomic;
  const tr = d.traffic, pt = d.previousTraffic;
  const c = d.commercial;
  const tile = (key, label, value, cur, prv, extra = {}) => {
    const dl = prv === undefined ? undefined : delta(cur, prv);
    return <Tile key={key} T={T} testKey={key} label={label} value={value} delta={dl} tone={toneOf(key, dl)} {...extra} />;
  };
  const ctr = safeDiv(tr.clicks, tr.impressions);
  const prevCtr = pt ? safeDiv(pt.clicks, pt.impressions) : null;
  const metrics = [
    { key: 'impressions', label: 'Visualizzazioni', format: 'count' },
    { key: 'clicks', label: 'Clic', format: 'count' },
    { key: 'contacts', label: 'Contatti (WhatsApp + telefono)', format: 'count' },
    ...(sup ? [{ key: 'purchasesCents', label: 'Acquisti', format: 'euro' }, { key: 'googleSpentCents', label: 'Spesa Google giornaliera (anche non ancora confermata)', format: 'euro' }] : []),
  ];
  const fmt = (m, v) => (m.format === 'euro' ? formatEuro(Math.round(v || 0)) : formatCount(v || 0));

  return (
    <>
      {d.openAnomalies > 0 && (
        <Notice T={T} tone="accent" icon="bell" title={`${d.openAnomalies} anomalie da verificare`} style={{ marginBottom: 14 }} action={<Link to={sectionPath('anomalies')} style={{ fontFamily: T.fontBody, fontSize: 13, color: T.ink1, fontWeight: 600 }}>Apri le anomalie</Link>}>
          Clic ripetuti, traffico sospetto, campagne senza visualizzazioni e altri segnali rilevati automaticamente.
        </Notice>
      )}

      {sup && e ? (
        <Card T={T} testId="adm-economic" title="Economia" hint="Importi in euro IVA esclusa. Le percentuali Google sono quelle in vigore al momento di ciascun pagamento.">
          <TileGrid T={T} isDesktop={isDesktop} columns={4}>
            {tile('cashInCents', 'Incassi', money(e.cashInCents), e.cashInCents, pe?.cashInCents)}
            {tile('purchasedCents', 'Valore acquistato', money(e.purchasedCents), e.purchasedCents, pe?.purchasedCents)}
            {tile('deliveredCents', 'Valore erogato', money(e.deliveredCents), e.deliveredCents, pe?.deliveredCents)}
            {tile('internalCents', 'Quota interna MoviQ', money(e.internalCents), e.internalCents, pe?.internalCents)}
            {tile('googleReservedCents', 'Budget Google destinato', money(e.googleReservedCents), e.googleReservedCents, pe?.googleReservedCents)}
            {tile('googleCommittedCents', 'Budget Google impegnato', money(e.googleCommittedCents), e.googleCommittedCents, pe?.googleCommittedCents)}
            {tile('googleSpentCents', 'Spesa Google confermata', money(e.googleSpentCents), e.googleSpentCents, pe?.googleSpentCents)}
            <Tile T={T} testKey="googleAvailableCents" label="Budget Google residuo" value={money(e.googleAvailableCents)} note="Saldo a oggi, vincolato a Google Ads" />
            {tile('refundsCents', 'Rimborsi', money(e.refundsCents), e.refundsCents, pe?.refundsCents)}
            <Tile T={T} testKey="feesCents" label="Commissioni di pagamento" value="—" note="Non disponibili: pagamenti non ancora collegati" />
            {tile('contributionCents', 'Margine di contribuzione stimato', money(e.contributionCents), e.contributionCents, pe?.contributionCents, { emphasis: true, note: 'Non è l’utile' })}
          </TileGrid>
          <Glossary T={T} items={ECONOMIC_GLOSSARY} />
        </Card>
      ) : (
        <Notice T={T} tone="info" icon="settings" title="Dati economici riservati" style={{ marginBottom: 14 }} data-testid="adm-economic-reserved">
          Incassi, quote interne, budget Google e margini sono visibili solo al Super Admin.
        </Notice>
      )}

      <Card T={T} testId="adm-commercial" title="Andamento commerciale">
        <div style={{ display: 'grid', gridTemplateColumns: isDesktop ? 'minmax(0, 2.2fr) minmax(0, 1fr)' : '1fr', gap: 14 }}>
          <TileGrid T={T} isDesktop={isDesktop} columns={3}>
            <Tile T={T} testKey="activeAdvertisers" label="Inserzionisti attivi" value={count(c.activeAdvertisers)} note="Con almeno una campagna attiva oggi" />
            <Tile T={T} testKey="newAdvertisers" label="Nuovi inserzionisti" value={count(c.newAdvertisers)} note="Primo acquisto nel periodo" />
            <Tile T={T} testKey="registeredHosts" label="Noleggiatori registrati" value={count(c.registeredHosts)} />
            <Tile T={T} testKey="payingPct" label="Noleggiatori paganti" value={pct(safeDiv(c.payingHosts, c.registeredHosts), 0)} note={`${count(c.payingHosts)} hanno acquistato almeno una volta`} />
            <Tile T={T} testKey="activeCampaigns" label="Campagne attive" value={count(c.activeCampaigns)} />
            <Tile T={T} testKey="reviewCampaigns" label="In revisione" value={count(c.reviewCampaigns)} note={c.reviewCampaigns ? <Link to={sectionPath('moderation')} style={{ color: T.ink1 }}>Vai alla moderazione</Link> : 'Nessuna in attesa'} />
            <Tile T={T} testKey="expiringCampaigns" label="In scadenza" value={count(c.expiringCampaigns)} note="Terminano entro 3 giorni" />
            {sup && <Tile T={T} testKey="avgInvestmentCents" label="Investimento medio" value={money(c.avgInvestmentCents)} note={`${count(c.orders)} acquisti nel periodo`} />}
            <Tile T={T} testKey="repeatRate" label="Tasso di riacquisto" value={pct(safeDiv(c.repeatBuyers, c.payingHosts), 0)} note="Paganti con almeno due acquisti" />
          </TileGrid>
          <div data-testid="adm-formats">
            <Txt T={T} size={12} weight={600} color={T.ink2} style={{ display: 'block', marginBottom: 8 }}>Acquisti per formato nel periodo</Txt>
            <Donut T={T} rows={c.formats.map(f => ({ key: f.key, label: FORMAT_INFO[f.key]?.label || f.key, value: f.count }))} format={formatCount} centerLabel="acquisti" caption="Acquisti per formato" size={116} />
          </div>
        </div>
      </Card>

      <Card T={T} testId="adm-traffic" title="Traffico" hint="Visualizzazioni e clic degli annunci sponsorizzati; sessioni del sito per provenienza. I clic di contatto non sono prenotazioni.">
        <TileGrid T={T} isDesktop={isDesktop} columns={4}>
          {tile('impressions', 'Visualizzazioni', count(tr.impressions), tr.impressions, pt?.impressions)}
          {tile('clicks', 'Clic', count(tr.clicks), tr.clicks, pt?.clicks)}
          {tile('ctr', 'CTR', pct(ctr, 2), ctr, prevCtr)}
          {tile('whatsapp', 'Clic WhatsApp', count(tr.whatsapp), tr.whatsapp, pt?.whatsapp)}
          {tile('phone', 'Clic telefono', count(tr.phone), tr.phone, pt?.phone)}
          {tile('organic', 'Sessioni organiche', count(d.sessions.organic), d.sessions.organic, d.previousSessions?.organic)}
          {tile('ads', 'Sessioni da Google Ads', count(d.sessions.ads), d.sessions.ads, d.previousSessions?.ads)}
          {tile('other', 'Altre sessioni', count(d.sessions.other), d.sessions.other, d.previousSessions?.other)}
        </TileGrid>
        <div style={{ display: 'grid', gridTemplateColumns: isDesktop ? 'minmax(0, 2.2fr) minmax(0, 1fr)' : '1fr', gap: 14, marginTop: 14 }}>
          <div data-testid="adm-trend" style={{ minWidth: 0 }}>
            <TrendChart T={T} rows={d.series} metrics={metrics} format={fmt} xLabel={(day) => formatDay(day, { year: false })} panelHeight={90} testId="adm-trend-chart" caption="Andamento giornaliero" />
          </div>
          <div>
            <Txt T={T} size={12} weight={600} color={T.ink2} style={{ display: 'block', marginBottom: 8 }}>Sessioni per provenienza</Txt>
            <Donut T={T} testId="adm-sources" rows={[{ key: 'organic', label: 'Organico', value: d.sessions.organic }, { key: 'ads', label: 'Google Ads', value: d.sessions.ads }, { key: 'other', label: 'Altro', value: d.sessions.other }]} format={formatCount} centerLabel="sessioni" caption="Sessioni per provenienza" size={116} />
          </div>
        </div>
      </Card>
    </>
  );
}

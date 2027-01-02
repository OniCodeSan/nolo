import { useMemo, useState } from 'react';
import { Link, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { T as THEME } from '../../../../theme/tokens.js';
import { Txt } from '../../../../components/ui.jsx';
import { Button, StatusBadge, ErrorState, LoadingState, UnavailableState, Notice, advPath } from '../../components/CampaignBits.jsx';
import { AdPreview } from '../../components/AdPreview.jsx';
import { useAdvertiser, useCampaign } from '../../hooks/useAdvData.js';
import { useCampaignActions } from '../../hooks/useCampaignActions.js';
import {
  FORMAT_INFO, STATUS_INFO, buildAd, campaignActions, campaignPeriod, daysLeft, diffDays, formatDay, formatEuro, formatPeriod, daysLabel, romeToday,
} from '../../services/campaignModel.js';
import { kpiValues, vehicleRows } from '../analyticsModel.js';
import { isAnalyticsAvailable } from '../analyticsService.js';
import { useCampaignStats } from '../useStats.js';
import { campaignReportCsv } from '../../reports/campaignReport.js';
import { csvFileName, downloadCsv } from '../../reports/csv.js';
import { AdvHeader, Section, KpiGrid, SimulatedBadge, EmptyStats, pagePad, statsPath } from '../components/StatsBits.jsx';
import { MainChart } from '../components/StatsCharts.jsx';
import { VehicleRanking } from '../components/StatsTables.jsx';
import '../../i18n.js';

const CAMPAIGN_KPIS = ['spendCents', 'impressions', 'clicks', 'ctr', 'storeVisits', 'whatsapp', 'phone', 'contacts', 'cpcCents', 'cpaCents'];
const when = (ts) => new Intl.DateTimeFormat('it-IT', { timeZone: 'Europe/Rome', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(ts));

function Facts({ T, c, isDesktop }) {
  const p = campaignPeriod(c);
  const today = romeToday();
  const elapsed = p.start && p.days ? Math.max(0, Math.min(p.days, diffDays(p.start, today) + 1)) : null;
  const left = daysLeft(c, today);
  const rows = [
    ['Stato', <StatusBadge key="s" T={T} status={c.status} />],
    ['Formato', FORMAT_INFO[c.format]?.label || '—'],
    ['Zona', c.area ? `${c.area.label} · ${c.area.radiusKm} km` : '—'],
    ['Periodo acquistato', p.start ? formatPeriod(p.start, p.days) : p.days ? `${daysLabel(p.days)} dall’approvazione` : '—'],
    ['Giorni trascorsi', elapsed == null ? '—' : `${elapsed} di ${p.days}`],
    ['Giorni residui', left == null ? '—' : String(left)],
    ['Budget totale', c.totalCents ? formatEuro(c.totalCents) : '—'],
    ['Budget giornaliero', c.dailyCents ? formatEuro(c.dailyCents) : '—'],
  ];
  return (
    <dl data-testid="adv-campaign-facts" style={{ display: 'grid', gridTemplateColumns: isDesktop ? 'repeat(4, minmax(0, 1fr))' : 'repeat(2, minmax(0, 1fr))', gap: '14px 16px', margin: 0 }}>
      {rows.map(([k, v]) => (
        <div key={k} style={{ minWidth: 0 }}>
          <dt style={{ fontFamily: T.fontBody, fontSize: 11, fontWeight: 600, color: T.ink3, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{k}</dt>
          <dd style={{ margin: '4px 0 0', fontFamily: T.fontBody, fontSize: 14, fontWeight: 600, color: T.ink1 }}>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function History({ T, rows }) {
  if (!rows.length) return <Txt T={T} size={13} color={T.ink2}>Nessun cambio di stato registrato.</Txt>;
  return (
    <ol data-testid="adv-history" style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 0 }}>
      {rows.map((h, i) => (
        <li key={`${h.at}-${i}`} style={{ display: 'grid', gridTemplateColumns: '14px minmax(0, 1fr)', gap: 10, paddingBottom: i === rows.length - 1 ? 0 : 14, position: 'relative' }}>
          <span aria-hidden="true" style={{ width: 10, height: 10, borderRadius: '50%', marginTop: 4, background: i === rows.length - 1 ? T.accentDeep : T.lineStrong }} />
          {i < rows.length - 1 && <span aria-hidden="true" style={{ position: 'absolute', left: 4, top: 16, bottom: 0, width: 2, background: T.line }} />}
          <div>
            <Txt T={T} size={13} weight={700}>{STATUS_INFO[h.status]?.label || h.status}</Txt>
            <Txt T={T} size={12} color={T.ink3}> · {when(h.at)}</Txt>
            {h.note && <Txt T={T} size={12} color={T.ink2} style={{ display: 'block', marginTop: 2 }}>{h.note}</Txt>}
          </div>
        </li>
      ))}
    </ol>
  );
}

export function CampaignStats({ T: TProp }) {
  const T = TProp || THEME;
  const { host, isDesktop } = useOutletContext();
  const { id } = useParams();
  const navigate = useNavigate();
  const campaign = useCampaign(host.id, id);
  const profile = useAdvertiser(host.id);
  const stats = useCampaignStats(host.id, id);
  const [device, setDevice] = useState('desktop');
  const actions = useCampaignActions(host.id, { onChanged: (c) => { campaign.setData(c); stats.reload(); } });
  const c = campaign.data;
  const cars = profile.data?.cars || [];
  const ad = useMemo(() => (c?.format ? buildAd(c, { brand: profile.data?.brand, cars }) : null), [c, profile.data]);

  const back = { to: statsPath.stats, label: 'Statistiche' };
  if (campaign.loading || profile.loading || stats.loading) return <div style={pagePad(isDesktop)}><LoadingState T={T} label="Carico la campagna…" /></div>;
  if (!isAnalyticsAvailable() || stats.data?.unavailable || profile.data?.unavailable) return <div style={pagePad(isDesktop)}><UnavailableState T={T} /></div>;
  if (campaign.error?.code === 'NOT_FOUND' || (!campaign.error && !c)) {
    return <div style={pagePad(isDesktop)}><AdvHeader T={T} isDesktop={isDesktop} title="Campagna non trovata" back={back} /><Notice T={T} tone="info">La campagna non esiste o non appartiene alla tua attività.</Notice></div>;
  }
  const err = campaign.error || profile.error || stats.error;
  if (err) return <div style={pagePad(isDesktop)}><ErrorState T={T} error={err} onRetry={() => { campaign.reload(); profile.reload(); stats.reload(); }} /></div>;

  const { report, history } = stats.data;
  const allowed = campaignActions(c);
  const kpis = kpiValues({ ...report, previousTotals: null }).filter(k => CAMPAIGN_KPIS.includes(k.key)).map(k => ({ ...k, noDelta: true }));
  const involved = vehicleRows(report, cars.filter(car => c.carIds.includes(car.id)));
  const download = () => downloadCsv(csvFileName(`report-${c.name}`, romeToday()), campaignReportCsv(report));
  const hasData = report?.range && (report.totals.impressions > 0 || report.series.length > 0);

  return (
    <div style={pagePad(isDesktop)}>
      <AdvHeader T={T} isDesktop={isDesktop} title={c.name || 'Campagna'} subtitle={`${FORMAT_INFO[c.format]?.label || ''}${c.area ? ` · ${c.area.label}` : ''}`} back={back}>
        <SimulatedBadge T={T} show={report?.simulated} />
      </AdvHeader>

      <div data-testid="adv-campaign-actions" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
        {allowed.has('pause') && <Button T={T} variant="outline" size="sm" disabled={!!actions.busyId} onClick={() => actions.onAction('pause', c)}>Metti in pausa</Button>}
        {allowed.has('resume') && <Button T={T} variant="outline" size="sm" disabled={!!actions.busyId} onClick={() => actions.onAction('resume', c)}>Riprendi</Button>}
        {(allowed.has('duplicate') || allowed.has('recreate')) && <Button T={T} variant="outline" size="sm" disabled={!!actions.busyId} onClick={() => actions.onAction('duplicate', c)}>Duplica</Button>}
        <Button T={T} variant="outline" size="sm" icon="plus" onClick={() => navigate(advPath.create)}>Crea una nuova sponsorizzazione</Button>
        <Button T={T} variant="ghost" size="sm" disabled={!hasData} onClick={download} data-testid="adv-report-download">Scarica report</Button>
        <Link to={advPath.view(c.id)} style={{ alignSelf: 'center', fontFamily: T.fontBody, fontSize: 13, fontWeight: 600, color: T.ink2 }}>Dettagli della campagna</Link>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: isDesktop ? 'minmax(0, 1fr) minmax(320px, 400px)' : 'minmax(0, 1fr)', gap: 16, alignItems: 'start' }}>
        <div style={{ minWidth: 0 }}>
          <Section T={T} title="La campagna"><Facts T={T} c={c} isDesktop={isDesktop} /></Section>
          {!hasData ? (
            <EmptyStats T={T} title="Ancora nessuna statistica">
              {c.status === 'scheduled' ? 'La campagna parte il giorno indicato: da allora vedrai qui visualizzazioni, clic e contatti.'
                : 'Le statistiche compaiono quando la campagna è attiva.'}
            </EmptyStats>
          ) : (
            <>
              <KpiGrid T={T} kpis={kpis} isDesktop={isDesktop} columns={4} />
              <div style={{ height: 16 }} />
              <MainChart T={T} report={report} period={report.range} title="Andamento della campagna" />
              {involved.length > 0 && <Section T={T} title="Veicoli coinvolti"><VehicleRanking T={T} rows={involved} isDesktop={isDesktop} compact /></Section>}
            </>
          )}
        </div>
        <div style={{ display: 'grid', gap: 16, minWidth: 0 }}>
          <Section T={T} title="Anteprima della creatività" style={{ marginBottom: 0 }}>
            <AdPreview T={T} ad={ad} device={device} onDevice={setDevice} placeLabel={c.area?.label} compact />
          </Section>
          <Section T={T} title="Storico degli stati" style={{ marginBottom: 0 }}><History T={T} rows={history} /></Section>
          {c.period?.start && <Txt T={T} size={11} color={T.ink3}>Periodo fissato dopo il pagamento: dal {formatDay(c.period.start)}. Le pause non allungano il periodo acquistato.</Txt>}
        </div>
      </div>
    </div>
  );
}

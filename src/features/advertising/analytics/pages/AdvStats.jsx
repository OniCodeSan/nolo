import { useNavigate, useOutletContext } from 'react-router-dom';
import { T as THEME } from '../../../../theme/tokens.js';
import { Txt } from '../../../../components/ui.jsx';
import { Button, ErrorState, LoadingState, UnavailableState, advPath } from '../../components/CampaignBits.jsx';
import { useAdvertiser, useCampaigns } from '../../hooks/useAdvData.js';
import { isAdvertisingAvailable } from '../../services/campaignService.js';
import { kpiValues, campaignRows, vehicleRows, matchCampaign } from '../analyticsModel.js';
import { isAnalyticsAvailable } from '../analyticsService.js';
import { useStatsQuery, useHostReport } from '../useStats.js';
import { AdvHeader, AdvTabs, Section, KpiGrid, PeriodPicker, FilterBar, EmptyStats, SimulatedBadge, pagePad } from '../components/StatsBits.jsx';
import { MainChart, Breakdowns } from '../components/StatsCharts.jsx';
import { CampaignPerformance, VehicleRanking } from '../components/StatsTables.jsx';
import '../../i18n.js';

// /noleggia/adv/statistiche: rendimento di tutte le sponsorizzazioni del titolare.
export function AdvStats({ T: TProp }) {
  const T = TProp || THEME;
  const { host, isDesktop } = useOutletContext();
  const navigate = useNavigate();
  const q = useStatsQuery('last30');
  const list = useCampaigns(host.id);
  const profile = useAdvertiser(host.id);
  const report = useHostReport(host.id, q);
  const campaigns = list.data || [];
  const cars = profile.data?.cars || [];
  const live = campaigns.filter(c => c.status !== 'draft');
  const r = report.data;

  let body;
  if (!isAdvertisingAvailable() || !isAnalyticsAvailable() || r?.unavailable) body = <UnavailableState T={T} />;
  else if (list.loading || profile.loading) body = <LoadingState T={T} label="Carico le statistiche…" />;
  else if (list.error || profile.error) body = <ErrorState T={T} error={list.error || profile.error} onRetry={() => { list.reload(); profile.reload(); }} />;
  else if (!live.length) {
    body = (
      <EmptyStats T={T} action={<Button T={T} variant="accent" size="md" icon="plus" onClick={() => navigate(advPath.create)}>Crea sponsorizzazione</Button>}>
        Le statistiche compaiono quando una sponsorizzazione è attiva. Qui vedrai visualizzazioni, clic e contatti giorno per giorno.
      </EmptyStats>
    );
  } else {
    body = (
      <>
        <Section T={T} data-testid="adv-query" style={{ padding: isDesktop ? 16 : 14 }}>
          <PeriodPicker T={T} q={q} isDesktop={isDesktop} />
          <FilterBar T={T} q={q} campaigns={campaigns} cars={cars} isDesktop={isDesktop} />
        </Section>
        {q.period.error ? null
          : report.loading ? <LoadingState T={T} label="Aggiorno i dati…" />
          : report.error ? <ErrorState T={T} error={report.error} onRetry={report.reload} />
          : r && (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '4px 0 10px' }}>
                <Txt T={T} size={13} weight={600} color={T.ink2}>Indicatori del periodo</Txt>
                <SimulatedBadge T={T} show={r.simulated} />
              </div>
              <KpiGrid T={T} kpis={kpiValues(r)} isDesktop={isDesktop} />
              <div style={{ height: 16 }} />
              <MainChart T={T} report={r} period={q.period} />
              <Breakdowns T={T} report={r} isDesktop={isDesktop} />
              <Section T={T} title="Rendimento delle campagne" hint="Valori del periodo selezionato. Il budget acquistato è il totale pagato per l’intera campagna." data-testid="adv-perf-section">
                <CampaignPerformance T={T} isDesktop={isDesktop} rows={campaignRows(r, campaigns.filter(c => matchCampaign(c, q.filters)), q.today)} />
              </Section>
              <Section T={T} title="Rendimento dei veicoli" hint="Auto sponsorizzate ordinate per clic ricevuti nel periodo." data-testid="adv-vehicles-section">
                <VehicleRanking T={T} isDesktop={isDesktop} rows={vehicleRows(r, cars)} />
              </Section>
            </>
          )}
      </>
    );
  }

  return (
    <div style={pagePad(isDesktop)}>
      <AdvHeader T={T} isDesktop={isDesktop} title="Statistiche" subtitle="Come stanno andando le tue sponsorizzazioni." />
      <AdvTabs T={T} />
      {body}
    </div>
  );
}

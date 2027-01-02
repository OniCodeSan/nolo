import { Link, useNavigate, useOutletContext } from 'react-router-dom';
import { Icon } from '../../../components/icons.jsx';
import { Badge, H, Txt } from '../../../components/ui.jsx';
import { ConfirmDialog } from '../../../components/ConfirmDialog.jsx';
import { T as THEME } from '../../../theme/tokens.js';
import { summarize, groupCampaigns, formatEuro, formatCount, formatCtr } from '../services/campaignModel.js';
import { isAdvertisingAvailable } from '../services/campaignService.js';
import { useAdvertiser, useCampaigns } from '../hooks/useAdvData.js';
import { useCampaignActions } from '../hooks/useCampaignActions.js';
import { Button, Panel, Stat, ErrorState, LoadingState, UnavailableState, CampaignCard, advPath } from '../components/CampaignBits.jsx';
import { isAnalyticsAvailable } from '../analytics/analyticsService.js';
import { resolvePeriod, kpiValues, buildSuggestions, EMPTY_FILTERS } from '../analytics/analyticsModel.js';
import { useHostReport } from '../analytics/useStats.js';
import { AdvHeader, AdvTabs, KpiGrid, SimulatedBadge, pagePad, statsPath } from '../analytics/components/StatsBits.jsx';
import { Suggestions } from '../analytics/components/StatsTables.jsx';
import '../i18n.js';

// /noleggia/adv: panoramica (ADV-07) ed elenco campagne (ADV-04).
// Con l'adapter delle statistiche configurato mostra gli indicatori degli
// ultimi 30 giorni e i suggerimenti; altrimenti il riepilogo di ADV-04.

const BENEFITS = [
  ['pin', 'Appari a chi cerca nella tua zona', 'Il tuo annuncio compare tra i risultati di chi cerca un’auto dove lavori, anche se arriva da fuori.'],
  ['euro', 'Scegli tu quanto spendere', 'Un budget al giorno e una durata. Paghi una volta sola, dopo l’approvazione.'],
  ['phone', 'Nessun costo per contatto', 'Clic, telefonate e messaggi WhatsApp non costano nulla in più.'],
];

function EmptyState({ T, isDesktop, onCreate }) {
  return (
    <Panel T={T} data-testid="adv-empty" style={{ padding: isDesktop ? 32 : 20 }}>
      <span style={{ width: 56, height: 56, borderRadius: '50%', background: T.accent, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="bolt" size={26} color={T.ink1} T={T} />
      </span>
      <H T={T} as="h2" size="h2" style={{ display: 'block', marginTop: 14 }}>Fatti notare da chi cerca un’auto</H>
      <Txt T={T} size={14} color={T.ink2} style={{ display: 'block', marginTop: 6, lineHeight: 1.55, maxWidth: 560 }}>
        Metti in evidenza un’auto, la tua flotta o una promozione nei risultati di MoviQ. Bastano pochi minuti.
      </Txt>
      <div style={{ display: 'grid', gridTemplateColumns: isDesktop ? 'repeat(3, minmax(0, 1fr))' : '1fr', gap: 14, margin: '22px 0' }}>
        {BENEFITS.map(([icon, title, body]) => (
          <div key={title} style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
            <span style={{ flex: 'none', width: 34, height: 34, borderRadius: 10, background: T.accentSoft, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={16} T={T} /></span>
            <div>
              <Txt T={T} size={14} weight={700} style={{ display: 'block' }}>{title}</Txt>
              <Txt T={T} size={13} color={T.ink2} style={{ display: 'block', marginTop: 2, lineHeight: 1.45 }}>{body}</Txt>
            </div>
          </div>
        ))}
      </div>
      <Button T={T} variant="accent" size="lg" icon="plus" onClick={onCreate}>Crea la prima sponsorizzazione</Button>
      <Txt T={T} size={12} color={T.ink3} style={{ display: 'block', marginTop: 10 }}>La tua flotta resta comunque visibile gratis nei risultati.</Txt>
    </Panel>
  );
}

function Summary({ T, s, isDesktop }) {
  return (
    <Panel T={T} data-testid="adv-summary" style={{ marginBottom: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
        <H T={T} as="h2" size="h4">Riepilogo</H>
        {s.simulated && <Badge T={T} tone="alert">Dati simulati</Badge>}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: isDesktop ? 'repeat(5, minmax(0, 1fr))' : 'repeat(2, minmax(0, 1fr))', gap: 16 }}>
        <Stat T={T} label="Investito" value={formatEuro(s.investedCents)} hint="Campagne pagate" />
        <Stat T={T} label="Da pagare" value={formatEuro(s.awaitingCents)} hint="Approvate" />
        <Stat T={T} label="Visualizzazioni" value={formatCount(s.impressions)} />
        <Stat T={T} label="Clic" value={formatCount(s.clicks)} />
        <Stat T={T} label="CTR" value={formatCtr(s.ctr)} hint="Clic su visualizzazioni" />
      </div>
    </Panel>
  );
}

const OVERVIEW_KPIS = ['spendCents', 'impressions', 'clicks', 'contacts'];
const LAST30 = 'last30';

function Overview({ T, host, isDesktop, campaigns, cars, brand, onSuggestion }) {
  const period = resolvePeriod(LAST30);
  const report = useHostReport(host.id, { period, preset: LAST30, filters: EMPTY_FILTERS });
  const r = report.data;
  if (report.loading) return <span className="moviq-skel" style={{ display: 'block', height: 110, borderRadius: 14, marginBottom: 20 }} />;
  if (report.error) return <div style={{ marginBottom: 20 }}><ErrorState T={T} error={report.error} onRetry={report.reload} /></div>;
  if (!r || r.unavailable) return null;
  const kpis = kpiValues(r).filter(k => OVERVIEW_KPIS.includes(k.key));
  const tips = buildSuggestions({ report: r, campaigns, cars, brand });
  return (
    <div data-testid="adv-overview" style={{ marginBottom: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <H T={T} as="h2" size="h4">Ultimi 30 giorni</H>
          <SimulatedBadge T={T} show={r.simulated} />
        </div>
        <Link to={statsPath.stats} style={{ fontFamily: T.fontBody, fontSize: 13, fontWeight: 600, color: T.ink1 }}>Tutte le statistiche</Link>
      </div>
      <KpiGrid T={T} kpis={kpis} isDesktop={isDesktop} />
      {tips.length > 0 && (
        <div style={{ marginTop: 16 }}>
          <H T={T} as="h2" size="h4" style={{ display: 'block', marginBottom: 10 }}>Suggerimenti</H>
          <Suggestions T={T} items={tips} onAction={onSuggestion} />
        </div>
      )}
    </div>
  );
}

export function AdvHome({ T: TProp }) {
  const T = TProp || THEME;
  const { host, isDesktop } = useOutletContext();
  const navigate = useNavigate();
  const list = useCampaigns(host.id);
  const profile = useAdvertiser(host.id);
  const actions = useCampaignActions(host.id, {
    onChanged: (c) => list.setData((list.data || []).map(x => (x.id === c.id ? c : x))),
    onDeleted: (c) => list.setData((list.data || []).filter(x => x.id !== c.id)),
  });
  const create = () => navigate(advPath.create);
  const campaigns = list.data || [];
  const cars = profile.data?.cars || [];
  const brand = profile.data?.brand;
  const live = campaigns.some(c => c.status !== 'draft');
  const onSuggestion = (tip) => {
    const c = campaigns.find(x => x.id === tip.campaignId);
    if (tip.action.id === 'duplicate' && c) return actions.onAction('duplicate', c);
    if (tip.action.id === 'sponsor') return navigate(`${advPath.create}?auto=${encodeURIComponent(tip.carId)}`);
    if (tip.action.id === 'stats') return navigate(statsPath.campaign(tip.campaignId));
    if (tip.action.id === 'storefront') return navigate('/noleggia/vetrina');
    return undefined;
  };

  return (
    <div style={pagePad(isDesktop)}>
      <AdvHeader T={T} isDesktop={isDesktop} title="Pubblicità" subtitle="Metti in evidenza le tue auto nei risultati di MoviQ." />
      <AdvTabs T={T} />

      {!isAdvertisingAvailable() ? <UnavailableState T={T} />
        : list.loading ? <LoadingState T={T} label="Carico le campagne…" />
        : list.error ? <ErrorState T={T} error={list.error} onRetry={list.reload} />
        : !campaigns.length ? <EmptyState T={T} isDesktop={isDesktop} onCreate={create} />
        : (
          <>
            {isAnalyticsAvailable() && live
              ? <Overview T={T} host={host} isDesktop={isDesktop} campaigns={campaigns} cars={cars} brand={brand} onSuggestion={onSuggestion} />
              : <Summary T={T} s={summarize(campaigns)} isDesktop={isDesktop} />}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 26 }}>
              {groupCampaigns(campaigns).map(g => (
                <section key={g.id} aria-labelledby={`adv-g-${g.id}`} data-group={g.id}>
                  <div id={`adv-g-${g.id}`} style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 10 }}>
                    <H T={T} as="h2" size="h4">{g.title}</H>
                    <Txt T={T} size={13} color={T.ink3}>{g.items.length}</Txt>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: isDesktop ? 'repeat(2, minmax(0, 1fr))' : '1fr', gap: 12 }}>
                    {g.items.map(c => (
                      <CampaignCard key={c.id} T={T} campaign={c} cars={cars} brand={brand} isDesktop={isDesktop} busy={actions.busyId === c.id} onAction={actions.onAction} />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          </>
        )}
      <ConfirmDialog T={T} open={!!actions.confirmDelete} tone="danger" title="Eliminare la bozza?"
        body={`«${actions.confirmDelete?.name || 'Bozza'}» verrà eliminata. Non è possibile annullare.`}
        confirmLabel="Elimina" cancelLabel="Annulla" busy={!!actions.busyId}
        onConfirm={actions.confirmDeleteNow} onClose={actions.cancelDelete} />
    </div>
  );
}

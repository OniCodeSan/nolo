import { useOutletContext } from 'react-router-dom';
import { T as THEME } from '../../../../theme/tokens.js';
import { ErrorState, LoadingState, UnavailableState, Notice, Stat } from '../../components/CampaignBits.jsx';
import { formatEuro, formatCount } from '../../services/campaignModel.js';
import { isAnalyticsAvailable } from '../analyticsService.js';
import { usePayments } from '../useStats.js';
import { AdvHeader, AdvTabs, Section, SimulatedBadge, EmptyStats, pagePad } from '../components/StatsBits.jsx';
import { PaymentsTable } from '../components/StatsTables.jsx';
import '../../i18n.js';

// /noleggia/adv/pagamenti: storico degli acquisti. Nessun pagamento reale in
// questa versione (ADV-08 di Codex): niente Stripe, nessun documento fiscale
// generato dal frontend.
export function AdvPayments({ T: TProp }) {
  const T = TProp || THEME;
  const { host, isDesktop } = useOutletContext();
  const list = usePayments(host.id);
  const rows = Array.isArray(list.data) ? list.data : [];
  const paid = rows.filter(p => p.status === 'paid' || p.status === 'partially_refunded' || p.status === 'refunded');
  const total = paid.reduce((s, p) => s + p.amountCents, 0);
  const refunds = rows.reduce((s, p) => s + p.refunds.reduce((a, r) => a + r.amountCents, 0), 0);

  let body;
  if (!isAnalyticsAvailable() || list.data?.unavailable) body = <UnavailableState T={T} />;
  else if (list.loading) body = <LoadingState T={T} label="Carico i pagamenti…" />;
  else if (list.error) body = <ErrorState T={T} error={list.error} onRetry={list.reload} />;
  else if (!rows.length) {
    body = <EmptyStats T={T} title="Nessun pagamento">Paghi una sponsorizzazione solo dopo che MoviQ l’ha approvata. I pagamenti compariranno qui con data, importo e riferimento.</EmptyStats>;
  } else {
    body = (
      <>
        <Section T={T} data-testid="adv-payments-summary" title={<>Riepilogo <SimulatedBadge T={T} show={rows.some(p => p.simulated)} /></>}>
          <div style={{ display: 'grid', gridTemplateColumns: isDesktop ? 'repeat(3, minmax(0, 1fr))' : 'repeat(2, minmax(0, 1fr))', gap: 16 }}>
            <Stat T={T} label="Totale pagato" value={formatEuro(total)} hint="Per l’intero periodo delle campagne" />
            <Stat T={T} label="Acquisti" value={formatCount(paid.length)} />
            <Stat T={T} label="Rimborsi" value={refunds ? formatEuro(refunds) : '—'} />
          </div>
        </Section>
        <Section T={T} title="Storico acquisti">
          <PaymentsTable T={T} rows={rows} isDesktop={isDesktop} />
        </Section>
      </>
    );
  }

  return (
    <div style={pagePad(isDesktop)}>
      <AdvHeader T={T} isDesktop={isDesktop} title="Pagamenti" subtitle="Acquisti delle sponsorizzazioni e documenti." />
      <AdvTabs T={T} />
      <Notice T={T} tone="info" icon="creditCard" style={{ marginBottom: 16 }}>
        Ogni sponsorizzazione si paga una volta, per tutto il periodo, dopo l’approvazione. Nessun costo aggiuntivo per clic, telefonate o messaggi. I documenti fiscali compariranno qui quando saranno disponibili.
      </Notice>
      {body}
    </div>
  );
}

import { useNavigate, useOutletContext } from 'react-router-dom';
import { Icon } from '../../../components/icons.jsx';
import { Badge, H, Txt } from '../../../components/ui.jsx';
import { ConfirmDialog } from '../../../components/ConfirmDialog.jsx';
import { T as THEME } from '../../../theme/tokens.js';
import { summarize, groupCampaigns, formatEuro, formatCount, formatCtr } from '../services/campaignModel.js';
import { isAdvertisingAvailable } from '../services/campaignService.js';
import { useAdvertiser, useCampaigns } from '../hooks/useAdvData.js';
import { useCampaignActions } from '../hooks/useCampaignActions.js';
import { Button, Panel, Stat, ErrorState, LoadingState, UnavailableState, CampaignCard, advPath } from '../components/CampaignBits.jsx';
import '../i18n.js';

// /noleggia/adv: elenco e riepilogo. La dashboard analitica completa è ADV-07.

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
      <Txt T={T} size={11} color={T.ink3} style={{ display: 'block', marginTop: 12 }}>Le statistiche dettagliate per giorno e per contatto arriveranno con la prossima versione.</Txt>
    </Panel>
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
  const pad = { padding: isDesktop ? '28px 32px 40px' : '16px 14px 40px', maxWidth: 1100, width: '100%', boxSizing: 'border-box', margin: '0 auto' };
  const campaigns = list.data || [];
  const cars = profile.data?.cars || [];
  const brand = profile.data?.brand;

  return (
    <div style={pad}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: isDesktop ? 'center' : 'flex-start', gap: 12, marginBottom: 20, flexDirection: isDesktop ? 'row' : 'column' }}>
        <div>
          <H T={T} as="h1" size={isDesktop ? 'h1' : 'h2'}>Pubblicità</H>
          <Txt T={T} size={14} color={T.ink2} style={{ display: 'block', marginTop: 4 }}>Metti in evidenza le tue auto nei risultati di MoviQ.</Txt>
        </div>
        {isAdvertisingAvailable() && campaigns.length > 0 && <Button T={T} variant="accent" size="md" icon="plus" onClick={create} full={!isDesktop}>Crea sponsorizzazione</Button>}
      </div>

      {!isAdvertisingAvailable() ? <UnavailableState T={T} />
        : list.loading ? <LoadingState T={T} label="Carico le campagne…" />
        : list.error ? <ErrorState T={T} error={list.error} onRetry={list.reload} />
        : !campaigns.length ? <EmptyState T={T} isDesktop={isDesktop} onCreate={create} />
        : (
          <>
            <Summary T={T} s={summarize(campaigns)} isDesktop={isDesktop} />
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

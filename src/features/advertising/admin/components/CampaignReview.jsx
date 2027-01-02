import { useState } from 'react';
import { Icon, CarRender } from '../../../../components/icons.jsx';
import { Txt } from '../../../../components/ui.jsx';
import { useToast } from '../../../../state/ToastContext.jsx';
import { AdPreview } from '../../components/AdPreview.jsx';
import { CTAS, FORMAT_INFO, STATUS_INFO, daysLabel } from '../../services/campaignModel.js';
import { ADMIN_ACTIONS } from '../adminModel.js';
import { campaignAction } from '../adminService.js';
import { ActionDialog } from './ActionDialog.jsx';
import { Card, Dl, SmallButton, VerificationPill, StatusPill, PAYMENT_LABEL, money, dateTime, dateOnly, count, pct } from './AdminBits.jsx';
import { safeDiv } from '../../analytics/analyticsModel.js';
import { useWidth } from '../../charts/useWidth.js';

// Pezzi condivisi da moderazione e dettaglio campagna (Super Admin e admin).

export function Previews({ T, campaign: c, isDesktop, both = true }) {
  const [device, setDevice] = useState(isDesktop ? 'desktop' : 'mobile');
  const [ref, width] = useWidth(900);
  const place = c.area?.label;
  if (both && isDesktop) {
    const side = width >= 880;
    return (
      <div ref={ref} data-testid="adm-previews" style={{ display: 'grid', gridTemplateColumns: side ? 'minmax(0, 1fr) 340px' : '1fr', gap: 14, alignItems: 'start' }}>
        <div><Txt T={T} size={11} weight={600} color={T.ink3} style={{ display: 'block', marginBottom: 6 }}>DESKTOP</Txt><AdPreview T={T} ad={c.ad} device="desktop" placeLabel={place} /></div>
        <div><Txt T={T} size={11} weight={600} color={T.ink3} style={{ display: 'block', marginBottom: 6 }}>SMARTPHONE</Txt><AdPreview T={T} ad={c.ad} device="mobile" placeLabel={place} /></div>
      </div>
    );
  }
  return <div data-testid="adm-previews"><AdPreview T={T} ad={c.ad} device={device} onDevice={setDevice} placeLabel={place} compact /></div>;
}

export function CreativeFacts({ T, campaign: c, isDesktop }) {
  const cr = c.creative || {};
  return (
    <Dl T={T} columns={isDesktop ? 3 : 2} items={[
      ['Formato', FORMAT_INFO[c.format]?.label],
      ['Titolo', cr.title || '—'],
      ['Pulsante', cr.cta ? CTAS[cr.cta] : '—'],
      ['Testo', cr.description || '—'],
      ['Destinazione', c.destination?.label || '—'],
      ['Zona', c.area ? `${c.area.label} · raggio ${c.area.radiusKm} km` : '—'],
      ['Budget', c.dailyCents ? `${money(c.dailyCents)} al giorno · ${money(c.totalCents)} in totale` : '—'],
      ['Durata', c.days ? daysLabel(c.days) : '—'],
      ['Periodo', c.start ? `${dateOnly(c.start)} – ${dateOnly(c.end)}` : 'Dal pagamento'],
    ]} />
  );
}

export function Vehicles({ T, cars = [] }) {
  if (!cars.length) return <Txt T={T} size={13} color={T.ink3}>Nessuna auto: l’annuncio promuove la vetrina.</Txt>;
  return (
    <ul data-testid="adm-vehicles" style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
      {cars.map(car => (
        <li key={car.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: 6, paddingRight: 10, border: `1px solid ${T.line}`, borderRadius: 10, background: T.surface }}>
          <span style={{ width: 54, height: 38, borderRadius: 6, overflow: 'hidden', background: T.surfaceAlt, flex: 'none' }}>
            {car.image ? <img src={car.image} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <CarRender T={T} variant={car.variant} tone={car.tone} />}
          </span>
          <Txt T={T} size={13} weight={600}>{car.brand} {car.model}{car.year ? ` · ${car.year}` : ''}</Txt>
        </li>
      ))}
    </ul>
  );
}

export function AdvertiserFacts({ T, advertiser: a, isDesktop }) {
  return (
    <Dl T={T} columns={isDesktop ? 4 : 2} items={[
      ['Noleggiatore', a.name],
      ['Verifica', <VerificationPill T={T} value={a.verification} />],
      ['Città', a.city],
      ['Iscritto dal', dateOnly(a.signupAt)],
      ['Auto pubblicate', a.fleet != null ? count(a.fleet) : '—'],
    ]} />
  );
}

export function Checks({ T, checks = [] }) {
  return (
    <ul data-testid="adm-checks" style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 6 }}>
      {checks.map(ch => (
        <li key={ch.id} data-check={ch.id} data-ok={ch.ok ? 'true' : 'false'} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span aria-hidden="true" style={{ width: 18, height: 18, borderRadius: 999, background: ch.ok ? T.greenSoft : T.coralSoft, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}>
            <Icon name={ch.ok ? 'check' : 'x'} size={11} color={ch.ok ? T.ok : T.alert} T={T} />
          </span>
          <Txt T={T} size={13} color={ch.ok ? T.ink2 : T.alert} weight={ch.ok ? 400 : 600}>{ch.label}{ch.ok ? '' : ' — da verificare'}</Txt>
        </li>
      ))}
    </ul>
  );
}

export function Performance({ T, campaign: c }) {
  return (
    <Dl T={T} columns={2} items={[
      ['Visualizzazioni', count(c.impressions)], ['Clic', count(c.clicks)], ['CTR', pct(safeDiv(c.clicks, c.impressions), 2)], ['Contatti', count(c.contacts)],
    ]} />
  );
}

export function History({ T, items = [] }) {
  if (!items.length) return <Txt T={T} size={13} color={T.ink3}>Nessun evento.</Txt>;
  return (
    <ol data-testid="adm-history" style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 8 }}>
      {[...items].reverse().map((h, i) => (
        <li key={i} style={{ display: 'grid', gridTemplateColumns: '130px minmax(0, 1fr)', gap: 10 }}>
          <Txt T={T} size={12} color={T.ink3}>{dateTime(h.at)}</Txt>
          <div style={{ minWidth: 0 }}>
            <Txt T={T} size={13} weight={600} style={{ display: 'block' }}>{STATUS_INFO[h.status]?.label || h.status}</Txt>
            {h.note && <Txt T={T} size={12} color={T.ink2} style={{ display: 'block', lineHeight: 1.4 }}>{h.note}</Txt>}
            {h.operator && <Txt T={T} size={11} color={T.ink3} style={{ display: 'block' }}>da {h.operator}</Txt>}
          </div>
        </li>
      ))}
    </ol>
  );
}

// Dati economici della campagna: solo Super Admin (il server non li invia agli altri).
export function EconomicBox({ T, campaign: c }) {
  if (!c.economic) return null;
  const e = c.economic;
  return (
    <Card T={T} testId="adm-campaign-economic" title="Ripartizione del pagamento" hint="Percentuale fissata al momento del pagamento: le modifiche successive della configurazione non la cambiano.">
      <Dl T={T} columns={3} items={[
        ['Quota Google applicata', `${new Intl.NumberFormat('it-IT', { maximumFractionDigits: 2 }).format(e.googleBps / 100)}%`],
        ['Accantonato Google', money(e.googleCents)], ['Quota interna', money(e.internalCents)],
        ['Pagata il', dateOnly(e.paidDay)], ['Valore erogato', money(e.deliveredCents)], ['Da erogare', money(Math.max(0, (c.totalCents || 0) - e.deliveredCents))],
      ]} />
    </Card>
  );
}

const DIALOG_TEXT = {
  approve: (c) => `La campagna "${c.name}" di ${c.advertiser.name} passa ad "Approvata, in attesa di pagamento". Il noleggiatore riceve la notifica e può pagare.`,
  request_changes: (c) => `La campagna torna in bozza con la tua richiesta. ${c.advertiser.name} potrà correggerla e inviarla di nuovo.`,
  reject: (c) => `La campagna torna in bozza con la motivazione del rifiuto. ${c.advertiser.name} la vedrà nel dettaglio della campagna.`,
  suspend: (c) => `La campagna smette subito di essere mostrata. I giorni già pagati non vengono recuperati automaticamente: l’eventuale rimborso si gestisce a parte.`,
  reactivate: (c) => `La campagna torna visibile se il periodo acquistato non è terminato. I giorni di sospensione non allungano il periodo.`,
};

// Pulsanti delle azioni consentite dal server (campaign.actions) con conferma.
export function useCampaignAction({ operator, onDone }) {
  const toast = useToast();
  const [pending, setPending] = useState(null);
  const open = (campaign, action) => setPending({ campaign, action });
  const dialog = (T) => {
    if (!pending) return null;
    const a = ADMIN_ACTIONS[pending.action];
    const c = pending.campaign;
    return (
      <ActionDialog T={T} open title={`${a.label}: ${c.name}`} body={DIALOG_TEXT[pending.action](c)} operator={operator}
        reasons={a.reasons} reasonRequired={a.reason} confirmLabel={a.label} tone={a.tone === 'accent' ? 'accent' : a.tone === 'alert' ? 'alert' : a.tone === 'success' ? 'success' : 'dark'}
        onClose={() => setPending(null)}
        onConfirm={async ({ reasonCode, note }) => {
          const updated = await campaignAction(c.id, { action: pending.action, reasonCode, note, expectedRevision: c.revision });
          toast.success(`${a.label}: fatto. Azione registrata.`);
          onDone?.(updated, pending.action, c);
        }} />
    );
  };
  return { open, dialog };
}

export function ActionButtons({ T, campaign: c, onAction, big }) {
  const order = ['approve', 'request_changes', 'reject', 'suspend', 'reactivate'];
  const list = order.filter(a => c.actions?.includes(a));
  if (!list.length) return <Txt T={T} size={12} color={T.ink3}>Nessuna azione disponibile in questo stato ({STATUS_INFO[c.status]?.label}).</Txt>;
  return (
    <div data-testid="adm-actions" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
      {list.map(a => (
        <SmallButton key={a} T={T} tone={ADMIN_ACTIONS[a].tone === 'accent' ? 'accent' : ADMIN_ACTIONS[a].tone} onClick={() => onAction(c, a)} testId={`adm-action-${a}`}
          style={big ? { height: 42, padding: '0 18px', fontSize: 14, letterSpacing: '0.02em' } : undefined}>
          {big ? ADMIN_ACTIONS[a].label.toUpperCase() : ADMIN_ACTIONS[a].label}
        </SmallButton>
      ))}
    </div>
  );
}

export function PaymentText({ status }) { return PAYMENT_LABEL[status] || status; }
export { StatusPill };

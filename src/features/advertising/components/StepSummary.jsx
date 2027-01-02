import { Txt } from '../../../components/ui.jsx';
import { Field, inputStyle } from '../../storefront/components/EditorFields.jsx';
import {
  FORMAT_INFO, TEXT_LIMITS, destinationFor, destinationLabel, formatEuro, formatPeriod, daysLabel, totalCents, lastDay, formatDay,
} from '../services/campaignModel.js';
import { Button, Notice } from './CampaignBits.jsx';

export const SUMMARY_MESSAGES = {
  name: { required: 'Dai un nome alla campagna.', too_long: `Massimo ${TEXT_LIMITS.name} caratteri.`, link: 'Niente link nel nome.' },
};

function Row({ T, label, children, onEdit, editLabel }) {
  return (
    <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', padding: '12px 0', borderTop: `1px solid ${T.line}` }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <Txt T={T} size={11} weight={600} color={T.ink3} style={{ display: 'block', textTransform: 'uppercase', letterSpacing: '0.08em' }}>{label}</Txt>
        <Txt T={T} size={14} style={{ display: 'block', marginTop: 3, lineHeight: 1.45 }}>{children}</Txt>
      </div>
      {onEdit && <Button T={T} variant="ghost" size="sm" icon="edit" onClick={onEdit} aria-label={editLabel}>Modifica</Button>}
    </div>
  );
}

export function scheduleText(c) {
  if (c.schedule.startMode === 'date' && c.schedule.startDate) {
    return `Dal ${formatDay(c.schedule.startDate)} al ${formatDay(lastDay(c.schedule.startDate, c.schedule.days))}`;
  }
  return 'Dal primo giorno disponibile dopo l’approvazione e il pagamento';
}

// Passaggio 5. Ogni sezione si può riaprire; il nome è modificabile qui.
export function CampaignRecap({ T, campaign: c, cars, brand, onEdit, readOnly }) {
  const byId = new Map(cars.map(x => [x.id, x]));
  const picked = c.carIds.map(id => byId.get(id)).filter(Boolean);
  const edit = (step, what) => (readOnly ? undefined : { onEdit: () => onEdit(step), editLabel: `Modifica ${what}` });
  const total = totalCents(c.dailyCents, c.schedule.days);
  return (
    <div data-testid="adv-recap">
      <Row T={T} label="Formato" {...edit(0, 'formato')}>{FORMAT_INFO[c.format]?.label || '—'}</Row>
      {(c.format === 'vehicle' || c.format === 'fleet') && (
        <Row T={T} label={picked.length === 1 ? 'Auto' : `Auto (${picked.length})`} {...edit(1, 'auto')}>
          {picked.length ? picked.map(x => `${x.brand} ${x.model}`).join(', ') : '—'}
        </Row>
      )}
      {c.format === 'display' && <Row T={T} label="Annuncio" {...edit(1, 'annuncio')}>{c.creative.title || '—'}</Row>}
      {c.format === 'brand' && <Row T={T} label="Annuncio" {...edit(1, 'annuncio')}>{brand?.name}{c.creative.description ? ` · ${c.creative.description}` : ''}</Row>}
      <Row T={T} label="Destinazione" {...edit(1, 'destinazione')}>{destinationLabel(destinationFor(c), cars)} su MoviQ</Row>
      <Row T={T} label="Zona" {...edit(2, 'zona')}>{c.area ? `${c.area.label}${c.area.region ? `, ${c.area.region}` : ''} · raggio ${c.area.radiusKm} km` : '—'}</Row>
      <Row T={T} label="Periodo" {...edit(3, 'periodo')}>{scheduleText(c)}</Row>
      <Row T={T} label="Durata" {...edit(3, 'durata')}>{c.schedule.days ? daysLabel(c.schedule.days) : '—'}</Row>
      <Row T={T} label="Investimento giornaliero" {...edit(3, 'budget')}>{c.dailyCents ? formatEuro(c.dailyCents) : '—'}</Row>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', padding: '14px 0 0', borderTop: `1px solid ${T.line}` }}>
        <Txt T={T} size={14} weight={700}>Investimento complessivo</Txt>
        <Txt T={T} size={22} weight={700} data-testid="adv-recap-total" style={{ fontFamily: T.fontDisplay }}>{total ? formatEuro(total) : '—'}</Txt>
      </div>
      <Txt T={T} size={12} color={T.ink3} style={{ display: 'block', marginTop: 4 }}>Per l’intero periodo acquistato. Nessun costo per clic, telefonate o messaggi.</Txt>
    </div>
  );
}

export function StepSummary({ T, campaign: c, cars, brand, errors, onChange, onEdit }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <Field T={T} label="Nome della campagna" counter={`${c.name.length}/${TEXT_LIMITS.name}`} error={errors.name && SUMMARY_MESSAGES.name[errors.name]}
        hint="Lo vedi solo tu, serve a ritrovarla nell’elenco.">
        <input value={c.name} maxLength={TEXT_LIMITS.name + 10} onChange={(e) => onChange({ name: e.target.value })} style={inputStyle(T, !!errors.name)} />
      </Field>
      <CampaignRecap T={T} campaign={c} cars={cars} brand={brand} onEdit={onEdit} />
      <Notice T={T} tone="accent" icon="creditCard" title="Il pagamento arriva dopo l’approvazione">
        Controlliamo l’annuncio prima di pubblicarlo. Dopo l’approvazione trovi qui la richiesta di pagamento di {formatEuro(totalCents(c.dailyCents, c.schedule.days))}: la campagna parte solo dopo il pagamento.
      </Notice>
    </div>
  );
}

export { formatPeriod };

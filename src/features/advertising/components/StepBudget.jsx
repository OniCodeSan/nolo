import { useEffect, useState } from 'react';
import { Icon } from '../../../components/icons.jsx';
import { Txt } from '../../../components/ui.jsx';
import { inputStyle } from '../../storefront/components/EditorFields.jsx';
import {
  addDays, diffDays, lastDay, formatDay, formatEuro, eurosToCents, centsToEuroInput, totalCents, daysLabel, romeToday, isIsoDate,
} from '../services/campaignModel.js';
import { Notice } from './CampaignBits.jsx';

// Passaggio 4. Minimi, proposte e massimi arrivano dall'adapter (config).
// Prezzo = budget giornaliero × giorni, pagato per l'intero periodo.
// Nessun riferimento a quote interne, margini o rotazione.

export function budgetMessages(config) {
  return {
    daily: {
      required: 'Scegli quanto investire al giorno.',
      too_low: `Il minimo è ${formatEuro(config.minDailyCents)} al giorno.`,
      too_high: config.maxDailyCents ? `Il massimo è ${formatEuro(config.maxDailyCents)} al giorno.` : 'Importo troppo alto.',
    },
    days: {
      required: 'Scegli la durata.',
      too_short: `La durata minima è ${daysLabel(config.minDays)}.`,
      too_long: `La durata massima è ${daysLabel(config.maxDays)}.`,
    },
    startDate: {
      required: 'Scegli la data di inizio.',
      too_soon: config.leadDays ? `La data più vicina è il ${formatDay(addDays(romeToday(), config.leadDays))}.` : 'La data non può essere nel passato.',
    },
  };
}

function Chip({ T, on, onClick, children, ...rest }) {
  return (
    <button type="button" role="radio" aria-checked={on} onClick={onClick} {...rest} style={{
      minWidth: 72, padding: '10px 14px', borderRadius: 12, cursor: 'pointer', fontFamily: T.fontBody, fontSize: 15, fontWeight: 700,
      background: on ? T.ink1 : T.surface, color: on ? '#fff' : T.ink1, border: `1px solid ${on ? T.ink1 : T.line}`,
    }}>{children}</button>
  );
}

const Label = ({ T, children, id }) => (
  <Txt T={T} id={id} size={12} weight={600} color={T.ink2} style={{ display: 'block', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8 }}>{children}</Txt>
);

export function StepBudget({ T, campaign: c, config, errors, onChange, isDesktop }) {
  const today = romeToday();
  const earliest = addDays(today, config.leadDays || 0);
  const messages = budgetMessages(config);
  const presetDaily = config.dailyOptionsCents.includes(c.dailyCents);
  const presetDays = config.durationOptions.includes(c.schedule.days);
  const [customDaily, setCustomDaily] = useState(!presetDaily && c.dailyCents != null);
  const [customDays, setCustomDays] = useState(!presetDays && c.schedule.days != null);
  const [dailyText, setDailyText] = useState(centsToEuroInput(c.dailyCents));
  useEffect(() => { if (!customDaily) setDailyText(centsToEuroInput(c.dailyCents)); }, [c.dailyCents, customDaily]);

  const schedule = (patch) => onChange({ schedule: { ...c.schedule, ...patch } });
  const start = c.schedule.startMode === 'date' ? c.schedule.startDate : null;
  const end = start && c.schedule.days ? lastDay(start, c.schedule.days) : null;
  const total = totalCents(c.dailyCents, c.schedule.days);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div>
        <Label T={T} id="adv-daily-l">Budget giornaliero</Label>
        <div role="radiogroup" aria-labelledby="adv-daily-l" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {config.dailyOptionsCents.map(v => (
            <Chip key={v} T={T} on={!customDaily && c.dailyCents === v} onClick={() => { setCustomDaily(false); onChange({ dailyCents: v }); }}>{formatEuro(v)}</Chip>
          ))}
          <Chip T={T} on={customDaily} onClick={() => setCustomDaily(true)}>Personalizzato</Chip>
        </div>
        {customDaily && (
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10, maxWidth: 240 }}>
            <input inputMode="decimal" aria-label="Budget giornaliero in euro" value={dailyText}
              onChange={(e) => { setDailyText(e.target.value); onChange({ dailyCents: eurosToCents(e.target.value) }); }}
              placeholder={centsToEuroInput(config.minDailyCents)} style={inputStyle(T, !!errors.daily)} />
            <Txt T={T} size={14} color={T.ink2} style={{ whiteSpace: 'nowrap' }}>€ al giorno</Txt>
          </label>
        )}
        <Txt T={T} size={11} color={T.ink3} style={{ display: 'block', marginTop: 6 }}>Minimo {formatEuro(config.minDailyCents)} al giorno.</Txt>
        {errors.daily && <Txt T={T} size={12} color={T.alert} role="alert" style={{ display: 'block', marginTop: 6 }}>{messages.daily[errors.daily]}</Txt>}
      </div>

      <div>
        <Label T={T} id="adv-days-l">Durata</Label>
        <div role="radiogroup" aria-labelledby="adv-days-l" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {config.durationOptions.map(d => (
            <Chip key={d} T={T} on={!customDays && c.schedule.days === d} onClick={() => { setCustomDays(false); schedule({ days: d }); }}>{daysLabel(d)}</Chip>
          ))}
          <Chip T={T} on={customDays} onClick={() => setCustomDays(true)}>Personalizzata</Chip>
        </div>
        {customDays && (
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10, maxWidth: 240 }}>
            <input type="number" min={config.minDays} max={config.maxDays} step={1} aria-label="Durata in giorni" value={c.schedule.days ?? ''}
              onChange={(e) => schedule({ days: e.target.value === '' ? null : Math.trunc(Number(e.target.value)) })} style={inputStyle(T, !!errors.days)} />
            <Txt T={T} size={14} color={T.ink2}>giorni</Txt>
          </label>
        )}
        <Txt T={T} size={11} color={T.ink3} style={{ display: 'block', marginTop: 6 }}>Minimo {daysLabel(config.minDays)}.</Txt>
        {errors.days && <Txt T={T} size={12} color={T.alert} role="alert" style={{ display: 'block', marginTop: 6 }}>{messages.days[errors.days]}</Txt>}
      </div>

      <div>
        <Label T={T} id="adv-start-l">Quando iniziare</Label>
        <div role="radiogroup" aria-labelledby="adv-start-l" style={{ display: 'grid', gap: 8 }}>
          {[
            ['asap', 'Appena approvata', 'Parte dal primo giorno disponibile dopo l’approvazione e il pagamento.'],
            ['date', 'Scegli le date', 'Indica il giorno di inizio. Ti chiederemo il pagamento prima di quella data.'],
          ].map(([mode, title, hint]) => {
            const on = c.schedule.startMode === mode;
            return (
              <button key={mode} type="button" role="radio" aria-checked={on}
                onClick={() => schedule(mode === 'date' ? { startMode: 'date', startDate: c.schedule.startDate && c.schedule.startDate >= earliest ? c.schedule.startDate : earliest } : { startMode: 'asap' })}
                style={{ display: 'flex', gap: 10, alignItems: 'flex-start', textAlign: 'left', padding: 12, cursor: 'pointer', background: on ? T.accentSoft : T.surface, border: `1px solid ${on ? T.accent : T.line}`, borderRadius: 12, fontFamily: T.fontBody }}>
                <span aria-hidden="true" style={{ marginTop: 2, width: 16, height: 16, borderRadius: '50%', border: `2px solid ${T.ink1}`, background: on ? T.ink1 : 'transparent', boxShadow: on ? `inset 0 0 0 3px ${T.accentSoft}` : 'none', flex: 'none' }} />
                <span><Txt T={T} size={14} weight={700} style={{ display: 'block' }}>{title}</Txt><Txt T={T} size={12} color={T.ink2}>{hint}</Txt></span>
              </button>
            );
          })}
        </div>
        {c.schedule.startMode === 'date' && (
          <div style={{ display: 'grid', gridTemplateColumns: isDesktop ? '1fr 1fr' : '1fr 1fr', gap: 10, marginTop: 12 }}>
            <label>
              <Txt T={T} size={12} weight={600} color={T.ink2} style={{ display: 'block', marginBottom: 6 }}>Data di inizio</Txt>
              <input type="date" aria-label="Data di inizio" min={earliest} value={c.schedule.startDate || ''}
                onChange={(e) => schedule({ startDate: e.target.value || null })} style={inputStyle(T, !!errors.startDate)} />
            </label>
            <label>
              <Txt T={T} size={12} weight={600} color={T.ink2} style={{ display: 'block', marginBottom: 6 }}>Data di fine</Txt>
              <input type="date" aria-label="Data di fine" min={start || earliest} value={end || ''}
                onChange={(e) => {
                  const v = e.target.value;
                  if (!isIsoDate(v) || !start) return;
                  const days = diffDays(start, v) + 1;
                  if (days > 0) { setCustomDays(!config.durationOptions.includes(days)); schedule({ days }); }
                }} style={inputStyle(T)} />
            </label>
          </div>
        )}
        {errors.startDate && <Txt T={T} size={12} color={T.alert} role="alert" style={{ display: 'block', marginTop: 6 }}>{messages.startDate[errors.startDate]}</Txt>}
      </div>

      <div data-testid="adv-total" aria-live="polite" style={{ padding: 16, borderRadius: 14, background: T.ink1, color: '#fff' }}>
        <Txt T={T} size={13} color="rgba(255,255,255,0.75)" style={{ display: 'block' }}>
          {c.dailyCents > 0 && c.schedule.days > 0 ? `${formatEuro(c.dailyCents)} al giorno × ${daysLabel(c.schedule.days)}` : 'Scegli budget e durata'}
        </Txt>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginTop: 4 }}>
          <Txt T={T} size={30} weight={700} color="#fff" style={{ fontFamily: T.fontDisplay, letterSpacing: '-0.02em' }}>Totale {total ? formatEuro(total) : '—'}</Txt>
        </div>
        <Txt T={T} size={12} color="rgba(255,255,255,0.75)" style={{ display: 'block', marginTop: 4 }}>
          Importo unico per l’intero periodo{start && end ? `, dal ${formatDay(start)} al ${formatDay(end)}` : ''}. Paghi solo dopo l’approvazione dell’annuncio.
        </Txt>
      </div>

      <div style={{ display: 'grid', gap: 8 }}>
        <Notice T={T} icon="check">Nessun costo aggiuntivo per clic, telefonate o messaggi WhatsApp.</Notice>
        <Notice T={T} icon="eye">La visibilità dipende dalle ricerche nella zona: non possiamo garantire un numero di visualizzazioni, clienti o prenotazioni.</Notice>
        <Txt T={T} size={12} color={T.ink3} style={{ display: 'flex', gap: 6, alignItems: 'flex-start', lineHeight: 1.5 }}>
          <Icon name="search" size={13} color={T.ink3} T={T} />
          La tua sponsorizzazione contribuisce anche alle campagne Google Ads di MoviQ nella zona selezionata.
        </Txt>
      </div>
    </div>
  );
}

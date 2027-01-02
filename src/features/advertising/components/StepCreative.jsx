import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon, CarRender } from '../../../components/icons.jsx';
import { Badge, Txt } from '../../../components/ui.jsx';
import { validateImageFile } from '../../../lib/cloudinary.js';
import { Field, inputStyle } from '../../storefront/components/EditorFields.jsx';
import { ImageCropper } from '../../storefront/components/ImageCropper.jsx';
import { StoreLogo } from '../../storefront/components/StorefrontHero.jsx';
import { FORMATS, FORMAT_INFO, CTAS, DESTINATIONS, TEXT_LIMITS } from '../services/campaignModel.js';
import { Button, Notice } from './CampaignBits.jsx';

// Passaggi 1 e 2 della creazione guidata.

export const DISPLAY_CROP = {
  aspect: 1.5, width: 1200, height: 800, type: 'image/jpeg',
  title: 'Ritaglia la grafica', hint: 'La grafica appare come le foto delle auto nei risultati: formato 3:2.',
};

export const CREATIVE_MESSAGES = {
  format: 'Scegli cosa vuoi promuovere.',
  cars: {
    pick_one: 'Scegli l’auto da promuovere.',
    pick_two: 'Scegli almeno 2 auto.',
    too_many: 'Hai scelto troppe auto.',
    not_owned: 'Puoi promuovere solo le tue auto pubblicate.',
  },
  image: 'Carica la grafica della promozione.',
  title: { required: 'Scrivi un titolo.', too_long: `Massimo ${TEXT_LIMITS.title} caratteri.`, link: 'Niente link o indirizzi web: l’annuncio porta solo a pagine MoviQ.' },
  description: { too_long: `Massimo ${TEXT_LIMITS.description} caratteri.`, link: 'Niente link o indirizzi web: l’annuncio porta solo a pagine MoviQ.' },
  cta: 'Scegli il testo del pulsante.',
  destination: { required: 'Scegli dove porta l’annuncio.', vehicle: 'Scegli una delle tue auto pubblicate.' },
};

const msg = (group, code) => (typeof CREATIVE_MESSAGES[group] === 'string' ? CREATIVE_MESSAGES[group] : CREATIVE_MESSAGES[group]?.[code]);

function FormatArt({ T, format }) {
  if (format === 'vehicle') return <div style={{ width: 88, height: 52 }}><CarRender T={T} variant="hatch" /></div>;
  if (format === 'fleet') {
    return (
      <div style={{ position: 'relative', width: 96, height: 52 }}>
        <div style={{ position: 'absolute', left: 0, top: 6, width: 60, height: 38, opacity: 0.55 }}><CarRender T={T} variant="sedan" /></div>
        <div style={{ position: 'absolute', left: 30, top: 0, width: 66, height: 44 }}><CarRender T={T} variant="hatch" tone="colored" /></div>
      </div>
    );
  }
  if (format === 'brand') return <StoreLogo T={T} store={{ name: 'Auto Noleggio' }} size={48} />;
  return (
    <span style={{ width: 72, height: 48, borderRadius: 10, background: T.accentSoft, border: `2px dashed ${T.accentDeep}`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <Icon name="sparkle" size={22} color={T.accentDeep} T={T} />
    </span>
  );
}

export function StepFormat({ T, value, onChange, error, isDesktop }) {
  return (
    <div>
      <div role="radiogroup" aria-label="Cosa vuoi promuovere?" style={{ display: 'grid', gridTemplateColumns: isDesktop ? '1fr 1fr' : '1fr', gap: 12 }}>
        {FORMATS.map(f => {
          const info = FORMAT_INFO[f];
          const on = value === f;
          return (
            <button key={f} type="button" role="radio" aria-checked={on} onClick={() => onChange(f)} data-format={f} style={{
              display: 'flex', alignItems: 'center', gap: 14, padding: 16, textAlign: 'left', cursor: 'pointer',
              background: on ? T.accentSoft : T.surface, border: `2px solid ${on ? T.accent : T.line}`, borderRadius: 14,
              fontFamily: T.fontBody, color: T.ink1, minHeight: 92,
            }}>
              <span style={{ flex: 'none', width: 96, display: 'flex', justifyContent: 'center' }}><FormatArt T={T} format={f} /></span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <Txt T={T} size={15} weight={700} style={{ display: 'block' }}>{info.label}</Txt>
                <Txt T={T} size={13} color={T.ink2} style={{ display: 'block', marginTop: 2, lineHeight: 1.4 }}>{info.hint}</Txt>
              </span>
              <span aria-hidden="true" style={{ flex: 'none', width: 22, height: 22, borderRadius: '50%', border: `2px solid ${on ? T.ink1 : T.lineStrong}`, background: on ? T.ink1 : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {on && <Icon name="check" size={12} color="#fff" T={T} />}
              </span>
            </button>
          );
        })}
      </div>
      {error && <Txt T={T} size={12} color={T.alert} role="alert" style={{ display: 'block', marginTop: 10 }}>{CREATIVE_MESSAGES.format}</Txt>}
    </div>
  );
}

// ─── Auto ────────────────────────────────────────────────────────────────

function CarThumb({ T, car, w = 76 }) {
  const img = car.images?.[0];
  return (
    <span style={{ width: w, height: Math.round(w / 1.5), flex: 'none', borderRadius: 8, overflow: 'hidden', background: T.surfaceAlt, display: 'block' }}>
      {img ? <img src={img.url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <CarRender T={T} variant={car.variant} tone={car.tone} />}
    </span>
  );
}

function NoCars({ T }) {
  return (
    <Notice T={T} tone="accent" icon="car" title="Non hai ancora auto pubblicate"
      action={<Link to="/noleggia/veicoli" style={{ fontFamily: T.fontBody, fontSize: 13, fontWeight: 600, color: T.ink1 }}>Vai alla flotta</Link>}>
      Pubblica almeno un’auto per promuoverla. Nel frattempo puoi promuovere il tuo autonoleggio o una promozione.
    </Notice>
  );
}

function CarSearch({ T, value, onChange }) {
  return (
    <label style={{ position: 'relative', display: 'block', marginBottom: 12 }}>
      <span style={{ position: 'absolute', left: 12, top: 12 }}><Icon name="search" size={16} color={T.ink3} T={T} /></span>
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder="Cerca per marca o modello" aria-label="Cerca per marca o modello"
        style={{ ...inputStyle(T), paddingLeft: 36 }} />
    </label>
  );
}

const matches = (car, q) => !q || `${car.brand} ${car.model} ${car.year || ''}`.toLowerCase().includes(q.toLowerCase().trim());

export function VehiclePicker({ T, cars, value, onChange, error }) {
  const [q, setQ] = useState('');
  const list = cars.filter(c => matches(c, q));
  if (!cars.length) return <NoCars T={T} />;
  return (
    <div>
      {cars.length > 3 && <CarSearch T={T} value={q} onChange={setQ} />}
      <div role="radiogroup" aria-label="Auto da promuovere" style={{ display: 'grid', gap: 8 }}>
        {list.map(car => {
          const on = value[0] === car.id;
          return (
            <button key={car.id} type="button" role="radio" aria-checked={on} onClick={() => onChange([car.id])} style={{
              display: 'flex', alignItems: 'center', gap: 12, padding: 10, textAlign: 'left', cursor: 'pointer',
              background: on ? T.accentSoft : T.surface, border: `1px solid ${on ? T.accent : T.line}`, borderRadius: 12, fontFamily: T.fontBody,
            }}>
              <CarThumb T={T} car={car} />
              <span style={{ flex: 1, minWidth: 0 }}>
                <Txt T={T} size={14} weight={600} style={{ display: 'block' }}>{car.brand} {car.model}{car.year ? ` · ${car.year}` : ''}</Txt>
                <Txt T={T} size={12} color={T.ink2}>{car.pricePerDay != null ? `${car.pricePerDay}€/giorno · prezzo attuale` : 'Prezzo non indicato'}</Txt>
              </span>
              {on && <Icon name="check" size={18} color={T.ink1} T={T} />}
            </button>
          );
        })}
        {!list.length && <Txt T={T} size={13} color={T.ink3}>Nessuna auto corrisponde alla ricerca.</Txt>}
      </div>
      <Txt T={T} size={11} color={T.ink3} style={{ display: 'block', marginTop: 8 }}>Nell’annuncio usiamo la foto principale e il prezzo attuale dell’auto: se li cambi, l’annuncio si aggiorna.</Txt>
      {error && <Txt T={T} size={12} color={T.alert} role="alert" style={{ display: 'block', marginTop: 8 }}>{msg('cars', error)}</Txt>}
    </div>
  );
}

export function FleetPicker({ T, cars, value, onChange, error, max }) {
  const [q, setQ] = useState('');
  if (!cars.length) return <NoCars T={T} />;
  const byId = new Map(cars.map(c => [c.id, c]));
  const toggle = (id) => onChange(value.includes(id) ? value.filter(x => x !== id) : value.length >= max ? value : [...value, id]);
  const move = (id, dir) => {
    const i = value.indexOf(id), j = i + dir;
    if (i < 0 || j < 0 || j >= value.length) return;
    const next = [...value]; [next[i], next[j]] = [next[j], next[i]]; onChange(next);
  };
  const list = cars.filter(c => matches(c, q));
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
        <Txt T={T} size={13} weight={600} aria-live="polite">{value.length} di {Math.min(max, cars.length)} auto selezionate</Txt>
        {value.length > 0 && <Button T={T} variant="ghost" size="sm" onClick={() => onChange([])}>Deseleziona</Button>}
      </div>
      {cars.length > 3 && <CarSearch T={T} value={q} onChange={setQ} />}
      <div style={{ display: 'grid', gap: 8 }}>
        {list.map(car => {
          const on = value.includes(car.id);
          return (
            <label key={car.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 10, cursor: 'pointer', background: on ? T.accentSoft : T.surface, border: `1px solid ${on ? T.accent : T.line}`, borderRadius: 12 }}>
              <input type="checkbox" checked={on} disabled={!on && value.length >= max} onChange={() => toggle(car.id)} aria-label={`${car.brand} ${car.model}`} style={{ accentColor: T.ink1, width: 18, height: 18 }} />
              <CarThumb T={T} car={car} w={64} />
              <span style={{ flex: 1, minWidth: 0 }}>
                <Txt T={T} size={14} weight={600} style={{ display: 'block' }}>{car.brand} {car.model}{car.year ? ` · ${car.year}` : ''}</Txt>
                <Txt T={T} size={12} color={T.ink2}>{car.pricePerDay != null ? `${car.pricePerDay}€/giorno` : 'Prezzo non indicato'}</Txt>
              </span>
            </label>
          );
        })}
      </div>
      {value.length > 1 && (
        <div style={{ marginTop: 16 }}>
          <Txt T={T} size={12} weight={600} color={T.ink2} style={{ display: 'block', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 6 }}>Ordine nel carosello</Txt>
          <ol data-testid="adv-fleet-order" style={{ margin: 0, padding: 0, listStyle: 'none', display: 'grid', gap: 6 }}>
            {value.map((id, i) => {
              const car = byId.get(id);
              if (!car) return null;
              return (
                <li key={id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px', background: T.bg, borderRadius: 10 }}>
                  <Badge T={T} tone="dark">{i + 1}</Badge>
                  <Txt T={T} size={13} style={{ flex: 1 }}>{car.brand} {car.model}</Txt>
                  <Button T={T} variant="ghost" size="sm" disabled={i === 0} onClick={() => move(id, -1)} aria-label={`Sposta prima ${car.brand} ${car.model}`} style={{ padding: 6 }}><Icon name="chevronUp" size={16} T={T} /></Button>
                  <Button T={T} variant="ghost" size="sm" disabled={i === value.length - 1} onClick={() => move(id, 1)} aria-label={`Sposta dopo ${car.brand} ${car.model}`} style={{ padding: 6 }}><Icon name="chevronDown" size={16} T={T} /></Button>
                </li>
              );
            })}
          </ol>
        </div>
      )}
      {error && <Txt T={T} size={12} color={T.alert} role="alert" style={{ display: 'block', marginTop: 8 }}>{msg('cars', error)}</Txt>}
    </div>
  );
}

// ─── Autonoleggio ────────────────────────────────────────────────────────

function Counter(len, max) { return `${len}/${max}`; }

export function BrandEditor({ T, brand, creative, onChange, errors }) {
  const desc = creative.description;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', gap: 14, alignItems: 'center', padding: 14, background: T.bg, borderRadius: 12 }}>
        <StoreLogo T={T} store={brand} size={56} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <Txt T={T} size={15} weight={700} style={{ display: 'block' }}>{brand.name}</Txt>
          <Txt T={T} size={12} color={T.ink2} style={{ display: 'block', marginTop: 2 }}>
            Logo {brand.logoUrl ? 'caricato' : 'non caricato'} · copertina {brand.coverUrl ? 'caricata' : 'non caricata'}
          </Txt>
          <div style={{ display: 'flex', gap: 12, marginTop: 6, flexWrap: 'wrap' }}>
            {brand.published && <Link to={`/autonoleggio/${encodeURIComponent(brand.slug)}`} style={{ fontFamily: T.fontBody, fontSize: 13, fontWeight: 600, color: T.ink1 }}>Vedi la vetrina pubblica</Link>}
            <Link to="/noleggia/vetrina" style={{ fontFamily: T.fontBody, fontSize: 13, fontWeight: 600, color: T.ink1 }}>Modifica logo e copertina</Link>
          </div>
        </div>
      </div>
      {!brand.published && (
        <Notice T={T} tone="accent" icon="home" title="La tua vetrina non è ancora pubblicata">
          L’annuncio porta alla pagina del tuo autonoleggio su MoviQ. Pubblica la vetrina per mostrare logo, copertina e descrizione.
        </Notice>
      )}
      <Field T={T} label="Descrizione breve" counter={Counter(desc.length, TEXT_LIMITS.description)} error={errors.description && msg('description', errors.description)}
        hint="Una frase che convinca a scegliere te. Es. «Consegna in stazione, nessuna cauzione sulle citycar».">
        <textarea rows={3} value={desc} maxLength={TEXT_LIMITS.description + 20} onChange={(e) => onChange({ description: e.target.value })}
          placeholder={brand.tagline || 'Perché noleggiare da te?'} style={{ ...inputStyle(T, !!errors.description), resize: 'vertical' }} />
      </Field>
    </div>
  );
}

// ─── Promozione con grafica ──────────────────────────────────────────────

function ImageUpload({ T, value, onUpload, error }) {
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState(null);
  const shown = localError || error;
  return (
    <div style={{ marginBottom: 14 }}>
      <Txt T={T} size={12} weight={600} color={T.ink2} style={{ display: 'block', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 6 }}>Grafica</Txt>
      <div style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap' }}>
        <div style={{ width: 150, aspectRatio: '1.5 / 1', borderRadius: 10, overflow: 'hidden', background: T.surfaceAlt, border: `1px dashed ${T.lineStrong}`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          {value ? <img src={value} alt="Grafica attuale" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <Txt T={T} size={11} color={T.ink3}>Nessuna grafica</Txt>}
        </div>
        <Button T={T} variant="outline" size="sm" icon="plus" disabled={busy} onClick={() => inputRef.current?.click()}>
          {busy ? 'Carico…' : value ? 'Sostituisci' : 'Carica grafica'}
        </Button>
        <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" hidden aria-label="Grafica della promozione"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            const err = validateImageFile(f);
            setLocalError(err);
            if (!err) setFile(f);
          }} />
      </div>
      <Txt T={T} size={11} color={T.ink3} style={{ display: 'block', marginTop: 6 }}>JPG, PNG o WebP, almeno 1200×800 px. La grafica viene controllata prima della pubblicazione.</Txt>
      {shown && <Txt T={T} size={12} color={T.alert} role="alert" style={{ display: 'block', marginTop: 6 }}>{shown}</Txt>}
      {file && (
        <ImageCropper T={T} file={file} kind="display" preset={DISPLAY_CROP}
          onCancel={() => setFile(null)}
          onConfirm={async (cropped) => {
            setFile(null);
            setBusy(true);
            try { await onUpload(cropped); setLocalError(null); }
            catch (err) { setLocalError(err.message || 'Caricamento non riuscito.'); }
            finally { setBusy(false); }
          }} />
      )}
    </div>
  );
}

export function DisplayEditor({ T, creative, cars, onChange, onUpload, errors }) {
  const dest = creative.destination || { type: 'store' };
  const choice = (on) => ({
    padding: '8px 12px', borderRadius: 999, cursor: 'pointer', fontFamily: T.fontBody, fontSize: 13, fontWeight: 600,
    background: on ? T.ink1 : T.surface, color: on ? '#fff' : T.ink1, border: `1px solid ${on ? T.ink1 : T.line}`,
  });
  return (
    <div>
      <ImageUpload T={T} value={creative.imageUrl} onUpload={onUpload} error={errors.image && msg('image')} />
      <Field T={T} label="Titolo" counter={Counter(creative.title.length, TEXT_LIMITS.title)} error={errors.title && msg('title', errors.title)}>
        <input value={creative.title} maxLength={TEXT_LIMITS.title + 20} onChange={(e) => onChange({ title: e.target.value })}
          placeholder="Es. Weekend in citycar a 25€ al giorno" style={inputStyle(T, !!errors.title)} />
      </Field>
      <Field T={T} label="Descrizione" counter={Counter(creative.description.length, TEXT_LIMITS.description)} error={errors.description && msg('description', errors.description)}>
        <textarea rows={3} value={creative.description} maxLength={TEXT_LIMITS.description + 20} onChange={(e) => onChange({ description: e.target.value })}
          placeholder="Es. Dal venerdì al lunedì, chilometri illimitati e consegna in stazione." style={{ ...inputStyle(T, !!errors.description), resize: 'vertical' }} />
      </Field>
      <fieldset style={{ border: 'none', padding: 0, margin: '0 0 14px' }}>
        <legend style={{ padding: 0, marginBottom: 6 }}><Txt T={T} size={12} weight={600} color={T.ink2} style={{ textTransform: 'uppercase', letterSpacing: '0.08em' }}>Pulsante</Txt></legend>
        <div role="radiogroup" aria-label="Testo del pulsante" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {Object.entries(CTAS).map(([id, label]) => (
            <button key={id} type="button" role="radio" aria-checked={creative.cta === id} onClick={() => onChange({ cta: id })} style={choice(creative.cta === id)}>{label}</button>
          ))}
        </div>
        {errors.cta && <Txt T={T} size={12} color={T.alert} role="alert" style={{ display: 'block', marginTop: 6 }}>{msg('cta')}</Txt>}
      </fieldset>
      <fieldset style={{ border: 'none', padding: 0, margin: 0 }}>
        <legend style={{ padding: 0, marginBottom: 6 }}><Txt T={T} size={12} weight={600} color={T.ink2} style={{ textTransform: 'uppercase', letterSpacing: '0.08em' }}>Dove porta l’annuncio</Txt></legend>
        <div role="radiogroup" aria-label="Destinazione" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {Object.entries(DESTINATIONS).map(([id, d]) => (
            <button key={id} type="button" role="radio" aria-checked={dest.type === id} disabled={id === 'vehicle' && !cars.length}
              onClick={() => onChange({ destination: { type: id, carId: id === 'vehicle' ? dest.carId || cars[0]?.id || null : null } })} style={choice(dest.type === id)}>{d.label}</button>
          ))}
        </div>
        {dest.type === 'vehicle' && (
          <select aria-label="Auto di destinazione" value={dest.carId || ''} onChange={(e) => onChange({ destination: { type: 'vehicle', carId: e.target.value } })} style={{ ...inputStyle(T, !!errors.destination), marginTop: 10 }}>
            {cars.map(c => <option key={c.id} value={c.id}>{c.brand} {c.model}{c.year ? ` · ${c.year}` : ''}</option>)}
          </select>
        )}
        <Txt T={T} size={11} color={T.ink3} style={{ display: 'block', marginTop: 8 }}>Gli annunci portano solo a pagine di MoviQ. Non sono ammessi link a siti esterni.</Txt>
        {errors.destination && <Txt T={T} size={12} color={T.alert} role="alert" style={{ display: 'block', marginTop: 6 }}>{msg('destination', errors.destination)}</Txt>}
      </fieldset>
    </div>
  );
}

export function StepCreative({ T, campaign: c, brand, cars, config, errors, onChange, onCreative, onUpload }) {
  if (c.format === 'vehicle') return <VehiclePicker T={T} cars={cars} value={c.carIds} onChange={(carIds) => onChange({ carIds })} error={errors.cars} />;
  if (c.format === 'fleet') return <FleetPicker T={T} cars={cars} value={c.carIds} max={config.maxFleetCars || 10} onChange={(carIds) => onChange({ carIds })} error={errors.cars} />;
  if (c.format === 'brand') return <BrandEditor T={T} brand={brand} creative={c.creative} onChange={onCreative} errors={errors} />;
  if (c.format === 'display') return <DisplayEditor T={T} creative={c.creative} cars={cars} onChange={onCreative} onUpload={onUpload} errors={errors} />;
  return <Txt T={T} size={14} color={T.ink2}>Torna al passaggio precedente e scegli cosa promuovere.</Txt>;
}

export const useCarsById = (cars) => useMemo(() => new Map(cars.map(c => [c.id, c])), [cars]);

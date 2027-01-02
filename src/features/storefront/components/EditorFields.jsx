import { useEffect, useRef, useState } from 'react';
import { Icon, CarRender } from '../../../components/icons.jsx';
import { Button, H, Txt, Badge } from '../../../components/ui.jsx';
import { validateImageFile, cldUrl } from '../../../lib/cloudinary.js';
import { DAYS, MAX_FEATURED, LIMITS, slugify, storefrontPath } from '../services/storefrontModel.js';
import { checkSlug } from '../services/storefrontService.js';
import { ImageCropper } from './ImageCropper.jsx';

// Stessi mattoni visivi di src/routes/host/HostProfile.jsx.

export const inputStyle = (T, invalid) => ({
  width: '100%', boxSizing: 'border-box', padding: '10px 12px', minHeight: 42,
  background: T.surface, border: `1px solid ${invalid ? T.alert : T.line}`, borderRadius: 8,
  fontFamily: T.fontBody, fontSize: 14, color: T.ink1,
});

export function EditorSection({ T, id, step, title, hint, done, children }) {
  return (
    <section id={id} aria-labelledby={`${id}-t`} style={{ background: T.surface, border: `1px solid ${T.line}`, borderRadius: 14, padding: 22, boxShadow: T.sh.soft, scrollMarginTop: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <span aria-hidden="true" style={{
          width: 28, height: 28, borderRadius: '50%', flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: done ? T.green : T.surfaceAlt, color: done ? '#fff' : T.ink2, fontFamily: T.fontBody, fontSize: 13, fontWeight: 700,
        }}>{done ? <Icon name="check" size={14} color="#fff" T={T} /> : step}</span>
        <div id={`${id}-t`}><H T={T} as="h2" size="h4">{title}</H></div>
      </div>
      {hint && <Txt T={T} size={13} color={T.ink2} style={{ display: 'block', marginTop: 6, lineHeight: 1.55 }}>{hint}</Txt>}
      <div style={{ marginTop: 16 }}>{children}</div>
    </section>
  );
}

export function Field({ T, label, hint, error, children, counter }) {
  return (
    <label style={{ display: 'block', marginBottom: 14 }}>
      <span style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginBottom: 6 }}>
        <Txt T={T} size={12} weight={600} color={T.ink2} style={{ textTransform: 'uppercase', letterSpacing: '0.08em' }}>{label}</Txt>
        {counter && <Txt T={T} size={11} color={T.ink3}>{counter}</Txt>}
      </span>
      {children}
      {error
        ? <Txt T={T} size={12} color={T.alert} role="alert" style={{ display: 'block', marginTop: 4 }}>{error}</Txt>
        : hint && <Txt T={T} size={11} color={T.ink3} style={{ display: 'block', marginTop: 4, lineHeight: 1.45 }}>{hint}</Txt>}
    </label>
  );
}

export function Check({ T, checked, onChange, children, hint }) {
  return (
    <label style={{
      display: 'flex', alignItems: 'flex-start', gap: 10, padding: 12,
      background: checked ? T.accentSoft : T.surfaceAlt, border: `1px solid ${checked ? T.accent : T.line}`,
      borderRadius: 10, cursor: 'pointer',
    }}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} style={{ marginTop: 2, accentColor: T.ink1 }} />
      <span style={{ flex: 1 }}>
        <Txt T={T} size={14} weight={600} style={{ display: 'block' }}>{children}</Txt>
        {hint && <Txt T={T} size={12} color={T.ink2} style={{ display: 'block', marginTop: 2 }}>{hint}</Txt>}
      </span>
    </label>
  );
}

// ─── Immagini ────────────────────────────────────────────────────────────

export function ImageField({ T, kind, label, hint, value, onUpload, onRemove, disabled }) {
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const isLogo = kind === 'logo';
  return (
    <div style={{ marginBottom: 16 }}>
      <Txt T={T} size={12} weight={600} color={T.ink2} style={{ display: 'block', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 6 }}>{label}</Txt>
      <div style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap' }}>
        <div style={{
          width: isLogo ? 88 : 220, height: isLogo ? 88 : 74, flex: 'none', borderRadius: isLogo ? 20 : 10, overflow: 'hidden',
          background: T.surfaceAlt, border: `1px dashed ${T.lineStrong}`, display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          {value
            ? <img src={value} alt={isLogo ? 'Logo attuale' : 'Copertina attuale'} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            : <Txt T={T} size={11} color={T.ink3}>{isLogo ? 'Nessun logo' : 'Nessuna copertina'}</Txt>}
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Button T={T} variant="outline" size="sm" icon="plus" disabled={disabled || busy} onClick={() => inputRef.current?.click()}>
            {busy ? 'Carico…' : value ? 'Sostituisci' : 'Carica'}
          </Button>
          {value && <Button T={T} variant="ghost" size="sm" icon="x" disabled={disabled || busy} onClick={onRemove}>Rimuovi</Button>}
        </div>
        <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" hidden aria-label={label}
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            const err = validateImageFile(f);
            setError(err);
            if (!err) setFile(f);
          }} />
      </div>
      {error
        ? <Txt T={T} size={12} color={T.alert} role="alert" style={{ display: 'block', marginTop: 6 }}>{error}</Txt>
        : hint && <Txt T={T} size={11} color={T.ink3} style={{ display: 'block', marginTop: 6 }}>{hint}</Txt>}
      {file && (
        <ImageCropper T={T} file={file} kind={kind}
          onCancel={() => setFile(null)}
          onConfirm={async (cropped) => {
            setFile(null);
            setBusy(true);
            try { await onUpload(cropped); setError(null); }
            catch (err) { setError(err.message || 'Caricamento non riuscito.'); }
            finally { setBusy(false); }
          }} />
      )}
    </div>
  );
}

// ─── Indirizzo della pagina ──────────────────────────────────────────────

const SLUG_MESSAGES = {
  required: 'Scegli un indirizzo.',
  too_short: 'Almeno 3 caratteri.',
  too_long: 'Massimo 60 caratteri.',
  format: 'Solo lettere minuscole, numeri e trattini.',
  reserved: 'Questo indirizzo è riservato.',
  taken: 'Indirizzo già usato da un altro noleggiatore.',
};

export function SlugField({ T, hostId, value, onChange, error, publishedSlug }) {
  const [status, setStatus] = useState(null); // null | 'checking' | 'ok' | codice errore
  useEffect(() => {
    if (!value) { setStatus('required'); return; }
    setStatus('checking');
    const id = setTimeout(() => {
      checkSlug(value, hostId).then(err => setStatus(err || 'ok')).catch(() => setStatus(null));
    }, 350);
    return () => clearTimeout(id);
  }, [value, hostId]);
  const message = error ? SLUG_MESSAGES[error] : status && status !== 'ok' && status !== 'checking' ? SLUG_MESSAGES[status] : null;
  return (
    <Field T={T} label="Indirizzo della vetrina" error={message}
      hint={publishedSlug && publishedSlug !== value
        ? `Dopo la pubblicazione il vecchio indirizzo moviq.it${storefrontPath(publishedSlug)} smetterà di funzionare. Il link con l'identificativo del noleggiatore porta sempre alla vetrina.`
        : 'È il link da condividere e da usare nelle campagne.'}>
      <div style={{ display: 'flex', alignItems: 'stretch', border: `1px solid ${message ? T.alert : T.line}`, borderRadius: 8, overflow: 'hidden', background: T.surface }}>
        <span style={{ padding: '10px 10px', background: T.surfaceAlt, fontFamily: T.fontMono, fontSize: 12, color: T.ink2, display: 'flex', alignItems: 'center', whiteSpace: 'nowrap' }}>moviq.it/autonoleggio/</span>
        <input value={value} aria-invalid={!!message} spellCheck={false} autoCapitalize="none"
          onChange={(e) => onChange(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-').slice(0, 60))}
          onBlur={(e) => onChange(slugify(e.target.value))}
          style={{ ...inputStyle(T), border: 'none', borderRadius: 0, fontFamily: T.fontMono, fontSize: 13, minWidth: 0 }} />
        <span aria-live="polite" style={{ display: 'flex', alignItems: 'center', padding: '0 10px' }}>
          {status === 'checking' && <Txt T={T} size={11} color={T.ink3}>verifico…</Txt>}
          {status === 'ok' && !error && <Badge T={T} tone="success" icon="check">libero</Badge>}
        </span>
      </div>
    </Field>
  );
}

// ─── Orari ───────────────────────────────────────────────────────────────

const DAY_LABEL = { mon: 'Lunedì', tue: 'Martedì', wed: 'Mercoledì', thu: 'Giovedì', fri: 'Venerdì', sat: 'Sabato', sun: 'Domenica' };
const HOUR_ERRORS = { format: 'Orario non valido', order: 'L’apertura deve precedere la chiusura', overlap: 'Le fasce si sovrappongono', too_many: 'Massimo due fasce' };

export function HoursEditor({ T, hours, onChange, errors = {}, isDesktop }) {
  const setDay = (d, slots) => onChange({ ...hours, [d]: slots });
  const time = (d, i, key, v) => setDay(d, hours[d].map((s, j) => (j === i ? { ...s, [key]: v } : s)));
  const timeInput = { ...inputStyle(T), width: 104, minHeight: 38, padding: '7px 8px', fontVariantNumeric: 'tabular-nums' };
  return (
    <div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {DAYS.map(d => {
          const slots = hours[d] || [];
          const open = slots.length > 0;
          return (
            <div key={d} style={{ display: 'flex', alignItems: isDesktop ? 'center' : 'flex-start', gap: 10, flexDirection: isDesktop ? 'row' : 'column', padding: '8px 0', borderBottom: `1px solid ${T.line}` }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, width: 150, flex: 'none', cursor: 'pointer' }}>
                <input type="checkbox" checked={open} style={{ accentColor: T.ink1 }}
                  onChange={(e) => setDay(d, e.target.checked ? [{ from: '09:00', to: '19:00' }] : [])} />
                <Txt T={T} size={14} weight={600}>{DAY_LABEL[d]}</Txt>
              </label>
              {!open ? <Txt T={T} size={13} color={T.ink3}>Chiuso</Txt> : (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  {slots.map((s, i) => (
                    <span key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <input type="time" aria-label={`${DAY_LABEL[d]} apertura ${i + 1}`} value={s.from} onChange={(e) => time(d, i, 'from', e.target.value)} style={timeInput} />
                      <Txt T={T} size={13} color={T.ink3}>–</Txt>
                      <input type="time" aria-label={`${DAY_LABEL[d]} chiusura ${i + 1}`} value={s.to} onChange={(e) => time(d, i, 'to', e.target.value)} style={timeInput} />
                      {i === 1 && <Button T={T} variant="ghost" size="sm" aria-label="Togli la seconda fascia" onClick={() => setDay(d, slots.slice(0, 1))} style={{ padding: 6 }}><Icon name="x" size={14} T={T} /></Button>}
                    </span>
                  ))}
                  {slots.length === 1 && (
                    <Button T={T} variant="ghost" size="sm" icon="plus" onClick={() => setDay(d, [{ from: slots[0].from, to: '13:00' }, { from: '15:00', to: slots[0].to > '15:00' ? slots[0].to : '19:00' }])}>Pausa pranzo</Button>
                  )}
                  {errors[d] && <Txt T={T} size={12} color={T.alert} role="alert">{HOUR_ERRORS[errors[d]]}</Txt>}
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
        <Button T={T} variant="secondary" size="sm" disabled={!hours.mon?.length}
          onClick={() => onChange({ ...hours, tue: hours.mon, wed: hours.mon, thu: hours.mon, fri: hours.mon })}>
          Copia il lunedì sugli altri feriali
        </Button>
      </div>
    </div>
  );
}

// ─── Sedi ────────────────────────────────────────────────────────────────

export function LocationsEditor({ T, locations, onChange, error, defaultCity, isDesktop }) {
  const set = (i, patch) => onChange(locations.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  return (
    <div>
      {locations.length === 0 && (
        <Txt T={T} size={13} color={T.ink3} style={{ display: 'block', marginBottom: 10 }}>
          Nessuna sede aggiunta: in vetrina mostriamo la città del profilo{defaultCity ? ` (${defaultCity})` : ''}.
        </Txt>
      )}
      {locations.map((l, i) => (
        <div key={i} style={{ display: 'grid', gridTemplateColumns: isDesktop ? '1fr 1.6fr 1fr auto' : '1fr', gap: 8, alignItems: 'end', padding: '10px 0', borderBottom: `1px solid ${T.line}` }}>
          <Field T={T} label="Nome sede"><input value={l.label} maxLength={LIMITS.locationLabel} placeholder="Es. Sede principale" onChange={(e) => set(i, { label: e.target.value })} style={inputStyle(T)} /></Field>
          <Field T={T} label="Indirizzo"><input value={l.address} maxLength={LIMITS.address} placeholder="Via, numero civico" onChange={(e) => set(i, { address: e.target.value })} style={inputStyle(T)} /></Field>
          <Field T={T} label="Città"><input value={l.city} placeholder={defaultCity || 'Città'} onChange={(e) => set(i, { city: e.target.value })} style={inputStyle(T)} /></Field>
          <div style={{ marginBottom: 14 }}>
            <Button T={T} variant="ghost" size="sm" icon="x" onClick={() => onChange(locations.filter((_, j) => j !== i))}>Rimuovi</Button>
          </div>
        </div>
      ))}
      {error && <Txt T={T} size={12} color={T.alert} role="alert" style={{ display: 'block', marginTop: 6 }}>{error === 'too_many' ? `Massimo ${LIMITS.locations} sedi.` : 'Ogni sede ha bisogno di un nome e di un indirizzo o una città.'}</Txt>}
      {locations.length < LIMITS.locations && (
        <Button T={T} variant="outline" size="sm" icon="plus" style={{ marginTop: 10 }}
          onClick={() => onChange([...locations, { label: locations.length ? '' : 'Sede principale', address: '', city: defaultCity || '' }])}>
          Aggiungi sede
        </Button>
      )}
    </div>
  );
}

// ─── Veicoli in evidenza ─────────────────────────────────────────────────

export function FeaturedPicker({ T, cars, value, onChange, error }) {
  if (!cars.length) {
    return <Txt T={T} size={13} color={T.ink3}>Non hai ancora auto pubblicate. Quando ne pubblichi una potrai metterla in evidenza qui.</Txt>;
  }
  const toggle = (id) => onChange(value.includes(id) ? value.filter(x => x !== id) : value.length < MAX_FEATURED ? [...value, id] : value);
  const moveUp = (id) => {
    const i = value.indexOf(id);
    if (i > 0) { const next = [...value]; [next[i - 1], next[i]] = [next[i], next[i - 1]]; onChange(next); }
  };
  return (
    <div>
      <Txt T={T} size={12} color={T.ink2} style={{ display: 'block', marginBottom: 10 }}>{value.length} di {MAX_FEATURED} selezionate. L’ordine è quello in vetrina.</Txt>
      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 8 }}>
        {cars.map(c => {
          const pos = value.indexOf(c.id);
          const selected = pos >= 0;
          const full = !selected && value.length >= MAX_FEATURED;
          const img = c.images?.[0];
          return (
            <li key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 10, borderRadius: 10, border: `1px solid ${selected ? T.accent : T.line}`, background: selected ? T.accentSoft + '55' : T.surface, opacity: full ? 0.55 : 1 }}>
              <input type="checkbox" checked={selected} disabled={full} onChange={() => toggle(c.id)} aria-label={`In evidenza: ${c.brand} ${c.model}`} style={{ accentColor: T.ink1 }} />
              <div style={{ width: 64, height: 42, flex: 'none', borderRadius: 6, overflow: 'hidden', background: T.surfaceAlt }}>
                {img ? <img src={cldUrl(img.public_id, { w: 160 }) || img.url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <CarRender T={T} variant={c.variant} tone={c.tone} />}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <Txt T={T} size={14} weight={600} style={{ display: 'block' }}>{c.brand} {c.model}{c.year ? ` · ${c.year}` : ''}</Txt>
                <Txt T={T} size={12} color={T.ink2}>{c.pricePerDay != null ? `${c.pricePerDay}€/giorno` : 'Prezzo non indicato'}</Txt>
              </div>
              {selected && <Badge T={T} tone="accent">{pos + 1}°</Badge>}
              {selected && pos > 0 && <Button T={T} variant="ghost" size="sm" onClick={() => moveUp(c.id)} aria-label={`Sposta su ${c.brand} ${c.model}`} style={{ padding: 6 }}><Icon name="chevronUp" size={16} T={T} /></Button>}
            </li>
          );
        })}
      </ul>
      {error && <Txt T={T} size={12} color={T.alert} role="alert" style={{ display: 'block', marginTop: 6 }}>{error === 'too_many' ? `Massimo ${MAX_FEATURED} auto.` : 'Puoi mettere in evidenza solo le tue auto pubblicate.'}</Txt>}
    </div>
  );
}

import { useEffect, useMemo, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { Icon } from '../../../components/icons.jsx';
import { Badge, Button, H, TabPills, Txt } from '../../../components/ui.jsx';
import { useToast } from '../../../state/ToastContext.jsx';
import { useAsync } from '../../../hooks/useAsync.js';
import { buildStorefront, validateSettings, storefrontPath, hasHours, LIMITS } from '../services/storefrontModel.js';
import { getMyStorefront, saveStorefrontDraft, publishStorefront, storeStorefrontImage, hasSettingsStore, storefrontConfig } from '../services/storefrontService.js';
import { EditorSection, Field, Check, ImageField, SlugField, HoursEditor, LocationsEditor, FeaturedPicker, inputStyle } from '../components/EditorFields.jsx';
import { DevicePreview } from '../components/DevicePreview.jsx';
import '../i18n.js';

// "La mia vetrina" (/noleggia/vetrina). Pensata per l'Outlet di HostLayout:
// legge { host, isDesktop } dal contesto come le altre pagine del backoffice.

const FIELD_MESSAGES = {
  tagline: 'Massimo 90 caratteri.',
  description: 'Massimo 1500 caratteri.',
  foundedYear: 'Inserisci un anno tra il 1900 e oggi.',
  phone: 'Numero non valido. Esempio: +39 081 123 4567.',
  whatsapp: 'Numero non valido. Esempio: +39 333 123 4567.',
  email: 'Email non valida.',
};

const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

function statusOf(record, settings) {
  if (!record?.published) return { tone: 'neutral', label: 'Non ancora pubblicata', hint: 'Finché non pubblichi, la vetrina mostra solo i dati del profilo.' };
  if (!same(record.published, settings)) return { tone: 'accent', label: 'Modifiche non pubblicate', hint: 'I visitatori vedono ancora la versione pubblicata.' };
  return { tone: 'success', label: 'Pubblicata', hint: record.publishedAt ? `Aggiornata il ${new Date(record.publishedAt).toLocaleString('it-IT', { dateStyle: 'medium', timeStyle: 'short' })}` : null };
}

export function StorefrontEditor({ T }) {
  const { host, isDesktop } = useOutletContext();
  const toast = useToast();
  const [reload, setReload] = useState(0);
  const q = useAsync(() => getMyStorefront(host.id), [host.id, reload]);
  const [settings, setSettings] = useState(null);
  const [record, setRecord] = useState(null);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(null); // 'save' | 'publish'
  const [device, setDevice] = useState(isDesktop ? 'desktop' : 'mobile');
  const [mobileTab, setMobileTab] = useState('edit');

  useEffect(() => {
    if (!q.data) return;
    setSettings(q.data.settings);
    setRecord(q.data.record);
    setErrors({});
  }, [q.data]);

  const saved = record?.draft || record?.published || q.data?.settings;
  const dirty = settings && !same(settings, saved);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const cars = q.data?.cars || [];
  const ownCarIds = useMemo(() => cars.map(c => c.id), [cars]);
  const preview = useMemo(() => (q.data && settings ? buildStorefront(q.data.host, settings, cars) : null), [q.data, settings, cars]);
  const canSave = hasSettingsStore();

  if (q.loading || (q.data && !settings)) {
    return <div style={{ padding: 40 }}><Txt T={T} size={14} color={T.ink3}>Carico la tua vetrina…</Txt></div>;
  }
  if (q.error) {
    return (
      <div style={{ padding: 40, display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'flex-start' }}>
        <Txt T={T} size={14} color={T.alert}>{q.error.message || 'Non è stato possibile caricare la vetrina.'}</Txt>
        <Button T={T} variant="primary" onClick={() => setReload(n => n + 1)}>Riprova</Button>
      </div>
    );
  }

  const set = (patch) => { setSettings(s => ({ ...s, ...patch })); setErrors(e => { const next = { ...e }; Object.keys(patch).forEach(k => delete next[k]); return next; }); };
  const setContacts = (patch) => { setSettings(s => ({ ...s, contacts: { ...s.contacts, ...patch } })); setErrors(e => { const next = { ...e }; Object.keys(patch).forEach(k => delete next[k]); return next; }); };

  const save = async () => {
    const v = validateSettings(settings, { ownCarIds });
    if (Object.keys(v).length) { setErrors(v); toast.error('Controlla i campi evidenziati.'); return null; }
    setBusy('save');
    try {
      const next = await saveStorefrontDraft(host.id, settings, record?.revision || 0, { ownCarIds });
      setRecord(next);
      toast.success('Bozza salvata');
      return next;
    } catch (err) {
      if (err.errors) setErrors(err.errors);
      toast.error(err.message || 'Salvataggio non riuscito.');
      return null;
    } finally { setBusy(null); }
  };

  const publish = async () => {
    let current = record;
    if (dirty || !record?.draft) { current = await save(); if (!current) return; }
    setBusy('publish');
    try {
      const next = await publishStorefront(host.id, current.revision);
      setRecord(next);
      toast.success('Vetrina pubblicata');
    } catch (err) {
      toast.error(err.message || 'Pubblicazione non riuscita.');
    } finally { setBusy(null); }
  };

  const upload = (key, kind) => async (file) => {
    const url = await storeStorefrontImage(file, kind);
    set({ [key]: url });
  };

  const status = statusOf(record, settings);
  const publicUrl = storefrontPath(record?.published?.slug || host.id);
  const steps = [
    { id: 'sf-step-images', label: 'Immagini', done: !!(settings.logoUrl && settings.coverUrl) },
    { id: 'sf-step-about', label: 'Presentazione', done: !!(settings.description || q.data.host.description) && !!settings.tagline },
    { id: 'sf-step-contacts', label: 'Contatti', done: !!(preview?.contacts.whatsapp || preview?.contacts.phone) },
    { id: 'sf-step-hours', label: 'Sedi e orari', done: hasHours(settings.hours) && settings.locations.length > 0 },
    { id: 'sf-step-featured', label: 'In evidenza', done: settings.featuredCarIds.length > 0 },
    { id: 'sf-step-slug', label: 'Indirizzo', done: !!settings.slug && !errors.slug },
  ];
  const doneCount = steps.filter(s => s.done).length;
  const demoReviews = !!storefrontConfig().demo?.reviews?.[host.id];
  const reviews = storefrontConfig().demo?.reviews?.[host.id] || [];

  const actions = (
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
      <Button T={T} variant="outline" size="md" onClick={save} disabled={!canSave || !!busy || !dirty}>{busy === 'save' ? 'Salvo…' : 'Salva bozza'}</Button>
      <Button T={T} variant="accent" size="md" icon="check" onClick={publish} disabled={!canSave || !!busy || (!dirty && same(record?.published, settings))}>{busy === 'publish' ? 'Pubblico…' : 'Pubblica'}</Button>
      <Link to={publicUrl} target="_blank" rel="noopener" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '11px 14px', fontFamily: T.fontBody, fontSize: 14, fontWeight: 600, color: T.ink1 }}>
        Vedi pubblica <Icon name="arrowRight" size={14} T={T} />
      </Link>
    </div>
  );

  const form = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <EditorSection T={T} id="sf-step-images" step={1} title="Logo e copertina" done={steps[0].done}
        hint="Il logo rende riconoscibile la tua attività, la copertina è la prima cosa che si vede. Usa foto tue: la sede, la flotta, il team.">
        <ImageField T={T} kind="logo" label="Logo" hint="Quadrato, almeno 512×512 px. JPG, PNG o WebP fino a 10 MB." value={settings.logoUrl || q.data.host.logoUrl}
          onUpload={upload('logoUrl', 'logo')} onRemove={() => set({ logoUrl: null })} disabled={!canSave} />
        <ImageField T={T} kind="cover" label="Copertina" hint="Orizzontale, almeno 1800×600 px." value={settings.coverUrl}
          onUpload={upload('coverUrl', 'cover')} onRemove={() => set({ coverUrl: null })} disabled={!canSave} />
      </EditorSection>

      <EditorSection T={T} id="sf-step-about" step={2} title="Presentazione" done={steps[1].done}
        hint={<>Nome e P. IVA si modificano nel <Link to="/noleggia/profilo" style={{ color: T.ink1 }}>profilo aziendale</Link>. Qui racconti chi siete e perché scegliervi.</>}>
        <Field T={T} label="Frase di presentazione" counter={`${settings.tagline.length}/${LIMITS.tagline}`} error={errors.tagline && FIELD_MESSAGES.tagline} hint="Appare sotto il nome. Es. «Noleggio a Napoli dal 2008, consegna in stazione e aeroporto».">
          <input value={settings.tagline} maxLength={LIMITS.tagline} onChange={(e) => set({ tagline: e.target.value })} style={inputStyle(T, errors.tagline)} />
        </Field>
        <Field T={T} label="Descrizione" counter={`${settings.description.length}/${LIMITS.description}`} error={errors.description && FIELD_MESSAGES.description}
          hint={q.data.host.description && !settings.description ? 'Se la lasci vuota usiamo la descrizione del profilo.' : 'Servizi, zone servite, punti di forza.'}>
          <textarea value={settings.description} rows={6} maxLength={LIMITS.description} placeholder={q.data.host.description || ''}
            onChange={(e) => set({ description: e.target.value })} style={{ ...inputStyle(T, errors.description), resize: 'vertical', minHeight: 120, lineHeight: 1.5 }} />
        </Field>
        <Field T={T} label="Anno di inizio attività" error={errors.foundedYear && FIELD_MESSAGES.foundedYear} hint="Facoltativo. In vetrina diventa «In attività da N anni».">
          <input type="number" inputMode="numeric" min="1900" max={new Date().getFullYear()} value={settings.foundedYear ?? ''}
            onChange={(e) => set({ foundedYear: e.target.value ? Number(e.target.value) : null })} style={{ ...inputStyle(T, errors.foundedYear), maxWidth: 160 }} />
        </Field>
      </EditorSection>

      <EditorSection T={T} id="sf-step-contacts" step={3} title="Contatti pubblici" done={steps[2].done}
        hint="I clienti ti scrivono o ti chiamano direttamente. Se lasci vuoto un campo usiamo il numero del profilo.">
        <div style={{ display: 'grid', gridTemplateColumns: isDesktop ? '1fr 1fr' : '1fr', gap: 12 }}>
          <Field T={T} label="WhatsApp" error={errors.whatsapp && FIELD_MESSAGES.whatsapp} hint={q.data.host.whatsapp ? `Dal profilo: ${q.data.host.whatsapp}` : null}>
            <input type="tel" value={settings.contacts.whatsapp} placeholder={q.data.host.whatsapp || '+39 …'} onChange={(e) => setContacts({ whatsapp: e.target.value })} style={inputStyle(T, errors.whatsapp)} />
          </Field>
          <Field T={T} label="Telefono" error={errors.phone && FIELD_MESSAGES.phone} hint={q.data.host.phone ? `Dal profilo: ${q.data.host.phone}` : null}>
            <input type="tel" value={settings.contacts.phone} placeholder={q.data.host.phone || '+39 …'} onChange={(e) => setContacts({ phone: e.target.value })} style={inputStyle(T, errors.phone)} />
          </Field>
        </div>
        <Check T={T} checked={settings.contacts.showEmail} onChange={(v) => setContacts({ showEmail: v })} hint="Facoltativo: l’email pubblica può ricevere spam.">Mostra anche un’email</Check>
        {settings.contacts.showEmail && (
          <div style={{ marginTop: 12 }}>
            <Field T={T} label="Email pubblica" error={errors.email && FIELD_MESSAGES.email}>
              <input type="email" value={settings.contacts.email} placeholder={q.data.host.email || 'info@…'} onChange={(e) => setContacts({ email: e.target.value })} style={inputStyle(T, errors.email)} />
            </Field>
          </div>
        )}
        {!preview?.contacts.whatsapp && !preview?.contacts.phone && (
          <Txt T={T} size={12} color={T.coral} style={{ display: 'block', marginTop: 10 }}>Senza un numero la vetrina non mostra i pulsanti WhatsApp e Chiama.</Txt>
        )}
      </EditorSection>

      <EditorSection T={T} id="sf-step-hours" step={4} title="Sedi e orari" done={steps[3].done} hint="Dove ritirare le auto e quando trovarvi. Gli orari seguono il fuso italiano.">
        <LocationsEditor T={T} locations={settings.locations} onChange={(locations) => set({ locations })} error={errors.locations} defaultCity={q.data.host.city} isDesktop={isDesktop} />
        <div style={{ height: 18 }} />
        <HoursEditor T={T} hours={settings.hours} onChange={(hours) => set({ hours })} errors={errors.hours || {}} isDesktop={isDesktop} />
      </EditorSection>

      <EditorSection T={T} id="sf-step-featured" step={5} title="Auto in evidenza" done={steps[4].done} hint="Fino a 4 auto in cima alla vetrina. Le altre restano nella flotta completa.">
        <FeaturedPicker T={T} cars={cars} value={settings.featuredCarIds} onChange={(featuredCarIds) => set({ featuredCarIds })} error={errors.featuredCarIds} />
      </EditorSection>

      <EditorSection T={T} id="sf-step-slug" step={6} title="Indirizzo della vetrina" done={steps[5].done} hint="Un indirizzo breve e riconoscibile, con il nome della tua attività.">
        <SlugField T={T} hostId={host.id} value={settings.slug} onChange={(slug) => set({ slug })} error={errors.slug} publishedSlug={record?.published?.slug} />
      </EditorSection>
    </div>
  );

  const previewBlock = preview && (
    <DevicePreview T={T} store={preview} reviews={reviews} demoReviews={demoReviews} device={isDesktop ? device : 'mobile'} onDevice={setDevice} height={isDesktop ? 720 : 640} />
  );

  return (
    <div style={{ padding: isDesktop ? '28px 32px 60px' : '18px 16px 32px', maxWidth: 1440, margin: '0 auto', width: '100%', boxSizing: 'border-box' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: isDesktop ? 'flex-end' : 'flex-start', gap: 16, marginBottom: 16, flexDirection: isDesktop ? 'row' : 'column' }}>
        <div>
          <H T={T} as="h1" size="h2">La mia vetrina</H>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
            <Badge T={T} tone={status.tone}>{status.label}</Badge>
            {dirty && <Badge T={T} tone="alert">Modifiche non salvate</Badge>}
            {status.hint && <Txt T={T} size={12} color={T.ink2}>{status.hint}</Txt>}
          </div>
        </div>
        {actions}
      </div>

      {!canSave && (
        <div role="note" style={{ padding: 14, borderRadius: 12, background: T.blueSoft, marginBottom: 16 }}>
          <Txt T={T} size={13}>Il salvataggio della vetrina sarà attivo con l’aggiornamento del database. Intanto puoi vedere come apparirà.</Txt>
        </div>
      )}

      <nav aria-label="Passaggi" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 16 }}>
        <Txt T={T} size={12} weight={600} color={T.ink2}>{doneCount} di {steps.length} completati</Txt>
        {steps.map(s => (
          <a key={s.id} href={`#${s.id}`} style={{
            display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 12px', borderRadius: 999, textDecoration: 'none',
            fontFamily: T.fontBody, fontSize: 12, fontWeight: 600, color: T.ink1,
            background: s.done ? T.greenSoft : T.surface, border: `1px solid ${s.done ? 'transparent' : T.line}`,
          }}>
            {s.done && <Icon name="check" size={12} color={T.ok} T={T} />}{s.label}
          </a>
        ))}
      </nav>

      {isDesktop ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(420px, 0.9fr) minmax(0, 1.1fr)', gap: 24, alignItems: 'start' }}>
          {form}
          <div style={{ position: 'sticky', top: 16 }}>{previewBlock}</div>
        </div>
      ) : (
        <>
          <TabPills T={T} tabs={[{ id: 'edit', l: 'Modifica' }, { id: 'preview', l: 'Anteprima' }]} value={mobileTab} onChange={setMobileTab} style={{ marginBottom: 14 }} />
          {mobileTab === 'edit' ? form : previewBlock}
          <div style={{ position: 'sticky', bottom: 0, background: T.bg, padding: '12px 0', marginTop: 16, borderTop: `1px solid ${T.line}` }}>{actions}</div>
        </>
      )}
    </div>
  );
}

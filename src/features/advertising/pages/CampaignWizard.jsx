import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useOutletContext, useParams, useSearchParams } from 'react-router-dom';
import { Icon } from '../../../components/icons.jsx';
import { H, Txt } from '../../../components/ui.jsx';
import { useToast } from '../../../state/ToastContext.jsx';
import { T as THEME } from '../../../theme/tokens.js';
import { STEPS, buildAd } from '../services/campaignModel.js';
import { useAdvertiser, useCampaign } from '../hooks/useAdvData.js';
import { useCampaignWizard } from '../hooks/useCampaignWizard.js';
import { AdPreview } from '../components/AdPreview.jsx';
import { StepFormat, StepCreative } from '../components/StepCreative.jsx';
import { StepArea } from '../components/StepArea.jsx';
import { StepBudget } from '../components/StepBudget.jsx';
import { StepSummary } from '../components/StepSummary.jsx';
import { Button, Panel, Notice, ErrorState, LoadingState, UnavailableState, advPath, StatusBadge } from '../components/CampaignBits.jsx';
import '../i18n.js';

// /noleggia/adv/nuova e /noleggia/adv/campagna/:id/modifica (Outlet di HostLayout).

const QUESTIONS = ['Cosa vuoi promuovere?', 'Crea il tuo annuncio', 'Dove vuoi apparire?', 'Quanto vuoi investire?', 'Riepilogo e conferma'];
const HINTS = [
  'Scegli un formato. Potrai cambiarlo finché la campagna è in bozza.',
  'Ecco come ti vedranno i clienti nei risultati di ricerca.',
  'Scegli la località in cui i clienti cercano un’auto.',
  'Un importo fisso per tutto il periodo, senza sorprese.',
  'Controlla tutto prima di inviare l’annuncio per l’approvazione.',
];

function Progress({ T, step, reachable, onGo, isDesktop }) {
  return (
    <nav aria-label="Avanzamento" style={{ marginBottom: 18 }}>
      <Txt T={T} size={12} weight={600} color={T.ink2} style={{ display: 'block', marginBottom: 8 }}>Passaggio {step + 1} di {STEPS.length}</Txt>
      <ol style={{ display: 'grid', gridTemplateColumns: `repeat(${STEPS.length}, minmax(0, 1fr))`, gap: 6, margin: 0, padding: 0, listStyle: 'none' }}>
        {STEPS.map((s, i) => {
          const current = i === step;
          const done = i < step || (i < reachable && i !== step);
          const canGo = i <= Math.max(step, reachable);
          return (
            <li key={s.id}>
              <button type="button" onClick={() => onGo(i)} disabled={!canGo} aria-current={current ? 'step' : undefined}
                style={{ width: '100%', padding: 0, border: 'none', background: 'none', cursor: canGo ? 'pointer' : 'default', textAlign: 'left' }}>
                <span style={{ display: 'block', height: 6, borderRadius: 999, background: current ? T.ink1 : done ? T.accent : T.line }} />
                {isDesktop && <Txt T={T} size={12} weight={current ? 700 : 500} color={current ? T.ink1 : T.ink2} style={{ display: 'block', marginTop: 6 }}>{s.title}</Txt>}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function PreviewSheet({ T, ad, placeLabel, onClose }) {
  const [device, setDevice] = useState('mobile');
  useEffect(() => {
    const key = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose]);
  return (
    <div role="dialog" aria-modal="true" aria-label="Anteprima dell’annuncio" style={{ position: 'fixed', inset: 0, zIndex: 120, background: 'rgba(21,17,10,0.55)', display: 'flex', alignItems: 'flex-end' }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: '100%', maxHeight: '92vh', overflow: 'auto', background: T.bg, borderRadius: '20px 20px 0 0', padding: 16, boxSizing: 'border-box' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <H T={T} as="h2" size="h4">Anteprima</H>
          <Button T={T} variant="ghost" size="sm" icon="x" onClick={onClose}>Chiudi</Button>
        </div>
        <AdPreview T={T} ad={ad} device={device} onDevice={setDevice} placeLabel={placeLabel} compact />
        <Txt T={T} size={11} color={T.ink3} style={{ display: 'block', marginTop: 10, textAlign: 'center' }}>Anteprima · nessuna visualizzazione o clic viene registrato.</Txt>
      </div>
    </div>
  );
}

function Wizard({ T, host, isDesktop, data, initial, initialStep, preset }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [, setParams] = useSearchParams();
  const { config, brand, cars } = data;
  const w = useCampaignWizard({ host, config, brand, cars, initial, initialStep, preset });
  const c = w.campaign;
  const [device, setDevice] = useState('desktop');
  const [sheet, setSheet] = useState(false);
  const ad = useMemo(() => (c.format ? buildAd(c, { brand, cars }) : null), [c, brand, cars]);

  // Il passaggio resta nell'URL: ricaricando si torna allo stesso punto.
  useEffect(() => {
    if (!c.id) return;
    const target = advPath.edit(c.id, w.step);
    if (`${window.location.pathname}${window.location.search}` !== target) navigate(target, { replace: true });
  }, [c.id, w.step]);
  useEffect(() => { if (!c.id) setParams(w.step ? { passo: String(w.step + 1) } : {}, { replace: true }); }, [w.step]);

  useEffect(() => {
    if (!w.dirty) return;
    const warn = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [w.dirty]);

  useEffect(() => { document.querySelector('[data-adv-step-title]')?.focus?.(); }, [w.step]);

  const onNext = async () => {
    const r = await w.next();
    if (!r.ok && r.error) toast.error(r.error.message);
  };
  const onSave = async () => {
    try { await w.saveDraft(); toast.success('Bozza salvata'); } catch (err) { toast.error(err.message); }
  };
  const onSubmit = async () => {
    const r = await w.submit();
    if (r.ok) { toast.success('Campagna inviata per l’approvazione'); navigate(advPath.view(r.campaign.id)); }
    else if (r.error) toast.error(r.error.message);
  };

  const last = w.step === STEPS.length - 1;
  const stepBody = (
    <>
      {w.stepId === 'format' && <StepFormat T={T} value={c.format} onChange={(format) => w.update({ format })} error={w.stepErrors.format} isDesktop={isDesktop} />}
      {w.stepId === 'creative' && <StepCreative T={T} campaign={c} brand={brand} cars={cars} config={config} errors={w.stepErrors} onChange={w.update} onCreative={w.updateCreative} onUpload={w.upload} />}
      {w.stepId === 'area' && <StepArea T={T} area={c.area} onChange={(area) => w.update({ area })} config={config} brand={brand} errors={w.stepErrors} isDesktop={isDesktop} />}
      {w.stepId === 'budget' && <StepBudget T={T} campaign={c} config={config} errors={w.stepErrors} onChange={w.update} isDesktop={isDesktop} />}
      {w.stepId === 'summary' && <StepSummary T={T} campaign={c} cars={cars} brand={brand} errors={w.stepErrors} onChange={w.update} onEdit={w.goTo} />}
    </>
  );

  const actions = (
    <div style={{ display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
      <Button T={T} variant="ghost" size="md" icon="arrowLeft" onClick={w.back} disabled={w.step === 0 || !!w.busy}>Indietro</Button>
      <div style={{ display: 'flex', gap: 8, marginLeft: 'auto' }}>
        {isDesktop && <Button T={T} variant="outline" size="md" onClick={onSave} disabled={!c.format || !!w.busy}>{w.busy === 'save' ? 'Salvo…' : 'Salva bozza'}</Button>}
        {last
          ? <Button T={T} variant="accent" size="md" icon="check" onClick={onSubmit} disabled={!!w.busy}>{w.busy === 'submit' ? 'Invio…' : 'Invia per approvazione'}</Button>
          : <Button T={T} variant="primary" size="md" iconRight="arrowRight" onClick={onNext} disabled={!!w.busy}>{w.busy === 'next' ? 'Salvo…' : 'Continua'}</Button>}
      </div>
    </div>
  );

  return (
    <div style={{ padding: isDesktop ? '28px 32px 40px' : '16px 14px 110px', maxWidth: 1240, width: '100%', boxSizing: 'border-box', margin: '0 auto' }}>
      <Link to={advPath.home} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontFamily: T.fontBody, fontSize: 13, fontWeight: 600, color: T.ink2, textDecoration: 'none' }}>
        <Icon name="arrowLeft" size={14} T={T} /> Pubblicità
      </Link>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, margin: '8px 0 14px', flexWrap: 'wrap' }}>
        <div>
          <H T={T} as="h1" size={isDesktop ? 'h1' : 'h2'}>{c.id ? 'Modifica bozza' : 'Crea sponsorizzazione'}</H>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 6, flexWrap: 'wrap' }}>
            <StatusBadge T={T} status="draft" />
            <Txt T={T} size={12} color={T.ink3} aria-live="polite">{w.busy === 'next' || w.busy === 'save' ? 'Salvataggio…' : w.dirty ? 'Modifiche non salvate' : c.id ? 'Bozza salvata' : 'Non ancora salvata'}</Txt>
          </div>
        </div>
        {!isDesktop && <Button T={T} variant="outline" size="sm" icon="eye" onClick={() => setSheet(true)} disabled={!ad}>Anteprima</Button>}
      </div>
      <Progress T={T} step={w.step} reachable={w.reachable} onGo={w.goTo} isDesktop={isDesktop} />
      {c.review?.reason && (
        <Notice T={T} tone="alert" icon="x" title="L’annuncio non è stato approvato" style={{ marginBottom: 14 }}>
          {c.review.reason} Correggi e invialo di nuovo.
        </Notice>
      )}
      <div style={{ display: 'grid', gridTemplateColumns: isDesktop ? 'minmax(0, 1fr) minmax(360px, 440px)' : 'minmax(0, 1fr)', gap: 20, alignItems: 'start' }}>
        <Panel T={T} style={{ padding: isDesktop ? 24 : 16 }}>
          <div tabIndex={-1} data-adv-step-title style={{ outline: 'none' }}>
            <H T={T} as="h2" size="h3">{QUESTIONS[w.step]}</H>
          </div>
          <Txt T={T} size={13} color={T.ink2} style={{ display: 'block', margin: '4px 0 18px' }}>{HINTS[w.step]}</Txt>
          {stepBody}
          {isDesktop && <div style={{ marginTop: 24, paddingTop: 16, borderTop: `1px solid ${T.line}` }}>{actions}</div>}
        </Panel>
        {isDesktop && (
          <aside aria-label="Anteprima dell’annuncio" style={{ position: 'sticky', top: 16 }}>
            <Panel T={T}>
              <H T={T} as="h2" size="h4" style={{ display: 'block', marginBottom: 12 }}>Anteprima</H>
              <AdPreview T={T} ad={ad} device={device} onDevice={setDevice} placeLabel={c.area?.label} />
            </Panel>
          </aside>
        )}
      </div>
      {!isDesktop && (
        <div style={{ position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 60, padding: '10px 14px calc(10px + env(safe-area-inset-bottom))', background: T.surface, borderTop: `1px solid ${T.line}`, boxShadow: '0 -4px 16px rgba(20,15,5,0.06)' }}>
          {actions}
        </div>
      )}
      {sheet && <PreviewSheet T={T} ad={ad} placeLabel={c.area?.label} onClose={() => setSheet(false)} />}
    </div>
  );
}

export function CampaignWizard({ T: TProp }) {
  const { host, isDesktop } = useOutletContext();
  const T = TProp || THEME;
  const { id } = useParams();
  const [params] = useSearchParams();
  const data = useAdvertiser(host.id);
  const existing = useCampaign(host.id, id);
  const stepParam = Number(params.get('passo'));
  const initialStep = Number.isInteger(stepParam) && stepParam >= 1 ? stepParam - 1 : undefined;
  const pad = { padding: isDesktop ? '28px 32px' : '16px 14px' };

  if (data.loading || existing.loading) return <div style={pad}><LoadingState T={T} label="Carico la campagna…" /></div>;
  if (data.data?.unavailable) return <div style={pad}><UnavailableState T={T} /></div>;
  if (data.error || existing.error) return <div style={pad}><ErrorState T={T} error={data.error || existing.error} onRetry={() => { data.reload(); existing.reload(); }} /></div>;
  if (existing.data && existing.data.status !== 'draft') {
    return (
      <div style={pad}>
        <Notice T={T} tone="accent" icon="eye" title="Questa campagna non si può più modificare"
          action={<Link to={advPath.view(existing.data.id)} style={{ fontFamily: T.fontBody, fontSize: 13, fontWeight: 600, color: T.ink1 }}>Vai alla campagna</Link>}>
          Dopo l’invio non si possono cambiare importi, date o contenuti. Puoi duplicarla e creare una nuova bozza.
        </Notice>
      </div>
    );
  }
  // ?auto=ID (ADV-07 "Sponsorizza di nuovo"): solo auto pubblicate del titolare.
  const autoId = !id ? params.get('auto') : null;
  const preset = autoId && data.data.cars?.some(car => car.id === autoId)
    ? { format: 'vehicle', carIds: [autoId], creative: { title: '', description: '', cta: null, imageUrl: null, destination: { type: 'vehicle', carId: autoId } } }
    : undefined;
  return <Wizard key={existing.data?.id || 'new'} T={T} host={host} isDesktop={isDesktop} data={data.data} initial={existing.data} initialStep={initialStep} preset={preset} />;
}

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  STEPS, emptyDraft, validateStep, validateAll, firstIncompleteStep, suggestedName, draftPayload, normalizeCampaign, romeToday,
} from '../services/campaignModel.js';
import { saveCampaignDraft, submitCampaign, uploadCreativeImage } from '../services/campaignService.js';

// Stato della creazione guidata. Ogni "Continua" valida il passaggio e salva la
// bozza sul backend; "Salva bozza" salva senza validare. Riaprendo una bozza si
// riparte dal primo passaggio incompleto.

const same = (a, b) => JSON.stringify(draftPayload(a)) === JSON.stringify(draftPayload(b));

export function useCampaignWizard({ host, config, brand, cars, initial, initialStep, preset }) {
  const ownCarIds = useMemo(() => cars.map(c => c.id), [cars]);
  const opts = useMemo(() => ({ config, ownCarIds, today: romeToday() }), [config, ownCarIds]);
  const start = useMemo(() => {
    // preset (ADV-07): bozza nuova già compilata, es. "Sponsorizza di nuovo" da una classifica.
    return initial ? normalizeCampaign(initial) : { ...emptyDraft(config), ...(preset || {}) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initial?.id, initial?.revision]);
  const [campaign, setCampaign] = useState(start);
  const [saved, setSaved] = useState(initial ? normalizeCampaign(initial) : null);
  const reachable = firstIncompleteStep(campaign, opts);
  const [step, setStepState] = useState(() => {
    const wanted = Number.isInteger(initialStep) ? initialStep : initial ? firstIncompleteStep(start, opts) : 0;
    return Math.max(0, Math.min(wanted, initial ? firstIncompleteStep(start, opts) : 0));
  });
  const [shown, setShown] = useState({});
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);
  const lastSavedAt = useRef(null);

  useEffect(() => { setCampaign(start); setSaved(initial ? normalizeCampaign(initial) : null); }, [start]);

  const dirty = !saved ? !!campaign.format : !same(campaign, saved);
  const stepId = STEPS[step].id;
  const stepErrors = shown[stepId] ? validateStep(stepId, campaign, opts) : {};

  const update = useCallback((patch) => setCampaign(c => {
    const next = { ...c, ...patch };
    // Cambiando formato si azzerano le scelte che non c'entrano più.
    if (patch.format && patch.format !== c.format) {
      next.carIds = [];
      next.creative = { ...c.creative, cta: patch.format === 'display' ? c.creative.cta || 'see_offer' : null, destination: { type: 'store', carId: null } };
    }
    return next;
  }), []);
  const updateCreative = useCallback((patch) => setCampaign(c => ({ ...c, creative: { ...c.creative, ...patch } })), []);

  const persist = useCallback(async (c = campaign) => {
    const res = await saveCampaignDraft(host.id, c);
    setSaved(res);
    setCampaign(cur => ({ ...cur, id: res.id, revision: res.revision, status: res.status, review: res.review }));
    lastSavedAt.current = new Date();
    return res;
  }, [campaign, host.id]);

  const saveDraft = useCallback(async () => {
    setBusy('save'); setError(null);
    try { return await persist(); }
    catch (err) { setError(err); throw err; }
    finally { setBusy(null); }
  }, [persist]);

  const goTo = useCallback((i) => {
    if (i < 0 || i >= STEPS.length) return;
    if (i > step && i > reachable) return;
    setStepState(i);
  }, [step, reachable]);

  const next = useCallback(async () => {
    const e = validateStep(stepId, campaign, opts);
    if (Object.keys(e).length) { setShown(s => ({ ...s, [stepId]: true })); return { ok: false, errors: e }; }
    let c = campaign;
    if (STEPS[step + 1]?.id === 'summary' && !c.name.trim()) {
      c = { ...c, name: suggestedName(c, { hostName: brand?.name, cars }) };
      setCampaign(c);
    }
    setBusy('next'); setError(null);
    try {
      const res = (dirty || !c.id || c !== campaign) ? await persist(c) : saved;
      setStepState(s => Math.min(STEPS.length - 1, s + 1));
      return { ok: true, campaign: res };
    } catch (err) { setError(err); return { ok: false, error: err }; }
    finally { setBusy(null); }
  }, [stepId, step, campaign, opts, dirty, persist, saved, brand?.name, cars]);

  const back = useCallback(() => setStepState(s => Math.max(0, s - 1)), []);

  const submit = useCallback(async () => {
    const all = validateAll(campaign, opts);
    const firstBad = STEPS.findIndex(s => all[s.id]);
    if (firstBad !== -1) {
      setShown(Object.fromEntries(STEPS.map(s => [s.id, true])));
      setStepState(firstBad);
      return { ok: false, errors: all };
    }
    setBusy('submit'); setError(null);
    try {
      const current = dirty || !campaign.id ? await persist() : saved;
      const res = await submitCampaign(host.id, current);
      setSaved(res);
      return { ok: true, campaign: res };
    } catch (err) { setError(err); return { ok: false, error: err }; }
    finally { setBusy(null); }
  }, [campaign, opts, dirty, persist, saved, host.id]);

  const upload = useCallback(async (file) => {
    const url = await uploadCreativeImage(host.id, file);
    updateCreative({ imageUrl: url });
  }, [host.id, updateCreative]);

  return {
    campaign, saved, step, stepId, reachable, dirty, busy, error, stepErrors,
    update, updateCreative, goTo, next, back, saveDraft, submit, upload, lastSavedAt: lastSavedAt.current,
    setStep: setStepState,
  };
}

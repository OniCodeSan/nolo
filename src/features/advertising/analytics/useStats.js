import { useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useLoad } from '../hooks/useAdvData.js';
import { romeToday } from '../services/campaignModel.js';
import { resolvePeriod, previousPeriod, EMPTY_FILTERS, PERIOD_PRESETS } from './analyticsModel.js';
import { getHostReport, getCampaignReport, getCampaignHistory, listPayments, isAnalyticsAvailable } from './analyticsService.js';

// Periodo e filtri stanno nell'URL (condivisibili, tasto Indietro) e l'ultima
// scelta resta nella sessione del browser quando si torna alla pagina.
const PARAMS = { periodo: 'preset', dal: 'from', al: 'to', campagna: 'campaignId', auto: 'carId', formato: 'format', zona: 'areaId', stato: 'status' };
const STORE = 'moviq.adv.stats.query';

export function useStatsQuery(defaultPreset = 'last30') {
  const [params, setParams] = useSearchParams();
  useEffect(() => {
    if ([...params.keys()].some(k => PARAMS[k])) return;
    try {
      const saved = sessionStorage.getItem(STORE);
      if (saved) setParams(new URLSearchParams(saved), { replace: true });
    } catch { /* sessione non disponibile */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const q = useMemo(() => {
    const preset = PERIOD_PRESETS.some(p => p.id === params.get('periodo')) ? params.get('periodo') : defaultPreset;
    const filters = { ...EMPTY_FILTERS };
    for (const [param, key] of Object.entries(PARAMS)) if (key in filters) filters[key] = params.get(param) || '';
    return { preset, from: params.get('dal') || '', to: params.get('al') || '', filters };
  }, [params, defaultPreset]);

  const today = romeToday();
  const period = resolvePeriod(q.preset, { today, from: q.from, to: q.to });
  const previous = previousPeriod(period, q.preset);

  const update = (patch) => {
    const next = new URLSearchParams(params);
    for (const [param, key] of Object.entries(PARAMS)) {
      if (!(key in patch)) continue;
      if (patch[key]) next.set(param, patch[key]); else next.delete(param);
    }
    if (patch.preset && patch.preset !== 'custom') { next.delete('dal'); next.delete('al'); }
    if (patch.preset === 'custom' && !next.get('dal')) { next.set('dal', period.from || today); next.set('al', period.to || today); }
    setParams(next, { replace: true });
    try { sessionStorage.setItem(STORE, next.toString()); } catch { /* ignora */ }
  };
  const reset = () => update({ ...EMPTY_FILTERS });
  const activeFilters = Object.values(q.filters).filter(Boolean).length;

  return { ...q, period, previous, today, update, reset, activeFilters };
}

export function useHostReport(hostId, { period, preset, filters }) {
  const key = JSON.stringify([period?.from, period?.to, preset, filters]);
  return useLoad(async () => {
    if (!isAnalyticsAvailable()) return { unavailable: true };
    if (!period || period.error) return null;
    return getHostReport(hostId, { period, preset, filters });
  }, [hostId, key]);
}

export function useCampaignStats(hostId, id) {
  return useLoad(async () => {
    if (!isAnalyticsAvailable()) return { unavailable: true };
    const [report, history] = await Promise.all([getCampaignReport(hostId, id), getCampaignHistory(hostId, id)]);
    return { report, history };
  }, [hostId, id]);
}

export function usePayments(hostId) {
  return useLoad(async () => (isAnalyticsAvailable() ? listPayments(hostId) : { unavailable: true }), [hostId]);
}

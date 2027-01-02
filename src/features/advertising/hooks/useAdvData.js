import { useCallback, useEffect, useRef, useState } from 'react';
import { getAdConfig, getAdvertiserProfile, listMyCampaigns, getCampaign, isAdvertisingAvailable } from '../services/campaignService.js';

// Caricamento con possibilità di riprovare (useAsync non ha reload).
export function useLoad(fn, deps = []) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const [attempt, setAttempt] = useState(0);
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    setState(s => ({ ...s, loading: true, error: null }));
    Promise.resolve().then(fn)
      .then(data => { if (live.current) setState({ data, error: null, loading: false }); })
      .catch(error => { if (live.current) setState({ data: null, error, loading: false }); });
    return () => { live.current = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, attempt]);
  const reload = useCallback(() => setAttempt(a => a + 1), []);
  return { ...state, reload, setData: (data) => setState(s => ({ ...s, data })) };
}

// Configurazione commerciale + profilo pubblico e auto pubblicate del titolare.
export function useAdvertiser(hostId) {
  return useLoad(async () => {
    if (!isAdvertisingAvailable()) return { unavailable: true };
    const [config, profile] = await Promise.all([getAdConfig(), getAdvertiserProfile(hostId)]);
    return { config, ...profile };
  }, [hostId]);
}

export function useCampaigns(hostId) {
  return useLoad(async () => (isAdvertisingAvailable() ? listMyCampaigns(hostId) : []), [hostId]);
}

export function useCampaign(hostId, id) {
  return useLoad(async () => (id ? getCampaign(hostId, id) : null), [hostId, id]);
}

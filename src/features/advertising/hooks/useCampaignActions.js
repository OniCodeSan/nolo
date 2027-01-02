import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '../../../state/ToastContext.jsx';
import { pauseCampaign, resumeCampaign, duplicateCampaign, deleteCampaignDraft } from '../services/campaignService.js';
import { advPath } from '../components/CampaignBits.jsx';

// Azioni su una campagna, condivise da elenco e dettaglio. Nessuna azione
// economica: pausa e ripresa non cambiano importi né periodo.
export function useCampaignActions(hostId, { onChanged, onDeleted } = {}) {
  const navigate = useNavigate();
  const toast = useToast();
  const [busyId, setBusyId] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);

  const run = async (c, fn, okMessage) => {
    setBusyId(c.id);
    try {
      const res = await fn();
      if (okMessage) toast.success(okMessage);
      return res;
    } catch (err) {
      toast.error(err.message);
      return null;
    } finally {
      setBusyId(null);
    }
  };

  const onAction = async (action, c) => {
    if (action === 'view') return navigate(advPath.view(c.id));
    if (action === 'edit') return navigate(advPath.edit(c.id));
    if (action === 'pause') { const r = await run(c, () => pauseCampaign(hostId, c), 'Campagna in pausa'); if (r) onChanged?.(r); return; }
    if (action === 'resume') { const r = await run(c, () => resumeCampaign(hostId, c), 'Campagna ripresa'); if (r) onChanged?.(r); return; }
    if (action === 'duplicate') {
      const r = await run(c, () => duplicateCampaign(hostId, c), 'Nuova bozza creata');
      if (r) navigate(advPath.edit(r.id));
      return;
    }
    if (action === 'delete') setConfirmDelete(c);
  };

  const confirm = async () => {
    const c = confirmDelete;
    const ok = await run(c, async () => { await deleteCampaignDraft(hostId, c); return true; }, 'Bozza eliminata');
    setConfirmDelete(null);
    if (ok) onDeleted?.(c);
  };

  return { onAction, busyId, confirmDelete, cancelDelete: () => setConfirmDelete(null), confirmDeleteNow: confirm };
}

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge, H, Txt } from '../../../../components/ui.jsx';
import { ErrorState, LoadingState, Notice } from '../../components/CampaignBits.jsx';
import { useLoad } from '../../hooks/useAdvData.js';
import { FORMAT_INFO } from '../../services/campaignModel.js';
import { getModerationQueue } from '../adminService.js';
import { useAdvAdmin } from '../AdvAdminLayout.jsx';
import { AdminPage, Card, VerificationPill, money, dateTime } from '../components/AdminBits.jsx';
import { Previews, CreativeFacts, Vehicles, AdvertiserFacts, Checks, ActionButtons, useCampaignAction } from '../components/CampaignReview.jsx';
import { campaignPath } from './AdminAdvCampaigns.jsx';

// Coda di revisione ottimizzata per andare veloci: la più vecchia per prima,
// anteprime desktop e smartphone affiancate, controlli automatici in evidenza,
// tre decisioni con motivazioni predefinite e passaggio automatico alla successiva.
// Scorciatoie: J/K campagna successiva/precedente, A approva, M richiedi modifiche, R rifiuta.

export function AdminAdvModeration() {
  const { T, isDesktop, operator } = useAdvAdmin();
  const data = useLoad(() => getModerationQueue(), []);
  const [sel, setSel] = useState(0);
  const [done, setDone] = useState(0);
  const queue = data.data || [];
  const current = queue[Math.min(sel, queue.length - 1)] || null;

  const act = useCampaignAction({
    operator,
    onDone: (updated, action, before) => {
      const rest = queue.filter(c => c.id !== before.id);
      data.setData(rest);
      setSel(i => Math.min(i, Math.max(0, rest.length - 1)));
      setDone(n => n + 1);
    },
  });

  useEffect(() => {
    const onKey = (e) => {
      if (!current || e.metaKey || e.ctrlKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || document.querySelector('[role="dialog"]')) return;
      const k = e.key.toLowerCase();
      if (k === 'j') setSel(i => Math.min(queue.length - 1, i + 1));
      else if (k === 'k') setSel(i => Math.max(0, i - 1));
      else if (k === 'a' && current.actions.includes('approve')) act.open(current, 'approve');
      else if (k === 'm' && current.actions.includes('request_changes')) act.open(current, 'request_changes');
      else if (k === 'r' && current.actions.includes('reject')) act.open(current, 'reject');
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [current, queue.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const subtitle = queue.length ? `${queue.length} da revisionare${done ? ` · ${done} decise in questa sessione` : ''}.${isDesktop ? ' Scorciatoie: J/K per scorrere, A approva, M richiedi modifiche, R rifiuta.' : ''}` : 'Campagne inviate dai noleggiatori e in attesa di revisione.';

  return (
    <AdminPage T={T} isDesktop={isDesktop} testId="adm-moderation" title="Moderazione" subtitle={subtitle}>
      {data.loading && !data.data ? <LoadingState T={T} />
        : data.error ? <ErrorState T={T} error={data.error} onRetry={data.reload} />
          : !current ? (
            <Card T={T} testId="adm-moderation-empty"><Txt T={T} size={15} weight={600} style={{ display: 'block' }}>Nessuna campagna da revisionare</Txt><Txt T={T} size={13} color={T.ink2} style={{ display: 'block', marginTop: 4 }}>Le nuove richieste compariranno qui appena inviate.</Txt></Card>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: isDesktop ? '220px minmax(0, 1fr)' : '1fr', gap: 14, alignItems: 'start' }}>
              <nav aria-label="Coda di revisione" data-testid="adm-queue" style={{ display: isDesktop ? 'grid' : 'flex', gap: 6, overflowX: isDesktop ? 'visible' : 'auto', position: isDesktop ? 'sticky' : 'static', top: 12 }}>
                {queue.map((c, i) => {
                  const on = c.id === current.id;
                  const issues = c.checks.filter(x => !x.ok).length;
                  return (
                    <button key={c.id} type="button" onClick={() => setSel(i)} aria-current={on ? 'true' : undefined} data-id={c.id} style={{
                      all: 'unset', boxSizing: 'border-box', cursor: 'pointer', padding: '9px 10px', borderRadius: 10, minWidth: isDesktop ? 0 : 200,
                      background: on ? T.ink1 : T.surface, color: on ? '#fff' : T.ink1, border: `1px solid ${on ? T.ink1 : T.line}`,
                    }}>
                      <span style={{ display: 'block', fontFamily: T.fontBody, fontSize: 13, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.name}</span>
                      <span style={{ display: 'block', fontFamily: T.fontBody, fontSize: 11, opacity: 0.75, marginTop: 2 }}>{c.advertiser.name} · {FORMAT_INFO[c.format]?.label}</span>
                      <span style={{ display: 'flex', gap: 6, marginTop: 4, fontFamily: T.fontBody, fontSize: 11, opacity: 0.85 }}>
                        <span>{dateTime(c.submittedAt)}</span>
                        {issues > 0 && <span style={{ color: on ? '#FFB4A8' : T.alert, fontWeight: 700 }}>· {issues} da verificare</span>}
                      </span>
                    </button>
                  );
                })}
              </nav>

              <div style={{ minWidth: 0 }} data-testid="adm-review" data-id={current.id}>
                <Card T={T} dense style={{ position: isDesktop ? 'sticky' : 'static', top: 0, zIndex: 5, boxShadow: T.sh.raised }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                    <div style={{ minWidth: 0 }}>
                      <H T={T} as="h2" size="h4" style={{ fontSize: 17 }}>{current.name}</H>
                      <Txt T={T} size={12} color={T.ink2} style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', marginTop: 3 }}>
                        {current.advertiser.name} <VerificationPill T={T} value={current.advertiser.verification} /> · {FORMAT_INFO[current.format]?.label} · {money(current.totalCents)} · inviata {dateTime(current.submittedAt)}
                        <Link to={campaignPath(current.id)} style={{ color: T.ink2 }}>Scheda completa</Link>
                      </Txt>
                    </div>
                    <ActionButtons T={T} campaign={current} onAction={act.open} big />
                  </div>
                </Card>
                {current.checks.some(x => !x.ok) && (
                  <Notice T={T} tone="alert" icon="bell" title="Da verificare prima di approvare" style={{ marginBottom: 12 }}>
                    {current.checks.filter(x => !x.ok).map(x => x.label).join(' · ')}
                  </Notice>
                )}
                <Card T={T} title="Anteprima" hint="Risultati di ricerca simulati, senza registrare visualizzazioni o clic."><Previews T={T} campaign={current} isDesktop={isDesktop} /></Card>
                <div style={{ display: 'grid', gridTemplateColumns: isDesktop ? 'minmax(0, 1.4fr) minmax(0, 1fr)' : '1fr', gap: 14, alignItems: 'start' }}>
                  <div style={{ minWidth: 0 }}>
                    <Card T={T} title="Testi, destinazione e pianificazione"><CreativeFacts T={T} campaign={current} isDesktop={isDesktop} /></Card>
                    <Card T={T} title="Auto promosse"><Vehicles T={T} cars={current.cars} /></Card>
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <Card T={T} title="Noleggiatore"><AdvertiserFacts T={T} advertiser={current.advertiser} isDesktop={false} /></Card>
                    <Card T={T} title="Controlli automatici" action={<Badge T={T} tone={current.checks.every(x => x.ok) ? 'success' : 'alert'}>{current.checks.filter(x => x.ok).length}/{current.checks.length}</Badge>}><Checks T={T} checks={current.checks} /></Card>
                  </div>
                </div>
              </div>
            </div>
          )}
      {act.dialog(T)}
    </AdminPage>
  );
}

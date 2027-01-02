import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { H, Txt } from '../../../../components/ui.jsx';
import { useToast } from '../../../../state/ToastContext.jsx';
import { ErrorState, LoadingState, Notice } from '../../components/CampaignBits.jsx';
import { useLoad } from '../../hooks/useAdvData.js';
import { ANOMALY_ACTIONS, ANOMALY_LEVELS, ANOMALY_STATUS, ANOMALY_TYPES, anomalyActions, anomalyOrder } from '../adminModel.js';
import { anomalyAction, listAnomalies } from '../adminService.js';
import { useAdvAdmin } from '../AdvAdminLayout.jsx';
import { ActionDialog } from '../components/ActionDialog.jsx';
import { AdminPage, Card, Chips, Dl, Drawer, LevelBadge, SelectFilter, SmallButton, dateTime, usePersistentState } from '../components/AdminBits.jsx';
import { campaignPath } from './AdminAdvCampaigns.jsx';

// Anomalie rilevate (traffico, erogazione, pagamenti, sincronizzazione Google).
// L'Admin vede solo i tipi non economici: il filtro è applicato dal server.
// Prendere in carico, risolvere (con nota obbligatoria) e riaprire sono
// azioni registrate con l'operatore della sessione.

const EMPTY = { level: '', status: 'active', type: '' };
const STATUS_TONE = { open: 'alert', in_progress: 'accent', resolved: 'neutral' };
const HISTORY_LABEL = { detected: 'Rilevata', take: 'Presa in carico', resolve: 'Risolta', reopen: 'Riaperta' };

const matches = (a, f) => (!f.level || a.level === f.level) && (!f.type || a.type === f.type)
  && (!f.status || (f.status === 'active' ? a.status !== 'resolved' : a.status === f.status));

function Entity({ T, entity }) {
  if (entity?.type === 'campaign') return <Link to={campaignPath(entity.id)} style={{ color: T.ink1, fontWeight: 600 }}>{entity.label}</Link>;
  return <span>{entity?.label || '—'}</span>;
}

export function AdminAdvAnomalies() {
  const { T, isDesktop, operator, role } = useAdvAdmin();
  const toast = useToast();
  const data = useLoad(() => listAnomalies(), []);
  const [f, setF] = usePersistentState('anomalies', EMPTY);
  const [openId, setOpenId] = useState(null);
  const [pending, setPending] = useState(null); // { anomaly, action }
  const list = useMemo(() => [...(data.data || [])].sort(anomalyOrder), [data.data]);
  const rows = useMemo(() => list.filter(a => matches(a, f)), [list, f]);
  const current = list.find(a => a.id === openId) || null;
  const close = useCallback(() => setOpenId(null), []);

  const title = 'Anomalie';
  if (data.loading && !data.data) return <AdminPage T={T} isDesktop={isDesktop} title={title}><LoadingState T={T} /></AdminPage>;
  if (data.error) return <AdminPage T={T} isDesktop={isDesktop} title={title}><ErrorState T={T} error={data.error} onRetry={data.reload} /></AdminPage>;

  const levelCount = (lv) => list.filter(a => a.level === lv && matches(a, { ...f, level: '' })).length;
  const types = Object.entries(ANOMALY_TYPES).filter(([k]) => list.some(a => a.type === k));
  const run = async ({ note }) => {
    const out = await anomalyAction(pending.anomaly.id, { action: pending.action, note });
    data.setData(list.map(a => (a.id === out.id ? out : a)));
    toast.success(`${ANOMALY_ACTIONS[pending.action].label}: fatto. Azione registrata.`);
  };

  return (
    <AdminPage T={T} isDesktop={isDesktop} testId="adm-anomalies" title={title}
      subtitle="Segnalazioni automatiche su traffico, erogazione, pagamenti e sincronizzazione. Ordinate per gravità.">
      {role !== 'superadmin' && (
        <Notice T={T} tone="info" title="Alcune anomalie sono riservate" style={{ marginBottom: 12 }} data-testid="adm-anomalies-reserved">
          Gli errori di pagamento e di sincronizzazione Google sono visibili solo al Super Admin.
        </Notice>
      )}
      <Card T={T}>
        <div style={{ display: 'grid', gap: 10, marginBottom: 12 }}>
          <Chips T={T} label="Gravità" testId="adm-anomaly-levels" value={f.level} onChange={(level) => setF({ ...f, level: f.level === level ? '' : level })}
            options={Object.entries(ANOMALY_LEVELS).sort((a, b) => b[1].rank - a[1].rank).map(([id, l]) => ({ id, label: l.label, count: levelCount(id) }))} />
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
            <SelectFilter T={T} label="Stato" value={f.status} onChange={(status) => setF({ ...f, status })}
              options={[{ value: 'active', label: 'Da gestire' }, { value: '', label: 'Tutte' }, ...Object.entries(ANOMALY_STATUS).map(([value, label]) => ({ value, label }))]} width={160} />
            <SelectFilter T={T} label="Tipo" value={f.type} onChange={(type) => setF({ ...f, type })}
              options={[{ value: '', label: 'Tutti' }, ...types.map(([value, t]) => ({ value, label: t.label }))]} width={230} />
            <Txt T={T} size={12} color={T.ink3} data-testid="adm-anomaly-count" style={{ paddingBottom: 8 }}>{rows.length === 1 ? '1 anomalia' : `${rows.length} anomalie`}</Txt>
          </div>
        </div>

        {rows.length === 0 ? (
          <Txt T={T} size={13} color={T.ink2} data-testid="adm-anomalies-empty" style={{ display: 'block', padding: '18px 4px' }}>
            {list.length === 0 ? 'Nessuna anomalia rilevata.' : 'Nessuna anomalia con questi filtri.'}
          </Txt>
        ) : (
          <ul data-testid="adm-anomaly-list" style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 8 }}>
            {rows.map(a => (
              <li key={a.id} data-anomaly={a.id} data-level={a.level} data-status={a.status} style={{
                display: 'grid', gridTemplateColumns: isDesktop ? '96px minmax(0,1fr) 160px 290px' : '1fr', gap: isDesktop ? 12 : 6, alignItems: 'center',
                padding: '10px 12px', border: `1px solid ${T.line}`, borderLeft: `4px solid ${a.level === 'critical' ? T.alert : a.level === 'warning' ? T.accent : T.lineStrong}`, borderRadius: 10, background: T.surface,
              }}>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}><LevelBadge T={T} level={a.level} levels={ANOMALY_LEVELS} /></div>
                <div style={{ minWidth: 0 }}>
                  <Txt T={T} size={13} weight={700} style={{ display: 'block' }}>{ANOMALY_TYPES[a.type]?.label || a.type} · <Entity T={T} entity={a.entity} /></Txt>
                  <Txt T={T} size={12} color={T.ink2} style={{ display: 'block', marginTop: 2, lineHeight: 1.4 }}>{a.summary}</Txt>
                </div>
                <div>
                  <LevelBadge T={T} level={a.status} levels={Object.fromEntries(Object.entries(ANOMALY_STATUS).map(([k, label]) => [k, { label, tone: STATUS_TONE[k] }]))} />
                  <Txt T={T} size={11} color={T.ink3} style={{ display: 'block', marginTop: 3 }}>{dateTime(a.detectedAt)}{a.assignee ? ` · ${a.assignee}` : ''}</Txt>
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: isDesktop ? 'flex-end' : 'flex-start' }}>
                  <SmallButton T={T} onClick={() => setOpenId(a.id)} aria-label={`Dettagli anomalia ${a.id}`}>Dettagli</SmallButton>
                  {anomalyActions(a).filter(x => x !== 'reopen').map(x => (
                    <SmallButton key={x} T={T} tone={x === 'resolve' ? 'success' : 'dark'} testId={`adm-anomaly-${x}`} onClick={() => setPending({ anomaly: a, action: x })} aria-label={`${ANOMALY_ACTIONS[x].label}: ${a.id}`}>{ANOMALY_ACTIONS[x].short}</SmallButton>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Drawer T={T} open={!!current} onClose={close} isDesktop={isDesktop} title={current ? `${ANOMALY_TYPES[current.type]?.label || current.type} · ${current.id}` : ''} testId="adm-anomaly-drawer">
        {current && (
          <div style={{ display: 'grid', gap: 14 }}>
            <Txt T={T} size={14} style={{ lineHeight: 1.5 }}>{current.summary}</Txt>
            <Dl T={T} items={[
              ['Gravità', ANOMALY_LEVELS[current.level]?.label], ['Stato', ANOMALY_STATUS[current.status]],
              ['Oggetto', <Entity key="e" T={T} entity={current.entity} />], ['Rilevata', dateTime(current.detectedAt)],
              ['Assegnata a', current.assignee || '—'],
              ...(current.details || []).map(([k, v]) => [k, v]),
            ]} />
            <div>
              <H T={T} as="h3" size="h4" style={{ fontSize: 14, marginBottom: 6 }}>Cronologia</H>
              <ol data-testid="adm-anomaly-history" style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 6 }}>
                {current.history.map((h, i) => (
                  <li key={i}><Txt T={T} size={12}><b>{HISTORY_LABEL[h.action] || h.action}</b> · {dateTime(h.at)} · {h.operator}{h.note ? ` — ${h.note}` : ''}</Txt></li>
                ))}
              </ol>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {anomalyActions(current).map(x => (
                <SmallButton key={x} T={T} tone={x === 'resolve' ? 'success' : x === 'reopen' ? 'neutral' : 'dark'} testId={`adm-drawer-${x}`} onClick={() => setPending({ anomaly: current, action: x })}>{ANOMALY_ACTIONS[x].label}</SmallButton>
              ))}
            </div>
          </div>
        )}
      </Drawer>

      <ActionDialog T={T} open={!!pending} operator={operator} onClose={() => setPending(null)} onConfirm={run}
        title={pending ? `${ANOMALY_ACTIONS[pending.action].label}?` : ''}
        body={pending ? `${ANOMALY_TYPES[pending.anomaly.type]?.label} · ${pending.anomaly.entity?.label}` : ''}
        noteRequired={pending ? ANOMALY_ACTIONS[pending.action].note : false}
        noteLabel={pending?.action === 'resolve' ? 'Come è stata risolta (obbligatorio)' : 'Nota (facoltativa)'}
        confirmLabel={pending ? ANOMALY_ACTIONS[pending.action].label : 'Conferma'} tone={pending?.action === 'resolve' ? 'success' : 'dark'} />
    </AdminPage>
  );
}

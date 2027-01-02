import { useMemo } from 'react';
import { Badge, Txt } from '../../../../components/ui.jsx';
import { ErrorState, LoadingState } from '../../components/CampaignBits.jsx';
import { useLoad } from '../../hooks/useAdvData.js';
import { DataTable } from '../../reports/DataTable.jsx';
import { AUDIT_ACTIONS, AUDIT_GROUPS, AUDIT_OUTCOMES, auditGroup, filterAudit } from '../adminModel.js';
import { getAuditLog } from '../adminService.js';
import { useAdvAdmin } from '../AdvAdminLayout.jsx';
import { AdminPage, Card, SelectFilter, SmallButton, dateTime, usePersistentState, controlStyle } from '../components/AdminBits.jsx';

// Registro delle attività (solo Super Admin). Sola lettura: ogni voce è
// scritta dal server nella stessa transazione dell'azione registrata.

const EMPTY = { from: '', to: '', operator: '', group: '', outcome: '' };

export function AdminAdvAudit() {
  const { T, isDesktop } = useAdvAdmin();
  const data = useLoad(() => getAuditLog(), []);
  const [f, setF] = usePersistentState('audit', EMPTY);
  const all = data.data || [];
  const operators = useMemo(() => [...new Set(all.map(r => r.operator?.email).filter(Boolean))].sort(), [all]);
  const rows = useMemo(() => filterAudit(all, f).map(r => ({
    ...r, operatorEmail: r.operator?.email || '—', actionLabel: AUDIT_ACTIONS[r.action] || r.action, entityLabel: r.entity?.label || r.entity?.id || '—',
    entityRef: r.entity ? `${r.entity.type}:${r.entity.id}` : '', outcomeLabel: AUDIT_OUTCOMES[r.outcome]?.label || r.outcome,
  })), [all, f]);
  const set = (k) => (v) => setF({ ...f, [k]: v });
  const active = Object.values(f).some(Boolean);

  const title = 'Registro delle attività';
  if (data.loading && !data.data) return <AdminPage T={T} isDesktop={isDesktop} title={title}><LoadingState T={T} /></AdminPage>;
  if (data.error) return <AdminPage T={T} isDesktop={isDesktop} title={title}><ErrorState T={T} error={data.error} onRetry={data.reload} /></AdminPage>;

  const sub = { display: 'block', marginTop: 1 };
  const columns = [
    { key: 'at', label: 'Quando e chi', render: r => (
      <span style={{ display: 'block' }}>
        <Txt T={T} size={13} style={{ display: 'block' }}>{dateTime(r.at)}</Txt>
        <Txt T={T} size={11} color={T.ink3} style={sub}>{r.operatorEmail}</Txt>
      </span>), csv: { label: 'Data e ora', value: r => r.at } },
    { key: 'operatorEmail', label: 'Operatore', hidden: true },
    { key: 'actionLabel', label: 'Azione e oggetto', wrap: true, render: r => (
      <span style={{ display: 'block', minWidth: 170, maxWidth: 240 }}>
        <Txt T={T} size={13} weight={600} style={{ display: 'block' }}>{r.actionLabel}</Txt>
        <Txt T={T} size={11} color={T.ink2} style={sub}>{r.entityLabel} <span style={{ fontFamily: T.fontMono, color: T.ink3 }}>{r.entity?.id}</span></Txt>
      </span>), csv: { label: 'Azione' } },
    { key: 'action', label: 'Codice azione', hidden: true },
    { key: 'entityLabel', label: 'Oggetto', hidden: true },
    { key: 'entityRef', label: 'Riferimento oggetto', hidden: true },
    { key: 'change', label: 'Prima → dopo', wrap: true, sortable: false, csv: false, render: r => (
      <span style={{ display: 'block', minWidth: 150, maxWidth: 230, lineHeight: 1.35 }}>
        <Txt T={T} size={12} color={T.ink3}>{r.before ?? '—'}</Txt> <Txt T={T} size={12} color={T.ink3}>→</Txt> <Txt T={T} size={12} weight={600}>{r.after ?? '—'}</Txt>
      </span>) },
    { key: 'before', label: 'Prima', hidden: true },
    { key: 'after', label: 'Dopo', hidden: true },
    { key: 'reason', label: 'Motivazione', wrap: true, sortable: false, render: r => <span style={{ display: 'block', minWidth: 160, maxWidth: 280, lineHeight: 1.35, fontSize: 12 }}>{r.reason || '—'}</span> },
    { key: 'outcomeLabel', label: 'Esito', render: r => <Badge T={T} tone={AUDIT_OUTCOMES[r.outcome]?.tone || 'neutral'}>{r.outcomeLabel}</Badge> },
  ];

  return (
    <AdminPage T={T} isDesktop={isDesktop} testId="adm-audit" title={title}
      subtitle="Chi ha fatto cosa, quando e perché. Le voci non si possono modificare né cancellare.">
      <Card T={T}>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end', marginBottom: 12 }} data-testid="adm-audit-filters">
          <label style={{ display: 'grid', gap: 3 }}><Txt T={T} size={11} weight={600} color={T.ink3}>Dal</Txt><input type="date" aria-label="Dal" value={f.from} onChange={(e) => set('from')(e.target.value)} style={controlStyle(T)} /></label>
          <label style={{ display: 'grid', gap: 3 }}><Txt T={T} size={11} weight={600} color={T.ink3}>Al</Txt><input type="date" aria-label="Al" value={f.to} onChange={(e) => set('to')(e.target.value)} style={controlStyle(T)} /></label>
          <SelectFilter T={T} label="Operatore" value={f.operator} onChange={set('operator')} options={[{ value: '', label: 'Tutti' }, ...operators.map(value => ({ value, label: value }))]} width={210} />
          <SelectFilter T={T} label="Area" value={f.group} onChange={set('group')} options={[{ value: '', label: 'Tutte' }, ...Object.entries(AUDIT_GROUPS).filter(([k]) => all.some(r => auditGroup(r.action) === k)).map(([value, label]) => ({ value, label }))]} width={200} />
          <SelectFilter T={T} label="Esito" value={f.outcome} onChange={set('outcome')} options={[{ value: '', label: 'Tutti' }, ...Object.entries(AUDIT_OUTCOMES).map(([value, o]) => ({ value, label: o.label }))]} width={130} />
          {active && <SmallButton T={T} onClick={() => setF(EMPTY)}>Azzera filtri</SmallButton>}
        </div>
        <DataTable T={T} rows={rows} columns={columns} testId="adm-audit-table" initialSort={{ key: 'at', dir: 'desc' }} pageSize={20} dense isDesktop={isDesktop}
          searchKeys={['operatorEmail', 'actionLabel', 'entityLabel', 'reason', 'before', 'after']} searchPlaceholder="Cerca nel registro" csvName="registro-attivita"
          emptyText={all.length ? 'Nessuna voce con questi filtri.' : 'Il registro è vuoto.'}
          rowTone={r => (r.outcome !== 'ok' ? T.coralSoft : undefined)}
          mobileCard={r => (
            <div style={{ padding: 12, border: `1px solid ${T.line}`, borderRadius: 12, background: r.outcome !== 'ok' ? T.coralSoft : T.surface }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><Txt T={T} size={13} weight={700}>{r.actionLabel}</Txt><Badge T={T} tone={AUDIT_OUTCOMES[r.outcome]?.tone || 'neutral'}>{r.outcomeLabel}</Badge></div>
              <Txt T={T} size={12} color={T.ink2} style={{ display: 'block', marginTop: 2 }}>{dateTime(r.at)} · {r.operatorEmail}</Txt>
              <Txt T={T} size={12} style={{ display: 'block', marginTop: 4 }}>{r.entityLabel}: {r.before} → {r.after}</Txt>
              {r.reason && <Txt T={T} size={11} color={T.ink3} style={{ display: 'block', marginTop: 2 }}>{r.reason}</Txt>}
            </div>
          )} />
      </Card>
    </AdminPage>
  );
}

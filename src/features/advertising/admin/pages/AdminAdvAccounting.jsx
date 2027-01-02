import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Badge, Txt } from '../../../../components/ui.jsx';
import { ErrorState, LoadingState, Notice } from '../../components/CampaignBits.jsx';
import { useLoad } from '../../hooks/useAdvData.js';
import { DataTable } from '../../reports/DataTable.jsx';
import { LEDGER_TYPES, LEDGER_STATUS, RECON_FLAGS, filterLedger } from '../adminModel.js';
import { listLedger } from '../adminService.js';
import { useAdvAdmin } from '../AdvAdminLayout.jsx';
import { AdminPage, Card, Chips, SelectFilter, Tile, TileGrid, SmallButton, money, dateOnly, usePersistentState, controlStyle } from '../components/AdminBits.jsx';
import { campaignPath } from './AdminAdvCampaigns.jsx';

// Contabilità della pubblicità (solo Super Admin): movimenti, saldi e controlli
// automatici di riconciliazione. Sola lettura: le scritture contabili restano
// sul server (adv.ledger) e nascono da pagamenti, rimborsi e sincronizzazioni.

const EMPTY = { from: '', to: '', type: '', status: '', flag: '' };
const FLAG_TONE = { critical: 'alert', warning: 'accent', info: 'neutral' };
const OUTFLOW = new Set(['refund', 'payment_fee', 'reversal', 'google_spend']);

export function AdminAdvAccounting() {
  const { T, isDesktop } = useAdvAdmin();
  const data = useLoad(() => listLedger(), []);
  const [f, setF] = usePersistentState('accounting', EMPTY);
  const d = data.data;
  const rows = useMemo(() => (d ? filterLedger(d.entries, f).map(r => ({ ...r, flagCount: r.flags.length, who: [r.advertiserName, r.campaignName].filter(Boolean).join(' · ') })) : []), [d, f]);
  const set = (k) => (v) => setF({ ...f, [k]: v });
  const active = Object.values(f).some(Boolean);

  if (data.loading && !d) return <AdminPage T={T} isDesktop={isDesktop} title="Contabilità"><LoadingState T={T} /></AdminPage>;
  if (data.error) return <AdminPage T={T} isDesktop={isDesktop} title="Contabilità"><ErrorState T={T} error={data.error} onRetry={data.reload} /></AdminPage>;

  const b = d.balances;
  const issues = Object.entries(d.summary).filter(([, n]) => n > 0);
  const columns = [
    { key: 'day', label: 'Data', render: r => dateOnly(r.day), csv: { value: r => r.day } },
    { key: 'type', label: 'Movimento', wrap: true, render: r => (
      <span style={{ display: 'block', minWidth: 150, maxWidth: 210 }}>
        <Txt T={T} size={13} weight={600} style={{ display: 'block' }}>{LEDGER_TYPES[r.type]}</Txt>
        <Txt T={T} size={11} mono color={T.ink3} style={{ display: 'block', overflowWrap: 'anywhere' }}>{r.id} · {r.ref}</Txt>
      </span>), csv: { value: r => LEDGER_TYPES[r.type] } },
    { key: 'id', label: 'ID', hidden: true },
    { key: 'who', label: 'Inserzionista e territorio', wrap: true, render: r => (
      <span style={{ display: 'block', minWidth: 150, maxWidth: 230 }}>
        <Txt T={T} size={13} style={{ display: 'block' }}>{r.advertiserName || '—'}</Txt>
        <Txt T={T} size={11} color={T.ink3} style={{ display: 'block' }}>
          {r.campaignId ? <><Link to={campaignPath(r.campaignId)} style={{ color: T.ink2 }}>{r.campaignName}</Link> · </> : null}{r.areaLabel}
        </Txt>
      </span>), csv: false },
    { key: 'advertiserName', label: 'Inserzionista', hidden: true },
    { key: 'campaignName', label: 'Campagna', hidden: true },
    { key: 'areaLabel', label: 'Territorio', hidden: true },
    { key: 'cents', label: 'Importo', align: 'right', render: r => <span style={{ fontWeight: 600, color: OUTFLOW.has(r.type) ? T.ink2 : T.ink1 }}>{OUTFLOW.has(r.type) ? '−' : ''}{money(r.cents)}</span>, csv: { type: 'cents' } },
    { key: 'status', label: 'Stato', render: r => <Badge T={T} tone={r.status === 'confirmed' ? 'neutral' : r.status === 'pending' ? 'accent' : 'alert'}>{LEDGER_STATUS[r.status]}</Badge>, csv: { value: r => LEDGER_STATUS[r.status] } },
    { key: 'ref', label: 'Riferimento', hidden: true },
    { key: 'flagCount', label: 'Controlli', wrap: true, render: r => (r.flags.length ? <span style={{ display: 'flex', gap: 4, flexWrap: 'wrap', maxWidth: 190 }}>{r.flags.map(x => <Badge key={x} T={T} tone={FLAG_TONE[RECON_FLAGS[x].level]}>{RECON_FLAGS[x].label}</Badge>)}</span> : '—'), csv: { value: r => r.flags.map(x => RECON_FLAGS[x].label).join(', ') } },
    { key: 'note', label: 'Nota', hidden: true },
  ];

  return (
    <AdminPage T={T} isDesktop={isDesktop} testId="adm-accounting" title="Contabilità" subtitle="Movimenti della pubblicità e controlli di riconciliazione. Importi in euro IVA esclusa.">
      <Card T={T} title="Saldi" testId="adm-balances" hint="Solo movimenti confermati; gli impegni Google in attesa sono indicati a parte.">
        <TileGrid T={T} isDesktop={isDesktop} columns={4}>
          <Tile T={T} testKey="cash" label="Incassi confermati" value={money(b.cash)} note="Acquisti meno rimborsi eseguiti" />
          <Tile T={T} testKey="internal" label="Quota interna MoviQ" value={money(b.internal)} />
          <Tile T={T} testKey="googleReserved" label="Google accantonato" value={money(b.googleReserved)} />
          <Tile T={T} testKey="googleAvailable" label="Google residuo" value={money(b.googleAvailable)} note={`Speso ${money(b.googleSpent)} · impegnato ${money(b.googleCommitted)}`} />
          <Tile T={T} testKey="refunds" label="Rimborsi" value={money(b.refunds)} />
          <Tile T={T} testKey="fees" label="Commissioni di pagamento" value="—" note="Non disponibili: pagamenti non collegati" />
        </TileGrid>
      </Card>

      {issues.length > 0 ? (
        <Notice T={T} tone="alert" icon="bell" title="Da verificare" style={{ marginBottom: 12 }} data-testid="adm-recon">
          {issues.map(([k, n]) => `${RECON_FLAGS[k].label}: ${n}`).join(' · ')}. Scegli un controllo per vedere i movimenti coinvolti.
        </Notice>
      ) : <Notice T={T} tone="success" title="Nessuna incongruenza rilevata" style={{ marginBottom: 12 }} data-testid="adm-recon">I movimenti risultano riconciliati.</Notice>}

      <Card T={T} testId="adm-ledger">
        <div style={{ display: 'grid', gap: 10, marginBottom: 12 }}>
          <Chips T={T} label="Controlli" testId="adm-recon-filters" value={f.flag} onChange={(flag) => setF({ ...f, flag: f.flag === flag ? '' : flag })}
            options={Object.entries(RECON_FLAGS).map(([id, x]) => ({ id, label: x.label, count: d.summary[id] }))} />
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
            <SelectFilter T={T} label="Tipo" value={f.type} onChange={set('type')} options={[{ value: '', label: 'Tutti' }, ...Object.entries(LEDGER_TYPES).map(([value, label]) => ({ value, label }))]} width={200} />
            <SelectFilter T={T} label="Stato" value={f.status} onChange={set('status')} options={[{ value: '', label: 'Tutti' }, ...Object.entries(LEDGER_STATUS).map(([value, label]) => ({ value, label }))]} width={140} />
            <label style={{ display: 'grid', gap: 3 }}><Txt T={T} size={11} weight={600} color={T.ink3}>Dal</Txt><input type="date" aria-label="Dal" value={f.from} onChange={(e) => set('from')(e.target.value)} style={controlStyle(T)} /></label>
            <label style={{ display: 'grid', gap: 3 }}><Txt T={T} size={11} weight={600} color={T.ink3}>Al</Txt><input type="date" aria-label="Al" value={f.to} onChange={(e) => set('to')(e.target.value)} style={controlStyle(T)} /></label>
            {active && <SmallButton T={T} onClick={() => setF(EMPTY)}>Azzera filtri</SmallButton>}
          </div>
        </div>
        <DataTable T={T} rows={rows} columns={columns} testId="adm-ledger-table" initialSort={{ key: 'day', dir: 'desc' }} searchKeys={['id', 'advertiserName', 'campaignName', 'areaLabel', 'ref']} searchPlaceholder="Cerca inserzionista, campagna, riferimento"
          pageSize={20} csvName="contabilita" isDesktop={isDesktop} dense emptyText="Nessun movimento con questi filtri."
          rowTone={r => (r.flags.some(x => RECON_FLAGS[x].level === 'critical') ? T.coralSoft : r.flags.length ? T.accentSoft : undefined)}
          mobileCard={r => (
            <div style={{ padding: 12, border: `1px solid ${T.line}`, borderRadius: 12, background: r.flags.length ? T.coralSoft : T.surface }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><Txt T={T} size={13} weight={700}>{LEDGER_TYPES[r.type]}</Txt><Txt T={T} size={13} weight={700}>{OUTFLOW.has(r.type) ? '−' : ''}{money(r.cents)}</Txt></div>
              <Txt T={T} size={12} color={T.ink2} style={{ display: 'block', marginTop: 2 }}>{dateOnly(r.day)} · {r.who || '—'} · {r.areaLabel}</Txt>
              <Txt T={T} size={11} color={T.ink3} style={{ display: 'block', marginTop: 2 }}>{LEDGER_STATUS[r.status]} · {r.ref}{r.flags.length ? ` · ${r.flags.map(x => RECON_FLAGS[x].label).join(', ')}` : ''}</Txt>
            </div>
          )} />
      </Card>
    </AdminPage>
  );
}

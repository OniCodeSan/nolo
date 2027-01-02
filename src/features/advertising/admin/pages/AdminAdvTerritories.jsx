import { Fragment, useMemo, useState } from 'react';
import { Badge, Txt } from '../../../../components/ui.jsx';
import { useToast } from '../../../../state/ToastContext.jsx';
import { ErrorState, LoadingState, Notice } from '../../components/CampaignBits.jsx';
import { useLoad } from '../../hooks/useAdvData.js';
import { DataTable } from '../../reports/DataTable.jsx';
import { ItalyMap } from '../../charts/ItalyMap.jsx';
import { toCsv, csvFileName, downloadCsv } from '../../reports/csv.js';
import { searchRows, sortRows } from '../../analytics/analyticsModel.js';
import { romeToday } from '../../services/campaignModel.js';
import { LEVELS, TERRITORY_FILTERS, flattenTree, formatPct, pctToBps } from '../adminModel.js';
import { getTerritories, setTerritoryRate } from '../adminService.js';
import { useAdvAdmin } from '../AdvAdminLayout.jsx';
import { ActionDialog } from '../components/ActionDialog.jsx';
import { AdminPage, Card, Chips, Dl, RateCell, SmallButton, money, count, dateOnly, dateTime, usePersistentState, controlStyle } from '../components/AdminBits.jsx';

// Territori (solo Super Admin): metriche per regione, provincia e comune e
// quota Google con ereditarietà Comune > Provincia > Regione > Globale.

const METRICS = {
  hosts: { label: 'Noleggiatori', fmt: count },
  fleet: { label: 'Flotta', fmt: count },
  revenueCents: { label: 'Incassi ADV (30 gg)', fmt: money },
  googleAvailableCents: { label: 'Residuo Google', fmt: money },
  sessions: { label: 'Sessioni (30 gg)', fmt: count },
  contacts: { label: 'Contatti (30 gg)', fmt: count },
};

const COLUMNS = [
  { key: 'hosts', label: 'Noleggiatori', fmt: count, type: 'int' },
  { key: 'activeAdvertisers', label: 'Inserz. attivi', fmt: count, type: 'int' },
  { key: 'fleet', label: 'Flotta', fmt: count, type: 'int' },
  { key: 'activeCampaigns', label: 'Campagne attive', fmt: count, type: 'int' },
  { key: 'revenueCents', label: 'Incassi 30 gg', fmt: money, type: 'cents' },
  { key: 'rate', label: 'Quota Google', sortValue: r => r.rate?.bps },
  { key: 'googleReservedCents', label: 'Google destinato', fmt: money, type: 'cents' },
  { key: 'googleSpentCents', label: 'Google speso', fmt: money, type: 'cents' },
  { key: 'googleAvailableCents', label: 'Google residuo', fmt: money, type: 'cents' },
  { key: 'organicSessions', label: 'Traffico organico', fmt: count, type: 'int' },
  { key: 'paidSessions', label: 'Traffico a pagamento', fmt: count, type: 'int' },
  { key: 'contacts', label: 'Contatti', fmt: count, type: 'int' },
];

const withSessions = (r) => ({ ...r, sessions: (r.organicSessions || 0) + (r.paidSessions || 0) });

export function AdminAdvTerritories() {
  const { T, isDesktop, operator } = useAdvAdmin();
  const toast = useToast();
  const data = useLoad(() => getTerritories(), []);
  const [f, setF] = usePersistentState('territories', { filter: '', metric: 'hosts', search: '' });
  const [open, setOpen] = useState({});
  const [sort, setSort] = useState({ key: 'hosts', dir: 'desc' });
  const [selected, setSelected] = useState(null);
  const [edit, setEdit] = useState(null);

  const d = data.data;
  const flat = useMemo(() => (d ? flattenTree(d.tree).map(withSessions) : []), [d]);
  const byKey = useMemo(() => new Map(flat.map(r => [`${r.level}:${r.id}`, r])), [flat]);
  const municipalities = flat.filter(r => r.level === 'municipality');
  const test = f.filter ? TERRITORY_FILTERS[f.filter] : null;
  const matching = test && d ? municipalities.filter(r => test.test(r, d.thresholds)) : null;
  const flatMode = !!(test || f.search.trim());
  const sortChildren = (list) => sortRows(list.map(r => ({ ...r, rateBps: r.rate?.bps })), sort.key === 'rate' ? 'rateBps' : sort.key, sort.dir);
  const listed = flatMode ? sortChildren(searchRows(matching || municipalities, f.search, ['name'])) : null;

  if (data.loading && !d) return <AdminPage T={T} isDesktop={isDesktop} title="Territori"><LoadingState T={T} /></AdminPage>;
  if (data.error) return <AdminPage T={T} isDesktop={isDesktop} title="Territori"><ErrorState T={T} error={data.error} onRetry={data.reload} /></AdminPage>;

  const sel = selected ? byKey.get(selected) : null;
  const points = municipalities.filter(m => m.center && (m.hosts > 0 || m[f.metric] > 0 || matching?.includes(m))).map(m => ({
    id: `municipality:${m.id}`, label: `${m.name} (${m.province})`, center: m.center, value: f.metric === 'sessions' ? m.sessions : m[f.metric],
    tone: matching ? (matching.includes(m) ? 'alert' : 'muted') : 'accent', title: `Quota Google ${formatPct(m.rate.bps)}${m.rate.custom ? ' (personalizzata)' : ''}`,
  }));
  const toggle = (k) => setOpen(o => ({ ...o, [k]: !o[k] }));

  const exportCsv = () => {
    const rows = (flatMode ? listed : flat).map(r => ({ ...r, levelLabel: LEVELS[r.level], rateBps: r.rate?.bps, rateSource: r.rate?.custom ? 'personalizzata' : r.rate?.from }));
    downloadCsv(csvFileName('territori', romeToday()), toCsv(rows, [
      { key: 'name', label: 'Territorio' }, { key: 'levelLabel', label: 'Livello' },
      ...COLUMNS.filter(c => c.key !== 'rate').map(c => ({ key: c.key, label: c.label, type: c.type })),
      { key: 'rateBps', label: 'Quota Google %', value: r => (r.rateBps ?? 0) / 10000, type: 'percent' }, { key: 'rateSource', label: 'Origine quota' },
    ]));
  };

  const th = { padding: '8px 8px', background: T.bg, color: T.ink2, fontFamily: T.fontBody, fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em', borderBottom: `1px solid ${T.line}`, whiteSpace: 'nowrap', textAlign: 'right' };
  const td = { padding: '7px 8px', borderBottom: `1px solid ${T.line}`, fontFamily: T.fontBody, fontSize: 12, textAlign: 'right', whiteSpace: 'nowrap' };
  const row = (r, depth) => {
    const k = `${r.level}:${r.id}`;
    const hasKids = r.children?.length > 0;
    return (
      <tr key={k} data-territory={k} style={{ background: selected === k ? T.accentSoft : depth === 0 ? T.surface : undefined }}>
        <td style={{ ...td, textAlign: 'left', paddingLeft: 8 + depth * 16 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            {hasKids && !flatMode ? (
              <button type="button" onClick={() => toggle(k)} aria-expanded={!!open[k]} aria-label={`${open[k] ? 'Chiudi' : 'Apri'} ${r.name}`} style={{ all: 'unset', cursor: 'pointer', width: 16, textAlign: 'center', fontSize: 10 }}>{open[k] ? '▼' : '▶'}</button>
            ) : <span style={{ width: 16 }} />}
            <button type="button" onClick={() => setSelected(k)} style={{ all: 'unset', cursor: 'pointer', fontWeight: depth === 0 ? 700 : 600, textDecoration: 'underline', textDecorationColor: T.line }}>{r.name}{r.level === 'municipality' && flatMode ? ` (${r.province})` : ''}</button>
            <Txt T={T} size={10} color={T.ink3}>{LEVELS[r.level]}</Txt>
          </span>
        </td>
        {COLUMNS.map(c => <td key={c.key} style={td}>{c.key === 'rate' ? <RateCell T={T} rate={r.rate} /> : c.fmt(r[c.key])}</td>)}
        <td style={td}><SmallButton T={T} onClick={() => setEdit(r)} style={{ height: 28, fontSize: 12 }} aria-label={`Modifica quota di ${r.name}`}>Quota</SmallButton></td>
      </tr>
    );
  };

  const overrideRows = d.overrides.map((o, i) => ({ ...o, id: `${o.key}-${i}`, value: o.bps == null ? 'Ereditata' : formatPct(o.bps), state: o.scheduled ? 'Programmata' : 'Registrata' }));

  return (
    <AdminPage T={T} isDesktop={isDesktop} testId="adm-territories" title="Territori" subtitle={`Quota Google globale ${formatPct(d.globalBps)}. Metriche di flusso negli ultimi 30 giorni (${dateOnly(d.window.from)} – ${dateOnly(d.window.to)}); budget Google dall’inizio.`}
      actions={<SmallButton T={T} onClick={exportCsv}>Esporta CSV</SmallButton>}>
      <div style={{ display: 'grid', gridTemplateColumns: isDesktop ? 'minmax(0, 1fr) minmax(0, 1fr)' : '1fr', gap: 14, alignItems: 'start' }}>
        <Card T={T} title="Mappa" action={
          <label style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}><Txt T={T} size={12} color={T.ink2}>Dimensione</Txt>
            <select aria-label="Metrica della mappa" value={f.metric} onChange={(e) => setF({ ...f, metric: e.target.value })} style={controlStyle(T)}>{Object.entries(METRICS).map(([k, m]) => <option key={k} value={k}>{m.label}</option>)}</select>
          </label>}>
          <ItalyMap T={T} points={points} selected={selected} onSelect={setSelected} format={METRICS[f.metric].fmt} metricLabel={METRICS[f.metric].label} maxHeight={isDesktop ? 520 : 420} />
        </Card>
        <Card T={T} title={sel ? `${sel.name} · ${LEVELS[sel.level]}` : 'Dettaglio territorio'} testId="adm-territory-detail" action={sel && <SmallButton T={T} tone="dark" onClick={() => setEdit(sel)} testId="adm-territory-edit">Modifica quota Google</SmallButton>}>
          {!sel ? <Txt T={T} size={13} color={T.ink3}>Scegli un comune sulla mappa o un territorio nella tabella.</Txt> : (
            <>
              <div style={{ marginBottom: 12 }}><RateCell T={T} rate={sel.rate} /></div>
              <Dl T={T} columns={2} items={COLUMNS.filter(c => c.key !== 'rate').map(c => [c.label, c.fmt(sel[c.key])])} />
              {d.overrides.filter(o => o.key === `${sel.level}:${sel.id}`).length > 0 && (
                <div style={{ marginTop: 12 }}>
                  <Txt T={T} size={12} weight={600} color={T.ink2}>Storico della quota</Txt>
                  <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                    {d.overrides.filter(o => o.key === `${sel.level}:${sel.id}`).map((o, i) => <li key={i}><Txt T={T} size={12}>{o.bps == null ? 'Ereditata' : formatPct(o.bps)} dal {dateOnly(o.effectiveAt)} · {o.reason} · {o.operator}{o.scheduled ? ' · programmata' : ''}</Txt></li>)}
                  </ul>
                </div>
              )}
            </>
          )}
        </Card>
      </div>

      <Card T={T} title="Regioni, province e comuni" testId="adm-territory-table">
        <div style={{ display: 'grid', gap: 10, marginBottom: 10 }}>
          <Chips T={T} label="Filtri" testId="adm-territory-filters" value={f.filter} onChange={(filter) => setF({ ...f, filter: f.filter === filter ? '' : filter })}
            options={Object.entries(TERRITORY_FILTERS).map(([id, x]) => ({ id, label: x.label, count: municipalities.filter(r => x.test(r, d.thresholds)).length }))} />
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <input type="search" aria-label="Cerca un comune" placeholder="Cerca un comune" value={f.search} onChange={(e) => setF({ ...f, search: e.target.value })} style={controlStyle(T, { width: 220 })} />
            {flatMode && <Txt T={T} size={12} color={T.ink3} data-testid="adm-territory-count">{listed.length} comuni</Txt>}
            {(f.filter || f.search) && <SmallButton T={T} onClick={() => setF({ ...f, filter: '', search: '' })}>Azzera filtri</SmallButton>}
          </div>
        </div>
        <div style={{ overflowX: 'auto', border: `1px solid ${T.line}`, borderRadius: 12, background: T.surface }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 1180 }}>
            <thead><tr>
              {[{ key: 'name', label: 'Territorio' }, ...COLUMNS].map(c => (
                <th key={c.key} scope="col" aria-sort={sort.key === c.key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'} style={{ ...th, textAlign: c.key === 'name' ? 'left' : 'right' }}>
                  <button type="button" onClick={() => setSort(s => ({ key: c.key, dir: s.key === c.key && s.dir === 'desc' ? 'asc' : 'desc' }))} style={{ all: 'unset', cursor: 'pointer' }}>{c.label} {sort.key === c.key ? (sort.dir === 'asc' ? '▲' : '▼') : ''}</button>
                </th>
              ))}
              <th style={{ ...th, position: 'relative' }}><span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>Azioni</span></th>
            </tr></thead>
            <tbody>
              {flatMode ? (listed.length ? listed.map(r => row(r, 0)) : <tr><td colSpan={COLUMNS.length + 2} style={{ ...td, textAlign: 'center', padding: 20 }}>Nessun comune corrisponde ai filtri.</td></tr>)
                : sortChildren(d.tree.map(withSessions)).map(r => (
                  <Fragment key={r.id}>
                    {row(r, 0)}
                    {open[`region:${r.id}`] && sortChildren(r.children.map(withSessions)).map(p => (
                      <Fragment key={p.id}>
                        {row(p, 1)}
                        {open[`province:${p.id}`] && sortChildren(p.children.map(withSessions)).map(m => row(m, 2))}
                      </Fragment>
                    ))}
                  </Fragment>
                ))}
            </tbody>
          </table>
        </div>
        {test && <Txt T={T} size={11} color={T.ink3} style={{ display: 'block', marginTop: 6 }}>Soglie: almeno {d.thresholds.minAdvertisers} inserzionisti attivi, budget Google minimo {money(d.thresholds.minActivationCents)}, «molte auto» da {d.thresholds.manyCars}, «poco traffico» sotto {d.thresholds.lowSessionsPerCar} sessioni per auto, «molto traffico» da {count(d.thresholds.highSessions)} sessioni, «poche auto» sotto {d.thresholds.fewCars}.</Txt>}
      </Card>

      <Card T={T} title="Quote personalizzate e storico" testId="adm-territory-overrides">
        <DataTable T={T} rows={overrideRows} testId="adm-overrides-table" isDesktop={isDesktop} dense pageSize={8} initialSort={{ key: 'createdAt', dir: 'desc' }} csvName="quote-territoriali"
          columns={[
            { key: 'label', label: 'Territorio' }, { key: 'value', label: 'Quota Google' }, { key: 'effectiveAt', label: 'In vigore dal', render: r => dateOnly(r.effectiveAt) },
            { key: 'state', label: 'Stato', render: r => <Badge T={T} tone={r.scheduled ? 'accent' : 'neutral'}>{r.state}</Badge> },
            { key: 'reason', label: 'Motivazione', wrap: true }, { key: 'operator', label: 'Operatore' }, { key: 'createdAt', label: 'Registrata', render: r => dateTime(r.createdAt) },
          ]} />
      </Card>

      {edit && <RateDialog T={T} node={edit} operator={operator} globalBps={d.globalBps} onClose={() => setEdit(null)} onSaved={(scheduled) => { toast.success(scheduled ? 'Quota programmata. Modifica registrata.' : 'Quota aggiornata per i nuovi acquisti. Modifica registrata.'); data.reload(); }} />}
    </AdminPage>
  );
}

function RateDialog({ T, node, operator, globalBps, onClose, onSaved }) {
  const today = romeToday();
  const [mode, setMode] = useState('custom');
  const [pct, setPct] = useState(String((node.rate?.bps ?? globalBps) / 100).replace('.', ','));
  const [effectiveAt, setEffectiveAt] = useState(today);
  const bps = pctToBps(pct);
  const valid = mode === 'inherit' || (Number.isInteger(bps) && bps >= 0 && bps <= 10000);
  return (
    <ActionDialog T={T} open title={`Quota Google · ${node.name} (${LEVELS[node.level]})`} operator={operator} noteRequired noteLabel="Motivazione (obbligatoria)" confirmLabel="Salva quota"
      body={`Attuale: ${formatPct(node.rate?.bps)}${node.rate?.custom ? ' personalizzata' : ` ereditata da ${node.rate?.from}`}. Vale per i nuovi acquisti nel territorio e nei livelli sotto che non hanno una quota propria; le campagne già pagate non cambiano.`}
      validate={() => (!valid ? 'Inserisci una percentuale tra 0 e 100.' : effectiveAt < today ? 'Non si può applicare una modifica al passato.' : null)}
      onClose={onClose}
      onConfirm={async ({ note }) => {
        await setTerritoryRate({ level: node.level, id: node.id, bps: mode === 'inherit' ? null : bps, effectiveAt, reason: note });
        onSaved(effectiveAt > today);
      }}>
      <fieldset style={{ border: 0, padding: 0, margin: 0, display: 'grid', gap: 8 }}>
        <legend style={{ fontFamily: T.fontBody, fontSize: 12, fontWeight: 600, marginBottom: 6 }}>Quota</legend>
        <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <input type="radio" name="rate-mode" checked={mode === 'custom'} onChange={() => setMode('custom')} />
          <Txt T={T} size={13}>Personalizzata</Txt>
          <input aria-label="Quota Google %" inputMode="decimal" value={pct} disabled={mode !== 'custom'} onChange={(e) => setPct(e.target.value)} data-testid="adm-rate-input" style={controlStyle(T, { width: 80, textAlign: 'right' })} />
          <Txt T={T} size={13}>%</Txt>
          {valid && mode === 'custom' && <Txt T={T} size={12} color={T.ink3}>MoviQ {formatPct(10000 - bps, 2)}</Txt>}
        </label>
        <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <input type="radio" name="rate-mode" checked={mode === 'inherit'} onChange={() => setMode('inherit')} disabled={!node.rate?.custom} />
          <Txt T={T} size={13} color={node.rate?.custom ? T.ink1 : T.ink3}>Eredita dal livello superiore{node.rate?.custom ? '' : ' (già ereditata)'}</Txt>
        </label>
      </fieldset>
      <label style={{ display: 'grid', gap: 3 }}><Txt T={T} size={12} weight={600}>In vigore dal</Txt>
        <input type="date" aria-label="In vigore dal" min={today} value={effectiveAt} onChange={(e) => setEffectiveAt(e.target.value)} style={controlStyle(T, { width: 170 })} /></label>
    </ActionDialog>
  );
}


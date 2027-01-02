import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../../../components/icons.jsx';
import { Txt } from '../../../components/ui.jsx';
import { sortRows, searchRows, paginate } from '../analytics/analyticsModel.js';
import { toCsv, csvFileName, downloadCsv } from './csv.js';
import { romeToday } from '../services/campaignModel.js';

// Tabella condivisa da dashboard noleggiatore e Super Admin (ADV-07).
// columns: [{ key, label, sortable = true, align, render(row), csv: false | { type, value(row) }, width, hidden }]
// hidden: true = colonna solo nel CSV (dati completi senza allargare la tabella).
// Ordinamento, ricerca, paginazione ed esportazione CSV sono sempre sui dati
// già filtrati e autorizzati che la pagina ha ricevuto: il CSV non chiede
// nulla di più al server.

export function DataTable({
  T, rows, columns, rowKey = 'id', initialSort, searchKeys, searchPlaceholder = 'Cerca',
  pageSize = 10, csvName, toolbar, rowHref, rowLabel, emptyText = 'Nessun risultato', testId = 'adv-table',
  isDesktop = true, mobileCard, dense = false, rowTone,
}) {
  const [sort, setSort] = useState(initialSort || { key: columns[0].key, dir: 'desc' });
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => (searchKeys ? searchRows(rows, query, searchKeys) : rows), [rows, query, searchKeys]);
  const sorted = useMemo(() => {
    const col = columns.find(c => c.key === sort.key);
    if (!col) return filtered;
    if (col.sortValue) return sortRows(filtered.map(r => ({ ...r, __s: col.sortValue(r) })), '__s', sort.dir);
    return sortRows(filtered, sort.key, sort.dir);
  }, [filtered, sort, columns]);
  const view = paginate(sorted, page, pageSize);
  const shown = columns.filter(c => !c.hidden);

  const toggle = (key) => {
    setPage(1);
    setSort(s => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'desc' }));
  };
  const exportCsv = () => {
    const cols = columns.filter(c => c.csv !== false).map(c => ({ key: c.key, label: c.csv?.label || c.label, type: c.csv?.type, value: c.csv?.value }));
    downloadCsv(csvFileName(csvName, romeToday()), toCsv(sorted, cols));
  };

  const cell = { padding: dense ? '8px 10px' : '11px 12px', borderBottom: `1px solid ${T.line}`, fontFamily: T.fontBody, fontSize: 13, verticalAlign: 'middle' };
  const input = { height: 36, boxSizing: 'border-box', padding: '0 10px 0 32px', border: `1px solid ${T.line}`, borderRadius: 10, fontFamily: T.fontBody, fontSize: 13, background: T.surface, color: T.ink1, width: isDesktop ? 240 : '100%' };

  return (
    <div data-testid={testId}>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 10 }}>
        {searchKeys && (
          <label style={{ position: 'relative', flex: isDesktop ? 'none' : '1 1 100%' }}>
            <span style={{ position: 'absolute', left: 10, top: 10 }}><Icon name="search" size={15} color={T.ink3} T={T} /></span>
            <input type="search" aria-label={searchPlaceholder} placeholder={searchPlaceholder} value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} style={input} />
          </label>
        )}
        {toolbar}
        <span style={{ flex: 1 }} />
        <Txt T={T} size={12} color={T.ink3} data-testid={`${testId}-count`}>{view.total === 1 ? '1 risultato' : `${view.total} risultati`}</Txt>
        {csvName && (
          <button type="button" onClick={exportCsv} disabled={!view.total} style={{ height: 34, padding: '0 12px', borderRadius: 999, border: `1px solid ${T.line}`, background: T.surface, fontFamily: T.fontBody, fontSize: 12, fontWeight: 600, cursor: view.total ? 'pointer' : 'not-allowed', opacity: view.total ? 1 : 0.5, color: T.ink1 }}>
            Esporta CSV
          </button>
        )}
      </div>

      {!view.total ? (
        <div style={{ padding: 24, textAlign: 'center', background: T.surface, border: `1px dashed ${T.lineStrong}`, borderRadius: 12 }}>
          <Txt T={T} size={13} color={T.ink2}>{emptyText}</Txt>
        </div>
      ) : !isDesktop && mobileCard ? (
        <div style={{ display: 'grid', gap: 10 }}>
          <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <Txt T={T} size={12} color={T.ink2}>Ordina per</Txt>
            <select value={`${sort.key}:${sort.dir}`} onChange={(e) => { const [key, dir] = e.target.value.split(':'); setSort({ key, dir }); setPage(1); }} style={{ height: 32, borderRadius: 8, border: `1px solid ${T.line}`, fontFamily: T.fontBody, fontSize: 12, background: T.surface, flex: 1, minWidth: 0 }}>
              {shown.filter(c => c.sortable !== false).flatMap(c => [
                <option key={`${c.key}:desc`} value={`${c.key}:desc`}>{c.label} ↓</option>,
                <option key={`${c.key}:asc`} value={`${c.key}:asc`}>{c.label} ↑</option>,
              ])}
            </select>
          </label>
          {view.rows.map(r => <div key={r[rowKey]}>{mobileCard(r)}</div>)}
        </div>
      ) : (
        <div style={{ overflowX: 'auto', background: T.surface, border: `1px solid ${T.line}`, borderRadius: 12 }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 640 }}>
            <thead>
              <tr>
                {shown.map(c => {
                  const active = sort.key === c.key;
                  const aria = active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none';
                  return (
                    <th key={c.key} scope="col" aria-sort={c.sortable === false ? undefined : aria} style={{ ...cell, textAlign: c.align || 'left', background: T.bg, color: T.ink2, fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', whiteSpace: 'nowrap', width: c.width }}>
                      {c.sortable === false ? c.label : (
                        <button type="button" onClick={() => toggle(c.key)} style={{ all: 'unset', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          {c.label}<span aria-hidden="true" style={{ opacity: active ? 1 : 0.3, fontSize: 10 }}>{active && sort.dir === 'asc' ? '▲' : '▼'}</span>
                        </button>
                      )}
                    </th>
                  );
                })}
                {rowHref && <th style={{ ...cell, background: T.bg, width: 30, position: 'relative' }}><span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>Apri</span></th>}
              </tr>
            </thead>
            <tbody>
              {view.rows.map(r => (
                <tr key={r[rowKey]} data-row={r[rowKey]} style={{ background: rowTone?.(r) || undefined }}>
                  {shown.map(c => <td key={c.key} style={{ ...cell, textAlign: c.align || 'left', whiteSpace: c.wrap ? 'normal' : 'nowrap' }}>{c.render ? c.render(r) : r[c.key] ?? '—'}</td>)}
                  {rowHref && (
                    <td style={cell}>
                      <Link to={rowHref(r)} aria-label={rowLabel ? rowLabel(r) : 'Apri dettaglio'} style={{ display: 'inline-flex', color: T.ink1 }}><Icon name="chevron" size={16} T={T} /></Link>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {view.pages > 1 && (
        <nav aria-label="Pagine" style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 8, marginTop: 10 }}>
          <PageBtn T={T} disabled={view.page <= 1} onClick={() => setPage(view.page - 1)} label="Pagina precedente" icon="chevronLeft" />
          <Txt T={T} size={12} color={T.ink2}>Pagina {view.page} di {view.pages}</Txt>
          <PageBtn T={T} disabled={view.page >= view.pages} onClick={() => setPage(view.page + 1)} label="Pagina successiva" icon="chevron" />
        </nav>
      )}
    </div>
  );
}

function PageBtn({ T, disabled, onClick, label, icon }) {
  return (
    <button type="button" aria-label={label} disabled={disabled} onClick={onClick} style={{ width: 32, height: 32, borderRadius: 999, border: `1px solid ${T.line}`, background: T.surface, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.4 : 1 }}>
      <Icon name={icon} size={14} T={T} />
    </button>
  );
}

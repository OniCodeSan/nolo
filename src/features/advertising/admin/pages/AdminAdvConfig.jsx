import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Badge, TabPills, Txt } from '../../../../components/ui.jsx';
import { useToast } from '../../../../state/ToastContext.jsx';
import { ErrorState, LoadingState, Notice } from '../../components/CampaignBits.jsx';
import { useLoad } from '../../hooks/useAdvData.js';
import { DataTable } from '../../reports/DataTable.jsx';
import { addDays, romeToday, eurosToCents, centsToEuroInput } from '../../services/campaignModel.js';
import {
  CONFIG_FIELDS, validateConfig, configDiff, formatConfigValue, splitCents, complementBps, formatPct, simulate, SIMULATOR_DEFAULTS,
} from '../adminModel.js';
import { getEconomicConfig, saveEconomicConfig, listScenarios, saveScenario, deleteScenario } from '../adminService.js';
import { useAdvAdmin } from '../AdvAdminLayout.jsx';
import { ActionDialog } from '../components/ActionDialog.jsx';
import { AdminPage, Card, Tile, TileGrid, SmallButton, money, dateOnly, dateTime, controlStyle } from '../components/AdminBits.jsx';

// Configurazione economica (solo Super Admin). Le modifiche valgono per i
// NUOVI acquisti a partire dalla data scelta: le campagne già pagate tengono la
// percentuale fissata al pagamento (adv.orders). Il simulatore è separato e
// non può cambiare i parametri reali.

const SLIDER = { googleBps: [0, 10000, 100], minDailyCents: [100, 5000, 100], maxDailyCents: [1000, 100000, 500], minDays: [1, 60, 1], maxDays: [7, 366, 1], maxRadiusKm: [5, 100, 5], maxFleetCars: [2, 20, 1], leadDays: [0, 14, 1] };

// Valore mostrato nel campo (euro, percentuale o intero) ↔ valore salvato.
const toInput = (f, v) => (v == null ? '' : f.kind === 'cents' ? centsToEuroInput(v) : f.kind === 'bps' ? String(v / 100).replace('.', ',') : String(v));
const fromInput = (f, text) => {
  const t = String(text).trim().replace(',', '.');
  if (t === '') return null;
  if (f.kind === 'cents') return eurosToCents(text);
  const n = Number(t);
  if (!Number.isFinite(n)) return NaN;
  return f.kind === 'bps' ? Math.round(n * 100) : n;
};

export function AdminAdvConfig() {
  const { T, isDesktop } = useAdvAdmin();
  const [params, setParams] = useSearchParams();
  const view = params.get('vista') === 'simulatore' ? 'sim' : 'config';
  return (
    <AdminPage T={T} isDesktop={isDesktop} testId="adm-config" title="Configurazione economica" subtitle="Parametri commerciali della pubblicità. I valori iniziali sono dimostrativi, non un listino."
      actions={<TabPills T={T} tabs={[{ id: 'config', l: 'Parametri operativi' }, { id: 'sim', l: 'Simulatore' }]} value={view} onChange={(v) => setParams(v === 'sim' ? { vista: 'simulatore' } : {}, { replace: true })} />}>
      {view === 'sim' ? <SimulatorPanel /> : <ConfigPanel />}
    </AdminPage>
  );
}

function ConfigPanel() {
  const { T, isDesktop, operator } = useAdvAdmin();
  const toast = useToast();
  const data = useLoad(() => getEconomicConfig(), []);
  const today = romeToday();
  const [text, setText] = useState(null);
  const [effectiveAt, setEffectiveAt] = useState(addDays(today, 1));
  const [confirm, setConfirm] = useState(false);
  const [example, setExample] = useState({ dailyCents: 1000, days: 15 });

  const current = data.data?.current;
  useEffect(() => { if (current && !text) setText(Object.fromEntries(CONFIG_FIELDS.map(f => [f.key, toInput(f, current.values[f.key])]))); }, [current]); // eslint-disable-line react-hooks/exhaustive-deps

  const values = useMemo(() => (text ? Object.fromEntries(CONFIG_FIELDS.map(f => [f.key, fromInput(f, text[f.key])])) : null), [text]);
  if (data.loading && !data.data) return <LoadingState T={T} />;
  if (data.error) return <ErrorState T={T} error={data.error} onRetry={data.reload} />;
  if (!values) return null;

  const errors = validateConfig(values, { today, effectiveAt });
  const diff = configDiff(current.values, values);
  const split = Number.isInteger(values.googleBps) ? splitCents(example.dailyCents * example.days, values.googleBps) : null;
  const before = splitCents(example.dailyCents * example.days, current.values.googleBps);
  const set = (k, v) => setText(t => ({ ...t, [k]: v }));
  const reset = () => setText(Object.fromEntries(CONFIG_FIELDS.map(f => [f.key, toInput(f, current.values[f.key])])));

  const historyRows = data.data.history.map((v, i, all) => {
    const prev = all.find(x => x.version === v.version - 1);
    const status = v.effectiveAt > today ? 'Programmata' : v.version === current.version ? 'In vigore' : 'Superata';
    return { ...v, id: v.version, status, changes: prev ? configDiff(prev.values, v.values).map(d => `${d.label}: ${formatConfigValue(d.kind, d.before)} → ${formatConfigValue(d.kind, d.after)}`).join(' · ') || '—' : 'Valori iniziali' };
  });

  return (
    <>
      <Notice T={T} tone="info" icon="settings" title={`In vigore: versione ${current.version} dal ${dateOnly(current.effectiveAt)}`} style={{ marginBottom: 12 }}>
        Le modifiche si applicano solo ai nuovi acquisti dalla data di entrata in vigore. Le campagne già pagate mantengono la quota Google fissata al pagamento.
        {data.data.pending.length > 0 && ` Programmate: ${data.data.pending.map(p => `v${p.version} dal ${dateOnly(p.effectiveAt)}`).join(', ')}.`}
      </Notice>
      <div style={{ display: 'grid', gridTemplateColumns: isDesktop ? 'minmax(0, 1.6fr) minmax(0, 1fr)' : '1fr', gap: 14, alignItems: 'start' }}>
        <Card T={T} title="Parametri" testId="adm-config-form">
          <div style={{ display: 'grid', gap: 14 }}>
            {CONFIG_FIELDS.map(f => {
              const v = values[f.key];
              const [min, max, step] = SLIDER[f.key];
              const changed = v !== current.values[f.key];
              return (
                <div key={f.key} data-field={f.key} style={{ display: 'grid', gap: 4 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'baseline', flexWrap: 'wrap' }}>
                    <label htmlFor={`cfg-${f.key}`}><Txt T={T} size={13} weight={600}>{f.label}</Txt></label>
                    <Txt T={T} size={11} color={changed ? T.ink1 : T.ink3}>{changed ? `Attuale ${formatConfigValue(f.kind, current.values[f.key])}` : 'Invariato'}</Txt>
                  </div>
                  <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                    <input type="range" min={min} max={max} step={step} value={Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : min} aria-label={`${f.label} (cursore)`}
                      onChange={(e) => set(f.key, toInput(f, Number(e.target.value)))} style={{ flex: 1, minWidth: 0, accentColor: T.accentDeep }} />
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <input id={`cfg-${f.key}`} inputMode="decimal" value={text[f.key]} onChange={(e) => set(f.key, e.target.value)} aria-invalid={!!errors[f.key]}
                        style={controlStyle(T, { width: 86, textAlign: 'right', borderColor: errors[f.key] ? T.alert : T.line })} />
                      <Txt T={T} size={12} color={T.ink3} style={{ width: 42 }}>{f.unit}</Txt>
                    </span>
                  </div>
                  {f.key === 'googleBps' && Number.isInteger(v) && <Txt T={T} size={12} color={T.ink2} data-testid="adm-config-complement">MoviQ trattiene automaticamente il complemento: <strong>{formatPct(complementBps(v), 2)}</strong></Txt>}
                  {errors[f.key] && <Txt T={T} size={12} color={T.alert} role="alert">{errors[f.key]}</Txt>}
                </div>
              );
            })}
          </div>
        </Card>
        <div style={{ minWidth: 0 }}>
          <Card T={T} title="Effetto su un acquisto" hint="Simulazione immediata sui valori inseriti." testId="adm-config-preview">
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
              <label style={{ display: 'grid', gap: 3 }}><Txt T={T} size={11} weight={600} color={T.ink3}>Budget giornaliero</Txt>
                <select aria-label="Budget giornaliero di esempio" value={example.dailyCents} onChange={(e) => setExample({ ...example, dailyCents: Number(e.target.value) })} style={controlStyle(T)}>{[300, 500, 1000, 2000, 5000].map(c => <option key={c} value={c}>{money(c)}</option>)}</select></label>
              <label style={{ display: 'grid', gap: 3 }}><Txt T={T} size={11} weight={600} color={T.ink3}>Durata</Txt>
                <select aria-label="Durata di esempio" value={example.days} onChange={(e) => setExample({ ...example, days: Number(e.target.value) })} style={controlStyle(T)}>{[7, 15, 30, 90].map(d => <option key={d} value={d}>{d} giorni</option>)}</select></label>
            </div>
            <TileGrid T={T} isDesktop columns={2}>
              <Tile T={T} testKey="exTotal" label="Acquisto" value={money(example.dailyCents * example.days)} />
              <Tile T={T} testKey="exGoogle" label="Accantonato per Google" value={split ? money(split.googleCents) : '—'} note={before && split && before.googleCents !== split.googleCents ? `oggi ${money(before.googleCents)}` : null} />
              <Tile T={T} testKey="exInternal" label="Quota interna MoviQ" value={split ? money(split.internalCents) : '—'} note={before && split && before.internalCents !== split.internalCents ? `oggi ${money(before.internalCents)}` : null} />
              <Tile T={T} testKey="exRange" label="Acquisto minimo / massimo" value={Number.isInteger(values.minDailyCents) && Number.isInteger(values.maxDailyCents) && Number.isInteger(values.minDays) && Number.isInteger(values.maxDays) ? `${money(values.minDailyCents * values.minDays)} – ${money(values.maxDailyCents * values.maxDays)}` : '—'} />
            </TileGrid>
          </Card>
          <Card T={T} title="Applica la modifica">
            <div style={{ display: 'grid', gap: 10 }}>
              <label style={{ display: 'grid', gap: 3 }}><Txt T={T} size={12} weight={600}>In vigore dal</Txt>
                <input type="date" aria-label="In vigore dal" min={today} value={effectiveAt} onChange={(e) => setEffectiveAt(e.target.value)} style={controlStyle(T, { width: 170 })} /></label>
              {errors.effectiveAt && <Txt T={T} size={12} color={T.alert} role="alert">{errors.effectiveAt}</Txt>}
              <Txt T={T} size={12} color={T.ink2} data-testid="adm-config-diff">{diff.length ? diff.map(d => `${d.label}: ${formatConfigValue(d.kind, d.before)} → ${formatConfigValue(d.kind, d.after)}`).join(' · ') : 'Nessuna modifica rispetto alla versione in vigore.'}</Txt>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <SmallButton T={T} tone="dark" disabled={!diff.length || Object.keys(errors).length > 0} onClick={() => setConfirm(true)} testId="adm-config-save">Salva nuova versione</SmallButton>
                {diff.length > 0 && <SmallButton T={T} onClick={reset}>Annulla modifiche</SmallButton>}
              </div>
            </div>
          </Card>
        </div>
      </div>
      <Card T={T} title="Storico delle versioni" testId="adm-config-history">
        <DataTable T={T} rows={historyRows} rowKey="id" testId="adm-config-history-table" isDesktop={isDesktop} dense pageSize={10} initialSort={{ key: 'version', dir: 'desc' }} csvName="configurazione-storico"
          columns={[
            { key: 'version', label: 'Versione', render: r => `v${r.version}`, csv: { type: 'int' } },
            { key: 'status', label: 'Stato', render: r => <Badge T={T} tone={r.status === 'In vigore' ? 'success' : r.status === 'Programmata' ? 'accent' : 'neutral'}>{r.status}</Badge> },
            { key: 'effectiveAt', label: 'In vigore dal', render: r => dateOnly(r.effectiveAt) },
            { key: 'changes', label: 'Modifiche', wrap: true, sortable: false },
            { key: 'reason', label: 'Motivazione', wrap: true, sortable: false },
            { key: 'operator', label: 'Operatore' },
            { key: 'createdAt', label: 'Registrata', render: r => dateTime(r.createdAt) },
          ]} />
      </Card>
      {confirm && (
        <ActionDialog T={T} open title={`Nuova versione v${data.data.latestVersion + 1}`} operator={operator} noteRequired noteLabel="Motivazione (obbligatoria)" confirmLabel="Salva versione" testId="adm-dialog"
          body={`${diff.map(d => `${d.label}: ${formatConfigValue(d.kind, d.before)} → ${formatConfigValue(d.kind, d.after)}`).join(' · ')}. In vigore dal ${dateOnly(effectiveAt)} solo per i nuovi acquisti; le campagne già pagate non cambiano.`}
          onClose={() => setConfirm(false)}
          onConfirm={async ({ note }) => {
            await saveEconomicConfig({ values, effectiveAt, reason: note, expectedVersion: data.data.latestVersion });
            toast.success('Configurazione salvata. Modifica registrata.');
            setText(null);
            data.reload();
          }} />
      )}
    </>
  );
}

// ─── Simulatore ─────────────────────────────────────────────────────────

const SIM_FIELDS = [
  { key: 'hosts', label: 'Noleggiatori', unit: '', step: 10, max: 20000 },
  { key: 'payingPct', label: 'Percentuale paganti', unit: '%', step: 1, max: 100 },
  { key: 'avgMonthlyCents', label: 'Spesa media mensile', unit: '€', cents: true, step: 500, max: 200000 },
  { key: 'googlePct', label: 'Quota Google', unit: '%', step: 1, max: 100 },
  { key: 'feePct', label: 'Commissioni di pagamento', unit: '%', step: 0.1, max: 10 },
  { key: 'fixedMonthlyCents', label: 'Costi fissi mensili', unit: '€', cents: true, step: 10000, max: 5000000 },
  { key: 'otherVariablePct', label: 'Altri costi variabili', unit: '%', step: 0.5, max: 50 },
];

function SimulatorPanel() {
  const { T, isDesktop, operator } = useAdvAdmin();
  const toast = useToast();
  const [inputs, setInputs] = useState(SIMULATOR_DEFAULTS);
  const [name, setName] = useState('');
  const [remove, setRemove] = useState(null);
  const scenarios = useLoad(() => listScenarios(), []);
  const config = useLoad(() => getEconomicConfig(), []);
  const r = simulate(inputs);
  const num = (f, raw) => { const n = Number(String(raw).replace(',', '.')); return Number.isFinite(n) ? (f.cents ? Math.round(n * 100) : n) : 0; };
  const shown = (f) => (f.cents ? inputs[f.key] / 100 : inputs[f.key]);

  return (
    <>
      <Notice T={T} tone="accent" icon="sparkle" title="Solo simulazione" style={{ marginBottom: 12 }} data-testid="adm-sim-notice">
        Nessun valore del simulatore modifica i parametri reali. Gli scenari salvati restano separati dalla configurazione operativa.
      </Notice>
      <div style={{ display: 'grid', gridTemplateColumns: isDesktop ? 'minmax(0, 1fr) minmax(0, 1.2fr)' : '1fr', gap: 14, alignItems: 'start' }}>
        <Card T={T} title="Ipotesi" testId="adm-sim-inputs" action={config.data && <SmallButton T={T} onClick={() => setInputs({ ...inputs, googlePct: config.data.current.values.googleBps / 100 })}>Usa la quota Google attuale</SmallButton>}>
          <div style={{ display: 'grid', gap: 12 }}>
            {SIM_FIELDS.map(f => (
              <label key={f.key} style={{ display: 'grid', gap: 4 }} data-sim={f.key}>
                <Txt T={T} size={13} weight={600}>{f.label}</Txt>
                <span style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                  <input type="range" min={0} max={f.max} step={f.step} value={shown(f)} aria-label={`${f.label} (cursore)`} onChange={(e) => setInputs({ ...inputs, [f.key]: num(f, e.target.value) })} style={{ flex: 1, minWidth: 0, accentColor: T.accentDeep }} />
                  <input aria-label={f.label} inputMode="decimal" value={String(shown(f)).replace('.', ',')} onChange={(e) => setInputs({ ...inputs, [f.key]: num(f, e.target.value) })} style={controlStyle(T, { width: 96, textAlign: 'right' })} />
                  <Txt T={T} size={12} color={T.ink3} style={{ width: 14 }}>{f.unit}</Txt>
                </span>
              </label>
            ))}
            <SmallButton T={T} onClick={() => setInputs(SIMULATOR_DEFAULTS)}>Ripristina l’esempio</SmallButton>
          </div>
        </Card>
        <div style={{ minWidth: 0 }}>
          <Card T={T} title="Risultato mensile" testId="adm-sim-results">
            <TileGrid T={T} isDesktop={isDesktop} columns={3}>
              <Tile T={T} testKey="paying" label="Noleggiatori paganti" value={new Intl.NumberFormat('it-IT').format(r.paying)} />
              <Tile T={T} testKey="revenueMonthly" label="Ricavi pubblicitari mensili" value={money(r.revenueMonthly)} />
              <Tile T={T} testKey="revenueYearly" label="Ricavi annualizzati" value={money(r.revenueYearly)} />
              <Tile T={T} testKey="googleMonthly" label="Quota Google mensile" value={money(r.googleMonthly)} />
              <Tile T={T} testKey="internalMonthly" label="Quota MoviQ mensile" value={money(r.internalMonthly)} />
              <Tile T={T} testKey="contributionMonthly" label="Margine di contribuzione" value={money(r.contributionMonthly)} note={`Dopo commissioni ${money(r.feesMonthly)} e altri variabili ${money(r.otherVariableMonthly)}`} />
              <Tile T={T} testKey="operatingMonthly" label="Risultato operativo" value={money(r.operatingMonthly)} emphasis note="Margine meno costi fissi" />
            </TileGrid>
          </Card>
          <Card T={T} title="Scenari salvati" testId="adm-scenarios">
            <form onSubmit={async (e) => {
              e.preventDefault();
              if (!name.trim()) return;
              try { await saveScenario({ name, inputs }); setName(''); toast.success('Scenario salvato.'); scenarios.reload(); } catch (err) { toast.error(err.message); }
            }} style={{ display: 'flex', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
              <input aria-label="Nome dello scenario" placeholder="Nome dello scenario" value={name} onChange={(e) => setName(e.target.value.slice(0, 80))} style={controlStyle(T, { flex: 1, minWidth: 160 })} />
              <SmallButton T={T} type="submit" tone="dark" disabled={!name.trim()} testId="adm-scenario-save">Salva scenario</SmallButton>
            </form>
            {scenarios.error ? <ErrorState T={T} error={scenarios.error} onRetry={scenarios.reload} />
              : !scenarios.data?.length ? <Txt T={T} size={13} color={T.ink3}>Nessuno scenario salvato.</Txt>
                : (
                  <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 6 }}>
                    {scenarios.data.map(s => {
                      const x = simulate(s.inputs);
                      return (
                        <li key={s.id} data-scenario={s.id} style={{ display: 'flex', gap: 8, alignItems: 'center', padding: '8px 10px', border: `1px solid ${T.line}`, borderRadius: 10, flexWrap: 'wrap' }}>
                          <span style={{ flex: 1, minWidth: 140 }}><Txt T={T} size={13} weight={600} style={{ display: 'block' }}>{s.name}</Txt><Txt T={T} size={11} color={T.ink3}>{money(x.revenueMonthly)} al mese · {dateTime(s.updatedAt)}</Txt></span>
                          <SmallButton T={T} onClick={() => setInputs({ ...SIMULATOR_DEFAULTS, ...s.inputs })}>Carica</SmallButton>
                          <SmallButton T={T} onClick={() => setRemove(s)}>Elimina</SmallButton>
                        </li>
                      );
                    })}
                  </ul>
                )}
          </Card>
        </div>
      </div>
      {remove && (
        <ActionDialog T={T} open title={`Eliminare lo scenario "${remove.name}"?`} body="Lo scenario viene rimosso. Non ha effetti sui parametri reali." operator={operator} hideNote confirmLabel="Elimina" tone="alert"
          onClose={() => setRemove(null)} onConfirm={async () => { await deleteScenario(remove.id); scenarios.reload(); }} />
      )}
    </>
  );
}

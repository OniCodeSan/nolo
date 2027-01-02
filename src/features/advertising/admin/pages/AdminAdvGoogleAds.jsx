import { useEffect, useState } from 'react';
import { Badge, H, Txt } from '../../../../components/ui.jsx';
import { useToast } from '../../../../state/ToastContext.jsx';
import { ErrorState, LoadingState, Notice } from '../../components/CampaignBits.jsx';
import { useLoad } from '../../hooks/useAdvData.js';
import { DataTable } from '../../reports/DataTable.jsx';
import { eurosToCents, centsToEuroInput } from '../../services/campaignModel.js';
import { getGoogleAds, updateGoogleControls } from '../adminService.js';
import { useAdvAdmin } from '../AdvAdminLayout.jsx';
import { ActionDialog } from '../components/ActionDialog.jsx';
import { AdminPage, Card, Tile, TileGrid, SmallButton, money, count, dateTime, controlStyle } from '../components/AdminBits.jsx';

// Centro di controllo Google Ads (solo Super Admin). In questa fase NON c'è
// alcun collegamento: niente API esterne, niente campagne reali. La pagina
// mostra lo stato che il server fornirà e scrive solo i controlli interni.

export const GOOGLE_STATUS = {
  active: { label: 'Attiva', tone: 'success' },
  limited: { label: 'Sotto soglia', tone: 'accent' },
  idle: { label: 'Senza budget', tone: 'neutral' },
  paused: { label: 'Zona ferma', tone: 'alert' },
  stopped: { label: 'Stop globale', tone: 'alert' },
  error: { label: 'Errore sync', tone: 'alert' },
};

const CONNECTION = { simulated: { label: 'Simulato · non collegato', tone: 'alert' }, connected: { label: 'Collegato', tone: 'success' }, disconnected: { label: 'Non collegato', tone: 'neutral' }, error: { label: 'Errore', tone: 'alert' } };

export function AdminAdvGoogleAds() {
  const { T, isDesktop, operator } = useAdvAdmin();
  const toast = useToast();
  const data = useLoad(() => getGoogleAds(), []);
  const [pending, setPending] = useState(null); // { title, body, patch, typed, tone, confirmLabel }
  const [form, setForm] = useState(null);
  const g = data.data;
  useEffect(() => {
    if (g) setForm({ dailyCap: centsToEuroInput(g.controls.dailyCapCents), monthlyCap: centsToEuroInput(g.controls.monthlyCapCents), minActivation: centsToEuroInput(g.controls.minActivationCents), alertPct: String(g.controls.exhaustionAlertPct), anomalyBlock: g.controls.anomalyBlock });
  }, [g]);

  if (data.loading && !g) return <AdminPage T={T} isDesktop={isDesktop} title="Google Ads"><LoadingState T={T} /></AdminPage>;
  if (data.error) return <AdminPage T={T} isDesktop={isDesktop} title="Google Ads"><ErrorState T={T} error={data.error} onRetry={data.reload} /></AdminPage>;

  const c = g.controls;
  const ask = (p) => setPending(p);
  const patchFromForm = () => {
    if (!form) return { error: 'Attendi il caricamento.' };
    const patch = { dailyCapCents: eurosToCents(form.dailyCap), monthlyCapCents: eurosToCents(form.monthlyCap), minActivationCents: eurosToCents(form.minActivation), exhaustionAlertPct: Number(form.alertPct), anomalyBlock: form.anomalyBlock };
    if ([patch.dailyCapCents, patch.monthlyCapCents, patch.minActivationCents].some(v => v == null)) return { error: 'Inserisci importi validi in euro.' };
    if (!Number.isInteger(patch.exhaustionAlertPct) || patch.exhaustionAlertPct < 1 || patch.exhaustionAlertPct > 100) return { error: 'La soglia di avviso va da 1 a 100%.' };
    if (patch.dailyCapCents > patch.monthlyCapCents) return { error: 'Il tetto giornaliero non può superare quello mensile.' };
    return { patch };
  };
  const formCheck = patchFromForm();
  const dirty = form && (formCheck.patch ? Object.entries(formCheck.patch).some(([k, v]) => c[k] !== v) : true);
  const toggleArea = (row) => {
    const stopped = c.stoppedAreas.includes(row.areaId);
    ask({
      title: `${stopped ? 'Riattivare' : 'Fermare'} Google Ads a ${row.territory}?`,
      body: stopped ? 'La campagna Google della zona potrà ripartire con il budget residuo.' : 'La campagna Google della zona smette di spendere. Il budget accantonato resta disponibile e vincolato alla zona.',
      patch: { stoppedAreas: stopped ? c.stoppedAreas.filter(x => x !== row.areaId) : [...c.stoppedAreas, row.areaId] }, tone: stopped ? 'success' : 'alert', confirmLabel: stopped ? 'Riattiva zona' : 'Ferma zona',
    });
  };

  return (
    <AdminPage T={T} isDesktop={isDesktop} testId="adm-google" title="Google Ads" subtitle="Budget accantonato sugli acquisti e campagne Google per territorio.">
      <Notice T={T} tone="alert" icon="settings" title="Nessun collegamento reale" style={{ marginBottom: 12 }} data-testid="adm-google-simulated">
        Google Ads non è collegato: nessuna chiamata esterna, nessuna campagna reale attivata. Stato, spese e clic sono simulati per provare i controlli.
      </Notice>

      <Card T={T} testId="adm-global-stop" style={{ border: `2px solid ${c.globalStop ? T.alert : T.line}`, background: c.globalStop ? T.coralSoft : T.surface }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div style={{ minWidth: 0 }}>
            <H T={T} as="h2" size="h4" style={{ fontSize: 16 }}>{c.globalStop ? 'Stop globale attivo' : 'Stop globale'}</H>
            <Txt T={T} size={13} color={T.ink2} style={{ display: 'block', marginTop: 2 }}>{c.globalStop ? 'Tutte le campagne Google sono ferme. Gli annunci sponsorizzati su MoviQ continuano a essere mostrati.' : 'Ferma subito la spesa di tutte le campagne Google. Da usare in caso di anomalie o errori.'}</Txt>
          </div>
          {c.globalStop
            ? <SmallButton T={T} tone="success" testId="adm-global-resume" onClick={() => ask({ title: 'Riprendere Google Ads?', body: 'Le campagne Google ripartono rispettando tetti, soglie e zone ferme.', patch: { globalStop: false }, tone: 'success', confirmLabel: 'Riprendi' })}>Riprendi Google Ads</SmallButton>
            : <SmallButton T={T} tone="alert" testId="adm-global-stop-button" style={{ height: 44, padding: '0 20px', fontSize: 14 }} onClick={() => ask({ title: 'Stop globale di Google Ads', body: 'Tutte le campagne Google smettono di spendere subito. Il budget accantonato resta disponibile.', patch: { globalStop: true }, typed: 'STOP', tone: 'alert', confirmLabel: 'Ferma tutto' })}>STOP GLOBALE</SmallButton>}
        </div>
      </Card>

      <div style={{ display: 'grid', gridTemplateColumns: isDesktop ? 'minmax(0, 1fr) minmax(0, 2fr)' : '1fr', gap: 14, alignItems: 'start' }}>
        <Card T={T} title="Connessione" testId="adm-google-connection">
          <div style={{ display: 'grid', gap: 6 }}>
            <Badge T={T} tone={CONNECTION[g.connection.status]?.tone || 'neutral'}>{CONNECTION[g.connection.status]?.label || g.connection.status}</Badge>
            <Txt T={T} size={13}>Account: {g.connection.account || '—'}</Txt>
            <Txt T={T} size={13}>Ultima sincronizzazione: {dateTime(g.connection.lastSyncAt)}</Txt>
            <Txt T={T} size={13} color={g.connection.lastError ? T.alert : T.ink2}>Ultimo errore: {g.connection.lastError ? `${dateTime(g.connection.lastError.at)} · ${g.connection.lastError.message}` : 'nessuno'}</Txt>
          </div>
        </Card>
        <Card T={T} title="Budget e risultati" testId="adm-google-totals" hint="Budget dall’inizio; spesa, clic e conversioni degli ultimi 30 giorni.">
          <TileGrid T={T} isDesktop={isDesktop} columns={4}>
            <Tile T={T} testKey="reserved" label="Accantonato" value={money(g.totals.reservedCents)} />
            <Tile T={T} testKey="committed" label="Impegnato (in attesa)" value={money(g.totals.committedCents)} />
            <Tile T={T} testKey="spent" label="Speso" value={money(g.totals.spentCents)} />
            <Tile T={T} testKey="available" label="Residuo" value={money(g.totals.availableCents)} tone={g.totals.availableCents < 0 ? 'alert' : 'neutral'} />
            <Tile T={T} testKey="activeCampaigns" label="Campagne Google attive" value={count(g.totals.activeCampaigns)} />
            <Tile T={T} testKey="avgCpc" label="CPC medio" value={money(g.totals.avgCpcCents)} />
            <Tile T={T} testKey="clicks" label="Clic" value={count(g.totals.clicks)} />
            <Tile T={T} testKey="conversions" label="Conversioni" value={count(g.totals.conversions)} note="Contatti attribuiti (simulati)" />
          </TileGrid>
        </Card>
      </div>

      <Card T={T} title="Controlli" testId="adm-google-controls" hint="Valgono per tutte le campagne Google. Ogni modifica chiede una motivazione ed è registrata.">
        {form && (
          <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'flex-end' }}>
            {[['dailyCap', 'Tetto giornaliero', '€'], ['monthlyCap', 'Tetto mensile', '€'], ['minActivation', 'Soglia minima di attivazione', '€'], ['alertPct', 'Avviso di esaurimento al', '%']].map(([k, l, u]) => (
              <label key={k} style={{ display: 'grid', gap: 3 }}>
                <Txt T={T} size={11} weight={600} color={T.ink3}>{l}</Txt>
                <span style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}><input aria-label={l} inputMode="decimal" value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} style={controlStyle(T, { width: 100, textAlign: 'right' })} /><Txt T={T} size={12} color={T.ink3}>{u}</Txt></span>
              </label>
            ))}
            <label style={{ display: 'flex', gap: 6, alignItems: 'center', height: 34 }}>
              <input type="checkbox" checked={form.anomalyBlock} onChange={(e) => setForm({ ...form, anomalyBlock: e.target.checked })} />
              <Txt T={T} size={13}>Blocca la spesa della zona in caso di anomalia critica</Txt>
            </label>
            <SmallButton T={T} tone="dark" disabled={!dirty || !!formCheck.error} testId="adm-google-save" onClick={() => ask({ title: 'Aggiornare i controlli di Google Ads?', body: 'I nuovi limiti valgono dalla prossima sincronizzazione.', patch: formCheck.patch, tone: 'dark', confirmLabel: 'Salva controlli' })}>Salva controlli</SmallButton>
          </div>
        )}
        {formCheck.error && dirty && <Txt T={T} size={12} color={T.alert} role="alert" style={{ display: 'block', marginTop: 8 }}>{formCheck.error}</Txt>}
      </Card>

      <Card T={T} title="Campagne Google per territorio" testId="adm-google-campaigns">
        <DataTable T={T} rows={g.campaigns} testId="adm-google-table" isDesktop={isDesktop} dense pageSize={12} initialSort={{ key: 'spent30Cents', dir: 'desc' }} searchKeys={['id', 'name', 'territory']} searchPlaceholder="Cerca campagna o territorio" csvName="google-ads-campagne"
          rowTone={r => (r.status === 'error' || r.availableCents < 0 ? T.coralSoft : r.exhausted ? T.accentSoft : undefined)}
          columns={[
            { key: 'name', label: 'Campagna', render: r => <span><Txt T={T} size={13} weight={600} style={{ display: 'block' }}>{r.territory}</Txt><Txt T={T} size={11} mono color={T.ink3}>{r.id}</Txt></span> },
            { key: 'id', label: 'ID', hidden: true },
            { key: 'territory', label: 'Territorio', hidden: true },
            { key: 'dailyBudgetCents', label: 'Budget/giorno', align: 'right', render: r => <span title={r.cappedByDaily ? 'Limitato dal tetto giornaliero' : undefined}>{money(r.dailyBudgetCents)}{r.cappedByDaily ? ' *' : ''}</span>, csv: { type: 'cents' } },
            { key: 'availableCents', label: 'Disponibile', align: 'right', render: r => <span style={{ color: r.availableCents < 0 ? T.alert : undefined, fontWeight: r.availableCents < 0 ? 700 : 400 }}>{money(r.availableCents)}</span>, csv: { type: 'cents' } },
            { key: 'spent30Cents', label: 'Spesa 30 gg', align: 'right', render: r => money(r.spent30Cents), csv: { type: 'cents' } },
            { key: 'clicks', label: 'Clic', align: 'right', render: r => count(r.clicks), csv: { type: 'int' } },
            { key: 'cpcCents', label: 'CPC', align: 'right', render: r => money(r.cpcCents), csv: { type: 'cents' } },
            { key: 'status', label: 'Stato', render: r => <Badge T={T} tone={GOOGLE_STATUS[r.status]?.tone}>{GOOGLE_STATUS[r.status]?.label || r.status}</Badge>, csv: { value: r => GOOGLE_STATUS[r.status]?.label || r.status } },
            { key: 'updatedAt', label: 'Aggiornata', render: r => <span style={{ fontSize: 12 }}>{dateTime(r.updatedAt)}</span> },
            { key: 'areaId', label: 'Zona', sortable: false, csv: false, render: r => <SmallButton T={T} style={{ height: 28, fontSize: 12 }} onClick={() => toggleArea(r)} aria-label={`${c.stoppedAreas.includes(r.areaId) ? 'Riattiva' : 'Ferma'} ${r.territory}`}>{c.stoppedAreas.includes(r.areaId) ? 'Riattiva' : 'Ferma'}</SmallButton> },
          ]} />
      </Card>

      <Card T={T} title="Ultime modifiche ai controlli" testId="adm-google-history">
        {!g.history.length ? <Txt T={T} size={13} color={T.ink3}>Nessuna modifica.</Txt> : (
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 6 }}>
            {g.history.map(h => <li key={h.id}><Txt T={T} size={12}><strong>{dateTime(h.at)}</strong> · {h.operator.email} · {h.after} <span style={{ color: T.ink3 }}>(prima: {h.before}) · {h.reason}</span></Txt></li>)}
          </ul>
        )}
      </Card>

      {pending && (
        <ActionDialog T={T} open title={pending.title} body={pending.body} operator={operator} typed={pending.typed} noteRequired noteLabel="Motivazione (obbligatoria)" tone={pending.tone} confirmLabel={pending.confirmLabel}
          onClose={() => setPending(null)}
          onConfirm={async ({ note }) => {
            await updateGoogleControls({ patch: pending.patch, reason: note });
            toast.success('Controlli aggiornati. Modifica registrata.');
            data.reload();
          }} />
      )}
    </AdminPage>
  );
}

// Prova end-to-end dell'anteprima ADV-07. Con l'anteprima accesa
// (node src/features/advertising/preview/dashboard/serve.mjs, porta 5180):
//   node src/features/advertising/tests/dashboard.e2e.mjs [--shots docs/adv/screenshots] [--only host|admin]
// Solo Supabase locale moviq-dev, in sola lettura. Accessi demo con token
// monouso generati dalla chiave locale (nessuna password). Statistiche e dati
// economici sono simulati nel browser; ogni richiesta non locale è bloccata.

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { service } from '../../../../local/client.mjs';

const BASE = 'http://127.0.0.1:5180';
const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; };
const SHOTS = arg('--shots');
const ONLY = arg('--only');
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

const sql = (q) => execFileSync('docker', ['exec', 'supabase_db_moviq-dev', 'psql', '-U', 'postgres', '-d', 'postgres', '-At', '-c', q], { encoding: 'utf8' }).trim();
const fingerprint = () => ['hosts', 'cars', 'profiles', 'adv.campaigns', 'adv.campaign_cars', 'adv.orders', 'adv.policies', 'adv.ledger', 'adv.operators', 'adv.wizard', 'adv.host_storefronts']
  .map(t => sql(`select coalesce(md5(string_agg(x::text, '|' order by x::text)), '-') from ${t} x`)).join(',');

const results = [];
const external = [];
const consoleErrors = [];
const check = async (name, fn) => {
  try { await fn(); results.push(['ok', name]); } catch (err) { results.push(['FAIL', name, err.message.split('\n').slice(0, 3).join(' ')]); }
};

// Nel lato noleggiatore non devono comparire quote interne né dati di altri.
export const HOST_FORBIDDEN_TEXT = /\b(google ads interna|quota google|quota interna|quote google|margine|margini|ripartizione|rotazione|punti base|bps|altri inserzionisti|spesa google)\b/i;
export const HOST_FORBIDDEN_KEYS = /"(google\w*|bps|internal\w*|policy\w*|margin\w*|share|split|allocation\w*|ledger|otherHosts|weight|rotation|operator\w*)"\s*:/i;

const before = fingerprint();
const browser = await chromium.launch();

async function open(device, email) {
  const mobile = device === 'mobile';
  const ctx = await browser.newContext({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 960 },
    isMobile: mobile, hasTouch: mobile, deviceScaleFactor: 1, locale: 'it-IT', timezoneId: 'Europe/Rome', acceptDownloads: true,
  });
  await ctx.route('**/*', route => {
    const u = new URL(route.request().url());
    if (u.hostname === '127.0.0.1' || u.protocol === 'data:' || u.protocol === 'blob:') return route.continue();
    external.push(route.request().url().slice(0, 100));
    return route.abort();
  });
  const page = await ctx.newPage();
  page.on('console', m => { if (m.type() === 'error') consoleErrors.push(`${device}: ${m.text().slice(0, 160)} @ ${(m.location().url || '').slice(0, 60)}`); });
  page.on('pageerror', e => consoleErrors.push(`${device}: ${e.message}`));
  page.on('dialog', d => d.accept());
  const { data, error } = await service.auth.admin.generateLink({ type: 'magiclink', email });
  if (error) throw error;
  await page.goto(`${BASE}/accesso-test?token_hash=${data.properties.hashed_token}&next=/`, { waitUntil: 'networkidle' });
  return { ctx, page };
}

const go = async (page, path) => { await page.goto(BASE + path, { waitUntil: 'networkidle' }); };
const resetHost = async (page, seed) => {
  await page.evaluate((s) => { localStorage.setItem('moviq.adv.preview.seed', s); window.__advMock.sim.reset(s); window.__advMock.sim.restoreNetwork(); sessionStorage.removeItem('moviq.adv.stats.query'); }, seed);
};
const expand = (page) => page.addStyleTag({ content: '#root > div{height:auto!important} main{overflow:visible!important} main main{overflow:visible!important}' });
const shot = async (page, name) => {
  if (!SHOTS) return;
  await expand(page);
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${SHOTS}/adv-07-${name}.png`, fullPage: true });
};
const noOverflow = async (page) => {
  const o = await page.evaluate(() => ({ dw: document.documentElement.scrollWidth, vw: window.innerWidth, m: [...document.querySelectorAll('main')].map(m => m.scrollWidth - m.clientWidth) }));
  assert.ok(o.dw <= o.vw + 1 && o.m.every(d => d <= 1), `overflow orizzontale ${JSON.stringify(o)}`);
};
const mainText = (page) => page.locator('main').first().innerText();
const kpi = (page, key) => page.locator(`[data-testid="adv-kpi"][data-key="${key}"] [data-testid="adv-kpi-value"]`).innerText();
// Attende che un indicatore cambi valore dopo un nuovo filtro (i dati si ricaricano).
const kpiChange = async (page, key, old) => {
  await page.waitForFunction(([k, o]) => { const el = document.querySelector(`[data-testid="adv-kpi"][data-key="${k}"] [data-testid="adv-kpi-value"]`); return el && el.textContent !== o; }, [key, old], { timeout: 10000 });
  return kpi(page, key);
};
const settle = (page) => page.waitForFunction(() => !document.querySelector('main [role="status"][aria-live="polite"]'), null, { timeout: 10000 });
const download = async (page, click) => {
  const [dl] = await Promise.all([page.waitForEvent('download'), click()]);
  const stream = await dl.createReadStream();
  const chunks = [];
  for await (const c of stream) chunks.push(c);
  return { name: dl.suggestedFilename(), text: Buffer.concat(chunks).toString('utf8') };
};

// ─── ADV-07A · Dashboard noleggiatore ──────────────────────────────────

async function hostSuite(device) {
  const mobile = device === 'mobile';
  const { ctx, page } = await open(device, 'host@moviq.test');
  await resetHost(page, 'demo');

  await check(`${device} · panoramica con indicatori, suggerimenti e CTA sempre visibile`, async () => {
    await go(page, '/noleggia/adv');
    await page.getByTestId('adv-overview').waitFor();
    assert.equal(await page.locator('[data-testid="adv-overview"] [data-testid="adv-kpi"]').count(), 4);
    assert.ok(await page.getByText('Dati simulati').first().isVisible());
    const cta = page.getByTestId('adv-create');
    assert.ok(await cta.isVisible());
    if (mobile) assert.equal(await cta.evaluate(el => getComputedStyle(el.parentElement).position), 'fixed');
    await page.getByTestId('adv-suggestions').waitFor();
    const kinds = await page.locator('[data-testid="adv-suggestions"] [data-kind]').evaluateAll(els => els.map(e => e.dataset.kind));
    assert.ok(kinds.includes('ending') && kinds.includes('cover'), kinds.join(','));
    assert.ok(await page.locator('[data-group="active"]').isVisible(), 'elenco ADV-04 ancora presente');
    await noOverflow(page);
    await shot(page, `panoramica-${mobile ? 'mobile' : 'desktop'}`);
  });

  await check(`${device} · statistiche: 11 indicatori, grafici e tabelle`, async () => {
    await go(page, '/noleggia/adv/statistiche');
    await page.getByTestId('adv-kpis').waitFor();
    assert.equal(await page.locator('[data-testid="adv-kpis"] [data-testid="adv-kpi"]').count(), 11);
    for (const id of ['adv-main-chart', 'adv-chart-funnel', 'adv-chart-device', 'adv-chart-places', 'adv-chart-weekday', 'adv-chart-hours', 'adv-perf', 'adv-vehicles']) {
      await page.getByTestId(id).first().waitFor();
    }
    const text = await mainText(page);
    assert.doesNotMatch(text, /prenotazioni ricevute|clienti acquisiti/i);
    assert.doesNotMatch(text, HOST_FORBIDDEN_TEXT);
    await noOverflow(page);
    await shot(page, `statistiche-${mobile ? 'mobile' : 'desktop'}`);
  });

  await check(`${device} · filtri temporali e confronto con il periodo precedente`, async () => {
    await go(page, '/noleggia/adv/statistiche');
    await page.getByTestId('adv-kpis').waitFor();
    const impr30 = await kpi(page, 'impressions');
    await page.getByRole('combobox', { name: 'Periodo' }).selectOption('last7');
    await page.waitForURL(/periodo=last7/);
    assert.notEqual(await kpiChange(page, 'impressions', impr30), impr30);
    assert.match(await page.getByTestId('adv-period-label').innerText(), /confronto con/);
    await page.getByRole('combobox', { name: 'Periodo' }).selectOption('custom');
    await page.getByLabel('Dal giorno', { exact: true }).fill('2026-12-30');
    await page.getByLabel('Al giorno', { exact: true }).fill('2026-12-20');
    await page.getByText('La data di inizio deve precedere quella di fine.').waitFor();
    for (const p of ['today', 'yesterday', 'last15', 'thisMonth', 'prevMonth', 'last90']) {
      await page.getByRole('combobox', { name: 'Periodo' }).selectOption(p);
      await page.getByTestId('adv-period-label').waitFor();
    }
    await page.getByRole('combobox', { name: 'Periodo' }).selectOption('today');
    await page.getByTestId('adv-kpis').waitFor();
    // Oggi la campagna in pausa e quelle terminate non contano: il confronto resta coerente o "—".
    const delta = await page.locator('[data-testid="adv-kpi"][data-key="cpaCents"] [data-testid="adv-kpi-delta"]').innerText();
    assert.match(delta, /—|%/);
    await page.getByRole('combobox', { name: 'Periodo' }).selectOption('last30');
  });

  await check(`${device} · filtri per campagna, veicolo, formato, località e stato`, async () => {
    await go(page, '/noleggia/adv/statistiche?periodo=last90');
    await page.getByTestId('adv-kpis').waitFor();
    if (mobile) await page.getByText('Filtri', { exact: true }).click();
    const all = await kpi(page, 'impressions');
    await page.getByRole('combobox', { name: 'Veicolo' }).selectOption({ label: 'Volkswagen Polo' });
    await page.waitForURL(/auto=polo/);
    await kpiChange(page, 'impressions', all);
    await settle(page);
    assert.equal(await page.locator('[data-testid="adv-vehicles"] li').count(), 1, 'classifica ristretta alla Polo');
    await page.getByRole('button', { name: 'Azzera filtri' }).click();
    await page.getByRole('combobox', { name: 'Formato' }).selectOption('brand');
    await page.waitForURL(/formato=brand/);
    await settle(page);
    await page.getByTestId('adv-vehicles-section').waitFor();
    await page.waitForFunction(() => document.querySelectorAll('[data-testid="adv-vehicles"] li').length === 0, null, { timeout: 10000 });
    await page.getByRole('combobox', { name: 'Formato' }).selectOption('');
    await page.getByRole('combobox', { name: 'Località' }).selectOption({ label: 'Monza (MB)' });
    await page.getByRole('combobox', { name: 'Stato' }).selectOption('ended');
    await page.waitForURL(/stato=ended/);
    await page.waitForFunction(() => document.querySelector('[data-testid="adv-perf-count"]')?.textContent === '1 risultato', null, { timeout: 10000 });
    await page.getByRole('combobox', { name: 'Campagna' }).selectOption({ label: 'C3 · Milano Centrale' });
    await page.waitForURL(/campagna=cmp-10/);
    await page.getByText('Nessuna campagna corrisponde ai filtri.').waitFor();
    await page.getByRole('button', { name: 'Azzera filtri' }).click();
    await page.waitForURL(u => !/campagna=|zona=|stato=/.test(u.search));
  });

  if (!mobile) {
    await check('desktop · grafico: scelta delle metriche e tooltip', async () => {
      await go(page, '/noleggia/adv/statistiche?periodo=last30');
      const chart = page.getByTestId('adv-main-chart');
      await chart.waitFor();
      assert.equal(await chart.locator('[data-metric]').count(), 3);
      await chart.locator('[data-metric-toggle="spendCents"]').click();
      assert.equal(await chart.locator('[data-metric]').count(), 4);
      for (const k of ['impressions', 'clicks', 'contacts']) await chart.locator(`[data-metric-toggle="${k}"]`).click();
      assert.equal(await chart.locator('[data-metric]').count(), 1, 'resta almeno una metrica');
      assert.equal(await chart.locator('[data-metric-toggle="spendCents"]').getAttribute('aria-pressed'), 'true');
      await page.waitForTimeout(200);
      await chart.locator('svg').first().scrollIntoViewIfNeeded();
      const box = await chart.locator('svg').first().boundingBox();
      await page.mouse.move(box.x + box.width * 0.5, box.y + box.height / 2);
      await page.mouse.move(box.x + box.width * 0.9, box.y + box.height / 2, { steps: 4 });
      await chart.getByRole('status').waitFor();
      assert.match(await chart.getByRole('status').innerText(), /Investimento giornaliero: \d/);
    });

    await check('desktop · tabella campagne: ordinamento, ricerca, pagine, CSV', async () => {
      await go(page, '/noleggia/adv/statistiche?periodo=last90');
      const table = page.getByTestId('adv-perf');
      await table.waitFor();
      const clicksHeader = table.locator('th', { hasText: 'Clic' }).first();
      await clicksHeader.getByRole('button').click();
      assert.equal(await clicksHeader.getAttribute('aria-sort'), 'descending');
      const first = Number((await table.locator('tbody tr').first().locator('td').nth(7).innerText()).replace(/\D/g, ''));
      const second = Number((await table.locator('tbody tr').nth(1).locator('td').nth(7).innerText()).replace(/\D/g, ''));
      assert.ok(first >= second);
      await clicksHeader.getByRole('button').click();
      assert.equal(await clicksHeader.getAttribute('aria-sort'), 'ascending');
      assert.match(await table.getByText(/Pagina 1 di \d/).innerText(), /Pagina 1 di 2/);
      await table.getByRole('button', { name: 'Pagina successiva' }).click();
      await table.getByText('Pagina 2 di 2').waitFor();
      await table.getByRole('searchbox').fill('flotta');
      assert.match(await page.getByTestId('adv-perf-count').innerText(), /^[23] risultati$/);
      const csv = await download(page, () => table.getByRole('button', { name: 'Esporta CSV' }).click());
      assert.match(csv.name, /^moviq-rendimento-campagne-\d{4}-\d{2}-\d{2}\.csv$/);
      assert.ok(csv.text.startsWith('\uFEFFCampagna;Formato;Stato;Periodo;Budget acquistato;Valore erogato;Impression;Clic;CTR;Azioni di contatto;Costo per contatto'));
      assert.doesNotMatch(csv.text, /google|margin|bps|quota/i);
      await table.getByRole('searchbox').fill('Milano Centrale');
      const link = table.getByRole('link', { name: /Statistiche di C3 · Milano Centrale/ });
      await link.click();
      await page.waitForURL(/campagna\/cmp-10\/statistiche/);
    });
  }

  await check(`${device} · classifica veicoli e "Sponsorizza di nuovo"`, async () => {
    await go(page, '/noleggia/adv/statistiche?periodo=last90');
    const list = page.getByTestId('adv-vehicles');
    await list.waitFor();
    const ids = await list.locator('li').evaluateAll(els => els.map(e => e.dataset.car));
    assert.deepEqual([...ids].sort(), ['c3', 'polo'], 'solo le auto del titolare');
    const clicks = await list.locator('li').evaluateAll(els => els.map(e => Number([...e.querySelectorAll('span')].find(s => s.textContent === 'Clic')?.nextElementSibling?.textContent.replace(/\D/g, ''))));
    assert.ok(clicks[0] >= clicks[1], `ordinati per clic ${clicks}`);
    await list.locator('li[data-car="polo"]').getByRole('button', { name: 'Sponsorizza di nuovo' }).click();
    await page.getByText('Passaggio 1 di 5').waitFor();
    assert.equal(await page.locator('[data-format="vehicle"]').getAttribute('aria-checked'), 'true');
    await page.getByRole('button', { name: 'Continua' }).click();
    await page.getByText('Passaggio 2 di 5').waitFor();
    assert.ok(await page.getByRole('radio', { name: /Polo/ }).isChecked(), 'Polo già scelta');
    // Nessuna auto di altri: ?auto= con id estraneo non preseleziona nulla.
    await go(page, '/noleggia/adv/nuova?auto=clio');
    await page.getByText('Passaggio 1 di 5').waitFor();
    assert.equal(await page.locator('[data-format="vehicle"]').getAttribute('aria-checked'), 'false');
  });

  await check(`${device} · dettaglio statistiche campagna, storico, report e pausa`, async () => {
    await resetHost(page, 'demo');
    await go(page, '/noleggia/adv/campagna/cmp-1/statistiche');
    await page.getByTestId('adv-campaign-facts').waitFor();
    const facts = await page.getByTestId('adv-campaign-facts').innerText();
    for (const t of [/GIORNI TRASCORSI\s*6 di 15/i, /GIORNI RESIDUI\s*10/i, /BUDGET TOTALE\s*75\s€/i, /BUDGET GIORNALIERO\s*5\s€/i, /Sesto San Giovanni \(MI\) · 10 km/]) assert.match(facts, t);
    const hist = await page.getByTestId('adv-history').innerText();
    assert.match(hist, /Bozza[\s\S]*In revisione[\s\S]*Approvata[\s\S]*Programmata[\s\S]*Attiva/);
    assert.doesNotMatch(hist, /admin@|operatore/i);
    await page.getByTestId('adv-preview').waitFor();
    if (!mobile) {
      const csv = await download(page, () => page.getByTestId('adv-report-download').click());
      assert.match(csv.name, /^moviq-report-citroen-c3-sesto-/);
      assert.match(csv.text, /\r\nTotale;\d+;/);
    }
    await noOverflow(page);
    await shot(page, `campagna-statistiche-${mobile ? 'mobile' : 'desktop'}`);
    await page.getByRole('button', { name: 'Metti in pausa' }).click();
    await page.getByRole('button', { name: 'Riprendi' }).waitFor();
    assert.match(await page.getByTestId('adv-campaign-facts').innerText(), /In pausa/);
    await page.getByRole('button', { name: 'Riprendi' }).click();
    await page.getByRole('button', { name: 'Metti in pausa' }).waitFor();
    await go(page, '/noleggia/adv/campagna/cmp-2/statistiche');
    await page.getByText('Ancora nessuna statistica').waitFor();
    assert.ok(await page.getByTestId('adv-report-download').isDisabled());
    await go(page, '/noleggia/adv/campagna/non-esiste/statistiche');
    await page.getByText('Campagna non trovata').first().waitFor();
  });

  await check(`${device} · pagamenti: storico, riferimento, nessun documento fiscale inventato`, async () => {
    await go(page, '/noleggia/adv/pagamenti');
    await page.getByTestId('adv-payments').waitFor();
    const text = await mainText(page);
    assert.match(text, /SIM-CMP-1/);
    assert.match(text, /non ancora disponibile/i);
    assert.doesNotMatch(text, /fattura n\.|FT-\d|\.pdf/i);
    assert.match(await page.getByTestId('adv-payments-summary').innerText(), /totale pagato/i);
    if (!mobile) {
      const csv = await download(page, () => page.getByRole('button', { name: 'Esporta CSV' }).click());
      assert.ok(csv.text.startsWith('\uFEFFData pagamento;Campagna;Importo;Stato;Riferimento;Documento fiscale;Rimborsi'));
    }
    await noOverflow(page);
    await shot(page, `pagamenti-${mobile ? 'mobile' : 'desktop'}`);
  });

  await check(`${device} · nessun dato riservato nelle risposte per il noleggiatore`, async () => {
    const dump = await page.evaluate(async () => {
      const a = window.__advMock.analytics;
      const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome' }).format(new Date());
      const r = await a.hostReport('autoluca', { from: '2026-01-01', to: today, previousFrom: '2025-01-01', previousTo: '2025-12-31', filters: {} });
      const c = await a.campaignReport('autoluca', 'cmp-1');
      const h = await a.campaignHistory('autoluca', 'cmp-6');
      const p = await a.payments('autoluca');
      let other = 'ok';
      try { await a.campaignReport('carhub', 'cmp-1'); other = 'visibile'; } catch (e) { other = e.code; }
      return { json: JSON.stringify([r, c, h, p]), other };
    });
    assert.doesNotMatch(dump.json, HOST_FORBIDDEN_KEYS);
    assert.equal(dump.other, 'NOT_FOUND', 'le campagne di un altro noleggiatore non sono visibili');
    for (const path of ['/noleggia/adv', '/noleggia/adv/statistiche', '/noleggia/adv/pagamenti']) {
      await go(page, path);
      await page.waitForTimeout(300);
      assert.doesNotMatch(await mainText(page), HOST_FORBIDDEN_TEXT, path);
    }
  });

  await check(`${device} · errore di rete con "Riprova"`, async () => {
    await go(page, '/noleggia/adv/statistiche');
    await page.getByTestId('adv-kpis').waitFor();
    await page.evaluate(() => window.__advMock.sim.failNext('hostReport'));
    await page.getByRole('combobox', { name: 'Periodo' }).selectOption('last15');
    await page.getByText('Non è stato possibile caricare i dati.').waitFor();
    await page.evaluate(() => window.__advMock.sim.restoreNetwork());
    await page.getByRole('button', { name: 'Riprova' }).click();
    await page.getByTestId('adv-kpis').waitFor();
  });

  await check(`${device} · stati vuoti`, async () => {
    await resetHost(page, 'empty');
    await go(page, '/noleggia/adv');
    await page.getByTestId('adv-empty').waitFor();
    await go(page, '/noleggia/adv/statistiche');
    await page.getByTestId('adv-stats-empty').waitFor();
    await go(page, '/noleggia/adv/pagamenti');
    await page.getByText('Nessun pagamento', { exact: true }).waitFor();
    await noOverflow(page);
    if (!mobile) await shot(page, 'statistiche-vuote-desktop');
    await resetHost(page, 'demo');
  });

  await ctx.close();
}

if (!ONLY || ONLY === 'host') {
  await hostSuite('desktop');
  await hostSuite('mobile');
}

// La parte amministrativa (ADV-07B/C/D) è in admin.e2e.mjs, importata qui.
if (!ONLY || ONLY === 'admin') {
  const { adminSuite } = await import('./admin.e2e.mjs').catch((e) => { if (e.code === 'ERR_MODULE_NOT_FOUND') return { adminSuite: null }; throw e; });
  if (adminSuite) await adminSuite({ open, go, check, shot, noOverflow, mainText, download, assert, HOST_FORBIDDEN_KEYS });
}

await browser.close();

await check('nessuna scrittura sul database locale', async () => assert.equal(fingerprint(), before));
await check('nessuna richiesta esterna', async () => assert.deepEqual([...new Set(external)], []));
await check('nessun errore in console', async () => assert.equal(consoleErrors.length, 0, consoleErrors.slice(0, 5).join(' | ')));

for (const r of results) console.log(r[0] === 'ok' ? '✓' : '✗', r[1], r[2] ? `— ${r[2]}` : '');
const failed = results.filter(r => r[0] !== 'ok').length;
console.log(`\n${results.length - failed}/${results.length} verifiche superate`);
process.exit(failed ? 1 : 0);

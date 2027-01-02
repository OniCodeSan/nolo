// Prova end-to-end dell'anteprima ADV-04. Con l'anteprima accesa
// (node src/features/advertising/preview/serve.mjs, porta 5178):
//   node src/features/advertising/tests/preview.e2e.mjs [--shots docs/adv/screenshots]
// Solo Supabase locale moviq-dev. Accesso del noleggiatore demo con un token
// monouso generato dalla chiave locale (nessuna password). Le campagne sono
// simulate nel browser; ogni richiesta non locale viene bloccata.

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { service } from '../../../../local/client.mjs';

const BASE = 'http://127.0.0.1:5178';
const shotsArg = process.argv.indexOf('--shots');
const SHOTS = shotsArg > 0 ? process.argv[shotsArg + 1] : null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

const sql = (q) => execFileSync('docker', ['exec', 'supabase_db_moviq-dev', 'psql', '-U', 'postgres', '-d', 'postgres', '-At', '-c', q], { encoding: 'utf8' }).trim();
const fingerprint = () => ['hosts', 'cars', 'adv.campaigns', 'adv.campaign_cars', 'adv.orders', 'adv.host_storefronts']
  .map(t => sql(`select coalesce(md5(string_agg(x::text, '|' order by x::text)), '-') from ${t} x`)).join(',');

const results = [];
const external = [];
const consoleErrors = [];
const check = async (name, fn) => {
  try { await fn(); results.push(['ok', name]); } catch (err) { results.push(['FAIL', name, err.message.split('\n').slice(0, 3).join(' ')]); }
};

const FORBIDDEN_TEXT = /\b(bps|quota google|quote google|margine|margini|ripartizione|rotazione|percentuale|google_cents|internal_cents)\b/i;
const FORBIDDEN_KEYS = /"(google|bps|internal|policy\w*|margin\w*|share|split|allocation\w*|ledger|otherHosts|weight)"\s*:/i;

const before = fingerprint();
const browser = await chromium.launch();

async function open(device) {
  const mobile = device === 'mobile';
  const ctx = await browser.newContext({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 960 },
    isMobile: mobile, hasTouch: mobile, deviceScaleFactor: 1, locale: 'it-IT', timezoneId: 'Europe/Rome',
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
  const { data, error } = await service.auth.admin.generateLink({ type: 'magiclink', email: 'host@moviq.test' });
  if (error) throw error;
  await page.goto(`${BASE}/accesso-test?token_hash=${data.properties.hashed_token}&next=/`, { waitUntil: 'networkidle' });
  return { ctx, page };
}

const reset = (page, seed) => page.evaluate((s) => window.__advMock.sim.reset(s), seed);
const go = async (page, path) => { await page.goto(BASE + path, { waitUntil: 'networkidle' }); };
const stepIs = (page, n) => page.getByText(`Passaggio ${n} di 5`).waitFor();
const cont = async (page, n) => { await page.getByRole('button', { name: 'Continua' }).click(); await stepIs(page, n); };
const expand = (page) => page.addStyleTag({ content: '#root > div{height:auto!important} main{overflow:visible!important}' });
const shot = async (page, name, full = false) => {
  if (!SHOTS) return;
  if (full) { await expand(page); await page.waitForTimeout(200); }
  await page.screenshot({ path: `${SHOTS}/adv-04-${name}.png`, fullPage: full });
};
const noOverflow = async (page) => {
  const o = await page.evaluate(() => { const m = document.querySelector('main'); return { sw: m.scrollWidth, cw: m.clientWidth, dw: document.documentElement.scrollWidth, vw: window.innerWidth }; });
  assert.ok(o.sw <= o.cw + 1 && o.dw <= o.vw + 1, `overflow orizzontale ${JSON.stringify(o)}`);
};
const mainText = (page) => page.locator('main').innerText();
const recapTotal = (page) => page.getByTestId('adv-recap-total').innerText().then(t => t.replace(/\s/g, ' '));
const pickPlace = async (page, q, name) => {
  await page.getByRole('combobox', { name: 'Cerca un comune' }).fill(q);
  await page.getByRole('option', { name: new RegExp(`^${name}`) }).first().click();
  await page.getByTestId('adv-area').waitFor();
};
const pngBuffer = async (page) => Buffer.from(await page.evaluate(async () => {
  const c = document.createElement('canvas'); c.width = 1500; c.height = 1000;
  const g = c.getContext('2d'); g.fillStyle = '#1F8F5F'; g.fillRect(0, 0, 1500, 1000); g.fillStyle = '#F5C518'; g.fillRect(200, 200, 700, 500);
  return c.toDataURL('image/png').split(',')[1];
}), 'base64');

// ─── Desktop ─────────────────────────────────────────────────────────────
{
  const { ctx, page } = await open('desktop');

  await check('desktop · stato vuoto con vantaggi e invito', async () => {
    await reset(page, 'empty');
    await go(page, '/noleggia/adv');
    await page.getByTestId('adv-empty').waitFor();
    assert.ok(await page.getByRole('button', { name: 'Crea la prima sponsorizzazione' }).isVisible());
    assert.ok(await page.getByText('Nessun costo per contatto').isVisible());
    await noOverflow(page);
    await shot(page, 'vuoto-desktop');
  });

  await check('desktop · validazione del primo passaggio e anteprima vuota', async () => {
    await page.getByRole('button', { name: 'Crea la prima sponsorizzazione' }).click();
    await stepIs(page, 1);
    assert.equal(await page.getByRole('radio').count(), 4, 'quattro formati');
    await page.getByRole('button', { name: 'Continua' }).click();
    await page.getByText('Scegli cosa vuoi promuovere.').waitFor();
    assert.ok(await page.getByText('Scegli cosa promuovere per vedere l’anteprima.').isVisible());
    assert.ok(await page.getByRole('button', { name: 'Indietro' }).isDisabled());
  });

  let vehicleId;
  await check('desktop · singola auto: creazione completa, solo auto proprie, 5 € × 15 giorni = 75 €', async () => {
    await page.locator('[data-format="vehicle"]').click();
    await shot(page, 'passo1-desktop');
    await cont(page, 2);
    const cars = await page.getByRole('radiogroup', { name: 'Auto da promuovere' }).getByRole('radio').allInnerTexts();
    assert.equal(cars.length, 2, 'solo le 2 auto pubblicate di AutoLuca');
    assert.ok(cars.some(t => t.includes('Citroën C3')) && cars.some(t => t.includes('Volkswagen Polo')));
    assert.ok(!cars.some(t => /Tesla|Clio|Mini|Audi|Fiat|Peugeot/.test(t)), 'nessuna auto di altri noleggiatori');
    await page.getByRole('button', { name: 'Continua' }).click();
    await page.getByText('Scegli l’auto da promuovere.').waitFor();
    await page.getByRole('radio', { name: /Citroën C3/ }).click();
    const preview = page.getByTestId('adv-preview');
    await preview.getByText('Sponsorizzato').waitFor();
    assert.ok(await preview.getByText('Citroën C3 · 2021').isVisible());
    assert.ok(await preview.getByText('28€').isVisible(), 'prezzo attuale');
    await shot(page, 'passo2-desktop');
    await cont(page, 3);
    vehicleId = new URL(page.url()).pathname.split('/')[4];
    assert.match(vehicleId, /^cmp-\d+$/, 'bozza salvata al primo passaggio');
    await page.getByRole('button', { name: 'Continua' }).click();
    await page.getByText('Scegli il comune dove vuoi apparire.').waitFor();
    await page.getByRole('button', { name: /Usa la sede: Sesto S\.G\., MI/ }).click();
    await page.getByTestId('adv-area').getByText('Sesto San Giovanni (MI)').waitFor();
    await pickPlace(page, 'Napo', 'Napoli');
    await page.getByRole('radio', { name: '30 km' }).click();
    await page.getByText('Napoli (NA), Campania · 30 km').waitFor();
    await page.getByTestId('adv-area').getByText(/Comprende anche:.*Pozzuoli/).waitFor();
    assert.ok(await page.getByText(/ovunque viva/).isVisible(), 'targeting sulla località cercata');
    await shot(page, 'passo3-desktop');
    await cont(page, 4);
    await page.getByRole('radio', { name: /^5\s€$/ }).click();
    await page.getByRole('radio', { name: '15 giorni' }).click();
    const total = (await page.getByTestId('adv-total').innerText()).replace(/\s/g, ' ');
    assert.ok(total.includes('5 € al giorno × 15 giorni') && total.includes('Totale 75 €'), total);
    assert.ok(total.includes('intero periodo'));
    assert.ok(await page.getByText('Nessun costo aggiuntivo per clic, telefonate o messaggi WhatsApp.').isVisible());
    assert.ok(await page.getByText('La tua sponsorizzazione contribuisce anche alle campagne Google Ads di MoviQ nella zona selezionata.').isVisible());
    const text = await mainText(page);
    assert.equal((text.match(/Google/g) || []).length, 1, 'una sola menzione discreta di Google');
    assert.ok(!FORBIDDEN_TEXT.test(text) && !/\d+\s?%/.test(text), 'nessuna quota o percentuale');
    await shot(page, 'passo4-desktop');
    await cont(page, 5);
    assert.equal(await page.getByLabel('Nome della campagna').inputValue(), 'Citroën C3 · Napoli (NA)');
    assert.equal(await recapTotal(page), '75 €');
    const recap = await page.getByTestId('adv-recap').innerText();
    for (const s of ['Una singola auto', 'Citroën C3', 'Pagina dell’auto', 'Napoli (NA), Campania · raggio 30 km', '15 giorni', 'primo giorno disponibile']) assert.ok(recap.includes(s), s);
    assert.ok(await page.getByText('Il pagamento arriva dopo l’approvazione').isVisible());
    await shot(page, 'passo5-desktop');
    await page.getByRole('button', { name: 'Invia per approvazione' }).click();
    await page.waitForURL(`**/noleggia/adv/campagna/${vehicleId}`);
    await page.getByText('In revisione', { exact: true }).first().waitFor();
  });

  await check('desktop · anteprima desktop e smartphone senza eventi pubblicitari', async () => {
    const preview = page.getByTestId('adv-preview');
    assert.equal(await preview.getAttribute('data-device'), 'desktop');
    await page.getByRole('button', { name: 'Smartphone' }).click();
    assert.equal(await preview.getAttribute('data-device'), 'mobile');
    assert.equal(await preview.locator('a').count(), 0, 'anteprima senza link attivi');
    const calls = await page.evaluate(() => window.__advMock.api.calls);
    assert.ok(calls.every(c => /^(getConfig|listMyCampaigns|getCampaign|saveDraft|submitForReview|changeStatus|duplicate|deleteDraft|uploadCreative)$/.test(c)), calls.join(','));
    assert.ok(!calls.some(c => /track|serve|event|impression|click/i.test(c)));
  });

  await check('desktop · moderazione: approvata in attesa di pagamento, poi pagata e programmata', async () => {
    await page.evaluate((id) => window.__advMock.sim.transition(id, 'approve'), vehicleId);
    await page.reload({ waitUntil: 'networkidle' });
    const pay = page.getByTestId('adv-payment');
    await pay.waitFor();
    assert.ok((await pay.innerText()).replace(/\s/g, ' ').includes('pagamento di 75 €'));
    assert.ok(await pay.getByRole('button', { name: /Paga 75/ }).isDisabled(), 'nessun pagamento reale');
    assert.equal(await page.getByRole('button', { name: 'Modifica bozza' }).count(), 0, 'nessuna modifica economica dopo l’invio');
    await shot(page, 'dettaglio-approvata-desktop');
    await page.evaluate((id) => window.__advMock.sim.transition(id, 'pay'), vehicleId);
    await page.reload({ waitUntil: 'networkidle' });
    await page.getByText('Pagata e programmata').waitFor();
    await page.getByTestId('adv-stats').waitFor();
  });

  await check('desktop · più auto: selezione multipla, contatore, riordino e carosello', async () => {
    await go(page, '/noleggia/adv/nuova');
    await page.locator('[data-format="fleet"]').click();
    await cont(page, 2);
    await page.getByRole('checkbox', { name: 'Citroën C3' }).check();
    await page.getByRole('button', { name: 'Continua' }).click();
    await page.getByText('Scegli almeno 2 auto.').waitFor();
    await page.getByRole('checkbox', { name: 'Volkswagen Polo' }).check();
    await page.getByText('2 di 2 auto selezionate').waitFor();
    const carousel = page.getByTestId('adv-carousel');
    assert.match(await carousel.locator('> *').first().innerText(), /Citroën C3/);
    await page.getByRole('button', { name: 'Sposta prima Volkswagen Polo' }).click();
    assert.match(await page.getByTestId('adv-fleet-order').locator('li').first().innerText(), /Volkswagen Polo/);
    assert.match(await carousel.locator('> *').first().innerText(), /Volkswagen Polo/, 'il carosello segue l’ordine');
    await shot(page, 'flotta-desktop');
    await cont(page, 3);
    await pickPlace(page, 'mila', 'Milano');
    await cont(page, 4);
    await page.getByRole('radio', { name: 'Personalizzato' }).click();
    await page.getByLabel('Budget giornaliero in euro').fill('2');
    await page.getByRole('button', { name: 'Continua' }).click();
    await page.getByText(/Il minimo è 3\s€ al giorno\./).waitFor();
    await page.getByLabel('Budget giornaliero in euro').fill('12,50');
    await page.getByRole('radio', { name: 'Personalizzata' }).click();
    await page.getByLabel('Durata in giorni').fill('3');
    await page.getByRole('button', { name: 'Continua' }).click();
    await page.getByText('La durata minima è 7 giorni.').waitFor();
    await page.getByLabel('Durata in giorni').fill('10');
    assert.ok((await page.getByTestId('adv-total').innerText()).replace(/\s/g, ' ').includes('Totale 125 €'), '12,50 € × 10 giorni');
    await cont(page, 5);
    assert.equal(await recapTotal(page), '125 €');
    assert.ok((await page.getByTestId('adv-recap').innerText()).includes('Volkswagen Polo, Citroën C3'));
    await page.getByRole('button', { name: 'Invia per approvazione' }).click();
    await page.waitForURL(/\/campagna\/cmp-\d+$/);
  });

  await check('desktop · autonoleggio: dati della vetrina, descrizione senza link, date scelte', async () => {
    await go(page, '/noleggia/adv/nuova');
    await page.locator('[data-format="brand"]').click();
    await cont(page, 2);
    assert.ok(await page.getByText('AutoLuca', { exact: true }).first().isVisible());
    assert.ok(await page.getByRole('link', { name: 'Vedi la vetrina pubblica' }).isVisible());
    assert.equal(await page.getByRole('link', { name: 'Vedi la vetrina pubblica' }).getAttribute('href'), '/autonoleggio/autoluca-sesto');
    await page.getByLabel(/Descrizione breve/).fill('Prenota su www.autoluca.it');
    await page.getByRole('button', { name: 'Continua' }).click();
    await page.getByText(/Niente link o indirizzi web/).waitFor();
    await page.getByLabel(/Descrizione breve/).fill('Consegna in stazione, nessuna cauzione sulle citycar.');
    await page.getByTestId('adv-preview').getByText('Consegna in stazione, nessuna cauzione sulle citycar.').waitFor();
    await cont(page, 3);
    await pickPlace(page, 'Sesto', 'Sesto San Giovanni');
    await cont(page, 4);
    await page.getByRole('radio', { name: 'Scegli le date' }).click();
    const today = await page.evaluate(() => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome' }).format(new Date()));
    await page.getByLabel('Data di inizio').fill(today);
    await page.getByRole('button', { name: 'Continua' }).click();
    await page.getByText(/La data più vicina è il/).waitFor();
    const d = new Date(`${today}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + 10);
    const start = d.toISOString().slice(0, 10);
    d.setUTCDate(d.getUTCDate() + 13);
    const end = d.toISOString().slice(0, 10);
    await page.getByLabel('Data di inizio').fill(start);
    await page.getByRole('radio', { name: /^3\s€$/ }).click();
    await page.getByLabel('Data di fine').fill(end);
    assert.ok((await page.getByTestId('adv-total').innerText()).replace(/\s/g, ' ').includes('3 € al giorno × 14 giorni'), 'fine − inizio + 1');
    await cont(page, 5);
    assert.equal(await recapTotal(page), '42 €');
    assert.ok((await page.getByTestId('adv-recap').innerText()).includes('14 giorni'));
    await page.getByRole('button', { name: 'Modifica periodo' }).click();
    await stepIs(page, 4);
    assert.equal(await page.getByLabel('Data di inizio').inputValue(), start, 'dati conservati tornando a un passaggio');
    await cont(page, 5);
    await page.getByRole('button', { name: 'Invia per approvazione' }).click();
    await page.waitForURL(/\/campagna\/cmp-\d+$/);
  });

  await check('desktop · promozione: grafica con ritaglio, titolo 60, descrizione 150, pulsante e destinazione interna', async () => {
    await go(page, '/noleggia/adv/nuova');
    await page.locator('[data-format="display"]').click();
    await cont(page, 2);
    await page.getByRole('button', { name: 'Continua' }).click();
    await page.getByText('Carica la grafica della promozione.').waitFor();
    await page.getByLabel('Grafica della promozione').setInputFiles({ name: 'promo.png', mimeType: 'image/png', buffer: await pngBuffer(page) });
    const dialog = page.getByRole('dialog', { name: 'Ritaglia la grafica' });
    await dialog.locator('img').waitFor();
    await dialog.getByRole('application').press('+');
    await dialog.getByRole('button', { name: 'Usa immagine' }).click();
    await page.getByAltText('Grafica attuale').waitFor();
    assert.ok((await page.getByTestId('adv-preview').locator('img').first().getAttribute('src')).startsWith('data:image/jpeg'));
    assert.equal(await page.locator('input[type="url"]').count(), 0, 'nessun campo indirizzo web');
    await page.getByLabel('Titolo').fill('x'.repeat(61));
    await page.getByRole('button', { name: 'Continua' }).click();
    await page.getByText('Massimo 60 caratteri.').waitFor();
    await page.getByLabel('Titolo').fill('Offerta su https://autoluca.example');
    await page.getByRole('button', { name: 'Continua' }).click();
    await page.getByText(/Niente link o indirizzi web/).first().waitFor();
    await page.getByLabel('Titolo').fill('Weekend in citycar a 25€ al giorno');
    await page.getByRole('textbox', { name: /^Descrizione \d/ }).fill('y'.repeat(151));
    await page.getByRole('button', { name: 'Continua' }).click();
    await page.getByText('Massimo 150 caratteri.').waitFor();
    await page.getByRole('textbox', { name: /^Descrizione \d/ }).fill('Dal venerdì al lunedì, chilometri illimitati.');
    for (const cta of ['Scopri di più', 'Vedi le auto', 'Scopri l’offerta', 'Visita l’autonoleggio', 'Verifica disponibilità']) {
      assert.equal(await page.getByRole('radio', { name: cta }).count(), 1, cta);
    }
    await page.getByRole('radio', { name: 'Vedi le auto' }).click();
    await page.getByRole('radio', { name: 'La pagina di un’auto' }).click();
    await page.getByLabel('Auto di destinazione').selectOption('polo');
    const preview = page.getByTestId('adv-preview');
    await preview.getByText('Weekend in citycar a 25€ al giorno').waitFor();
    assert.ok(await preview.getByText('Vedi le auto').isVisible());
    await shot(page, 'promozione-desktop');
    await page.getByRole('button', { name: 'Smartphone' }).click();
    assert.equal(await preview.getAttribute('data-device'), 'mobile');
    await shot(page, 'promozione-smartphone-desktop');
    await cont(page, 3);
    await pickPlace(page, 'Roma', 'Roma');
    await cont(page, 4);
    await cont(page, 5);
    assert.ok((await page.getByTestId('adv-recap').innerText()).includes('Pagina dell’auto · Volkswagen Polo'));
  });

  let draftId;
  await check('desktop · salvataggio e ripristino della bozza, avanti e indietro', async () => {
    await go(page, '/noleggia/adv/nuova');
    await page.locator('[data-format="vehicle"]').click();
    await cont(page, 2);
    await page.getByRole('radio', { name: /Volkswagen Polo/ }).click();
    await cont(page, 3);
    await page.getByRole('button', { name: 'Indietro' }).click();
    await stepIs(page, 2);
    assert.equal(await page.getByRole('radio', { name: /Volkswagen Polo/ }).getAttribute('aria-checked'), 'true');
    await page.getByRole('button', { name: 'Indietro' }).click();
    await stepIs(page, 1);
    assert.equal(await page.locator('[data-format="vehicle"]').getAttribute('aria-checked'), 'true');
    await cont(page, 2);
    await cont(page, 3);
    draftId = new URL(page.url()).pathname.split('/')[4];
    await page.reload({ waitUntil: 'networkidle' });
    await stepIs(page, 3);
    await go(page, '/noleggia/adv');
    const card = page.getByTestId('adv-campaign').filter({ has: page.locator(`a[href="/noleggia/adv/campagna/${draftId}"]`) });
    assert.equal(await card.getAttribute('data-status'), 'draft');
    await card.getByRole('button', { name: 'Modifica bozza' }).click();
    await stepIs(page, 3);
    await page.getByRole('button', { name: 'Indietro' }).click();
    assert.equal(await page.getByRole('radio', { name: /Volkswagen Polo/ }).getAttribute('aria-checked'), 'true', 'scelta ripristinata');
    await page.getByRole('radio', { name: /Citroën C3/ }).click();
    await page.getByRole('button', { name: 'Salva bozza' }).click();
    await page.getByText('Bozza salvata', { exact: true }).first().waitFor();
    const saved = await page.evaluate((id) => window.__advMock.api.getCampaign('autoluca', id), draftId);
    assert.deepEqual(saved.carIds, ['c3']);
  });

  await check('desktop · gestione errori: caricamento e salvataggio', async () => {
    await page.evaluate(() => window.__advMock.sim.failNext('listMyCampaigns'));
    await go(page, '/noleggia/adv');
    await page.getByText('Non è stato possibile caricare i dati.').waitFor();
    await page.evaluate(() => window.__advMock.sim.restoreNetwork());
    await page.getByRole('button', { name: 'Riprova' }).click();
    await page.getByTestId('adv-summary').waitFor();
    await go(page, `/noleggia/adv/campagna/${draftId}/modifica?passo=2`);
    await stepIs(page, 2);
    await page.getByRole('radio', { name: /Volkswagen Polo/ }).click();
    await page.evaluate(() => window.__advMock.sim.failNext('saveDraft'));
    await page.getByRole('button', { name: 'Continua' }).click();
    await page.getByText('Connessione non riuscita. Riprova.').first().waitFor();
    await stepIs(page, 2);
    await page.evaluate(() => window.__advMock.sim.restoreNetwork());
    await cont(page, 3);
    await go(page, '/noleggia/adv/campagna/non-esiste');
    await page.getByText('Campagna non trovata').first().waitFor();
  });

  await check('desktop · il backend rifiuta auto altrui, URL esterni e modifiche dopo l’invio', async () => {
    const r = await page.evaluate(async ({ vehicleId }) => {
      const api = window.__advMock.api;
      const draft = { name: 'x', format: 'vehicle', carIds: ['m3'], creative: { title: '', description: '', cta: null, imageUrl: null, destination: { type: 'vehicle', carId: 'm3' } }, area: null, schedule: { startMode: 'asap', startDate: null, days: 7 }, dailyCents: 300 };
      const code = async (fn) => { try { await fn(); return 'ok'; } catch (e) { return e.code; } };
      return {
        otherCar: await code(() => api.saveDraft('autoluca', { draft })),
        urlDest: await code(() => api.saveDraft('autoluca', { draft: { ...draft, format: 'display', carIds: [], creative: { ...draft.creative, destination: { type: 'url', carId: null } } } })),
        hrefKey: await code(() => api.saveDraft('autoluca', { draft: { ...draft, format: 'display', carIds: [], creative: { ...draft.creative, destination: { type: 'store', carId: null }, href: 'https://example.com' } } })),
        linkText: await code(() => api.saveDraft('autoluca', { draft: { ...draft, format: 'display', carIds: [], creative: { ...draft.creative, title: 'www.example.com', destination: { type: 'store', carId: null } } } })),
        otherHost: await code(() => api.getCampaign('greencar', vehicleId)),
        afterSubmit: await code(async () => { const c = await api.getCampaign('autoluca', vehicleId); return api.saveDraft('autoluca', { id: c.id, expectedRevision: c.revision, draft: { ...draft, carIds: ['c3'], creative: { ...draft.creative, destination: { type: 'vehicle', carId: 'c3' } }, dailyCents: 100 } }); }),
      };
    }, { vehicleId });
    console.log('backend', JSON.stringify(r));
    assert.deepEqual(r, { otherCar: 'INVALID_CAR', urlDest: 'INVALID_DESTINATION', hrefKey: 'INVALID_DESTINATION', linkText: 'INVALID_INPUT', otherHost: 'NOT_FOUND', afterSubmit: 'NOT_EDITABLE' });
  });

  await check('desktop · elenco: stati, riepilogo, pausa, ripresa, duplica, elimina, nessun dato riservato', async () => {
    await reset(page, 'demo');
    await go(page, '/noleggia/adv');
    await page.getByTestId('adv-summary').waitFor();
    const groups = await page.locator('section[data-group]').evaluateAll(els => els.map(e => e.dataset.group));
    assert.deepEqual(groups, ['approved', 'active', 'scheduled', 'review', 'paused', 'ended', 'draft']);
    const summary = (await page.getByTestId('adv-summary').innerText()).replace(/\s/g, ' ');
    assert.ok(summary.includes('270 €') && summary.includes('150 €') && summary.includes('3250') && summary.includes('2,4%'), summary);
    for (const label of ['Bozza', 'In revisione', 'Approvata, in attesa di pagamento', 'Programmata', 'Attiva', 'In pausa', 'Sospesa', 'Terminata']) {
      assert.ok(await page.getByText(label, { exact: true }).first().isVisible(), label);
    }
    assert.ok(await page.getByText(/Da correggere: Il testo contiene un numero di telefono/).isVisible(), 'motivo del rifiuto');
    const text = await mainText(page);
    assert.ok(!FORBIDDEN_TEXT.test(text), 'nessun termine economico interno');
    assert.ok(!/rinnov/i.test(text), 'nessun rinnovo automatico');
    const list = await page.evaluate(() => window.__advMock.api.listMyCampaigns('autoluca'));
    assert.ok(!FORBIDDEN_KEYS.test(JSON.stringify(list)), 'risposte senza dati economici interni');
    await noOverflow(page);
    await shot(page, 'elenco-desktop', true);
    await go(page, '/noleggia/adv');
    const active = page.locator('[data-testid="adv-campaign"][data-status="active"]');
    await active.getByRole('button', { name: 'Metti in pausa' }).click();
    await page.getByText('Campagna in pausa').first().waitFor();
    const paused = page.getByTestId('adv-campaign').filter({ hasText: 'Citroën C3 · Sesto' });
    assert.equal(await paused.getAttribute('data-status'), 'paused');
    await paused.getByRole('button', { name: 'Riprendi' }).click();
    await page.getByText('Campagna ripresa').first().waitFor();
    assert.equal(await page.getByTestId('adv-campaign').filter({ hasText: 'Citroën C3 · Sesto' }).getAttribute('data-status'), 'active');
    const draft = page.getByTestId('adv-campaign').filter({ hasText: 'Bozza C3' });
    await draft.getByRole('button', { name: 'Elimina bozza' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Elimina' }).click();
    await page.getByText('Bozza eliminata').first().waitFor();
    assert.equal(await page.getByTestId('adv-campaign').filter({ hasText: 'Bozza C3' }).count(), 0);
    await page.locator('[data-testid="adv-campaign"][data-status="ended"]').getByRole('button', { name: 'Crea una nuova da questa' }).click();
    await page.waitForURL(/\/campagna\/cmp-\d+\/modifica/);
    await page.getByRole('heading', { name: 'Modifica bozza' }).waitFor();
    await stepIs(page, 5);
    assert.equal(await page.getByLabel('Nome della campagna').inputValue(), 'Flotta · ottobre (copia)');
    assert.ok((await page.getByTestId('adv-recap').innerText()).includes('primo giorno disponibile'), 'date da rifare');
  });

  await check('desktop · bozza rifiutata: motivo e ritorno in bozza', async () => {
    await go(page, '/noleggia/adv/campagna/cmp-8');
    await page.getByText('L’annuncio non è stato approvato').waitFor();
    await page.getByRole('link', { name: 'Correggi la bozza' }).click();
    await page.getByText(/Il testo contiene un numero di telefono/).waitFor();
    await go(page, '/noleggia/adv/campagna/cmp-6');
    await page.getByText('Sospesa da MoviQ').waitFor();
    await go(page, '/noleggia/adv/campagna/cmp-4/modifica');
    await page.getByText('Questa campagna non si può più modificare').waitFor();
  });

  await ctx.close();
}

// ─── Mobile ──────────────────────────────────────────────────────────────
{
  const { ctx, page } = await open('mobile');

  await check('mobile · stato vuoto', async () => {
    await reset(page, 'empty');
    await go(page, '/noleggia/adv');
    await page.getByTestId('adv-empty').waitFor();
    await noOverflow(page);
    await shot(page, 'vuoto-mobile', true);
  });

  await check('mobile · creazione con barra fissa e pulsante Anteprima', async () => {
    await page.getByRole('button', { name: 'Crea la prima sponsorizzazione' }).click();
    await stepIs(page, 1);
    assert.equal(await page.getByRole('complementary', { name: 'Anteprima dell’annuncio' }).count(), 0, 'niente colonna laterale su mobile');
    assert.ok(await page.getByRole('button', { name: 'Anteprima' }).isDisabled());
    await page.locator('[data-format="vehicle"]').click();
    await noOverflow(page);
    await shot(page, 'passo1-mobile');
    await cont(page, 2);
    await page.getByRole('radio', { name: /Citroën C3/ }).click();
    await page.getByRole('button', { name: 'Anteprima' }).click();
    const sheet = page.getByRole('dialog', { name: 'Anteprima dell’annuncio' });
    await sheet.getByText('Sponsorizzato').waitFor();
    assert.equal(await sheet.getByTestId('adv-preview').getAttribute('data-device'), 'mobile');
    await shot(page, 'anteprima-mobile');
    await sheet.getByRole('button', { name: 'Desktop' }).click();
    assert.equal(await sheet.getByTestId('adv-preview').getAttribute('data-device'), 'desktop');
    await sheet.getByRole('button', { name: 'Chiudi' }).click();
    await cont(page, 3);
    await pickPlace(page, 'Napo', 'Napoli');
    await noOverflow(page);
    await shot(page, 'passo3-mobile');
    await cont(page, 4);
    await page.getByRole('radio', { name: /^10\s€$/ }).click();
    await page.getByRole('radio', { name: '7 giorni' }).click();
    assert.ok((await page.getByTestId('adv-total').innerText()).replace(/\s/g, ' ').includes('Totale 70 €'));
    await noOverflow(page);
    await shot(page, 'passo4-mobile');
    await cont(page, 5);
    assert.equal(await recapTotal(page), '70 €');
    await shot(page, 'passo5-mobile');
    const bar = page.getByRole('button', { name: 'Invia per approvazione' });
    const box = await bar.boundingBox();
    assert.ok(box.y + box.height <= 844 && box.y > 700, 'azioni nella barra in basso');
    await bar.click();
    await page.waitForURL(/\/campagna\/cmp-\d+$/);
    await page.getByText('In revisione', { exact: true }).first().waitFor();
    await noOverflow(page);
  });

  await check('mobile · elenco con tutti gli stati', async () => {
    await reset(page, 'demo');
    await go(page, '/noleggia/adv');
    await page.getByTestId('adv-summary').waitFor();
    assert.ok(await page.getByRole('button', { name: 'Crea sponsorizzazione' }).isVisible());
    await noOverflow(page);
    await shot(page, 'elenco-mobile', true);
    await go(page, '/noleggia/adv/campagna/cmp-1');
    await page.getByTestId('adv-stats').waitFor();
    await noOverflow(page);
    await shot(page, 'dettaglio-mobile', true);
  });

  await ctx.close();
}

await browser.close();

await check('nessuna scrittura sul database locale', async () => assert.equal(fingerprint(), before));
await check('nessuna richiesta esterna', async () => assert.deepEqual([...new Set(external)], []));
await check('nessun errore in console', async () => assert.equal(consoleErrors.length, 0, consoleErrors.slice(0, 5).join(' | ')));

for (const r of results) console.log(r[0] === 'ok' ? '✓' : '✗', r[1], r[2] ? `— ${r[2]}` : '');
const failed = results.filter(r => r[0] !== 'ok').length;
console.log(`\n${results.length - failed}/${results.length} verifiche superate`);
process.exit(failed ? 1 : 0);

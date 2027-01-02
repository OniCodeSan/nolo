// Prova end-to-end della sezione "MoviQ Advertising" (ADV-07B/C/D).
// Si esegue da dashboard.e2e.mjs (che fornisce browser, accesso e controlli):
//   node src/features/advertising/tests/dashboard.e2e.mjs --only admin
// Accesso con admin@moviq.test (profiles.is_admin sul Supabase locale). Il
// ruolo pubblicitario (Super Admin / amministratore) è simulato dal mock.

// Chiavi economiche che l'amministratore normale non deve mai ricevere.
export const ADMIN_FORBIDDEN_KEYS = /"(google\w*|internal\w*|margin\w*|revenue\w*|bps|fees?\w*|refunds?\w*|ledger|balance\w*|contribution\w*|split\w*|policy\w*|cash\w*|invested\w*|avgInvestment\w*|economic)"\s*:/i;

const resetAdmin = (page, role = 'superadmin') => page.evaluate((r) => {
  localStorage.setItem('moviq.adv.preview.seed', 'demo');
  window.__advMock.sim.reset('demo');
  window.__advMock.sim.restoreNetwork();
  window.__advMock.admin.sim.reset();
  window.__advMock.admin.sim.setRole(r);
  for (const k of Object.keys(sessionStorage)) if (k.startsWith('moviq.adv.admin.')) sessionStorage.removeItem(k);
}, role);

const setRole = (page, role) => page.evaluate((r) => window.__advMock.admin.sim.setRole(r), role);
const dialog = (page) => page.getByTestId('adm-dialog');
const tileValue = (page, key) => page.locator(`[data-testid="adm-tile"][data-key="${key}"] [data-testid="adm-tile-value"]`).innerText();

export async function adminSuite(h) {
  for (const device of ['desktop', 'mobile']) await run(h, device);
}

async function run({ open, go, check, shot, noOverflow, mainText, download, assert }, device) {
  const mobile = device === 'mobile';
  const tag = mobile ? 'mobile' : 'desktop';
  const { ctx, page } = await open(device, 'admin@moviq.test');
  await resetAdmin(page);

  await check(`${device} · admin: panoramica Super Admin con economia, commerciale e traffico`, async () => {
    await go(page, '/admin/adv');
    await page.getByTestId('adm-economic').waitFor();
    assert.equal(await page.getByTestId('adm-shell').getAttribute('data-role'), 'superadmin');
    assert.equal(await page.locator('[data-testid="adm-economic"] [data-testid="adm-tile"]').count(), 11);
    for (const k of ['cashInCents', 'purchasedCents', 'deliveredCents', 'internalCents', 'googleReservedCents', 'googleCommittedCents', 'googleSpentCents', 'googleAvailableCents', 'refundsCents', 'contributionCents']) {
      assert.match(await tileValue(page, k), /€/, k);
    }
    assert.equal(await tileValue(page, 'feesCents'), '—', 'commissioni non disponibili: trattino, non un numero inventato');
    await page.getByTestId('adm-commercial').waitFor();
    await page.getByTestId('adm-traffic').waitFor();
    await page.getByTestId('adm-trend-chart').waitFor();
    assert.ok((await mainText(page)).includes('Dati simulati'));
    await noOverflow(page);
    await shot(page, `admin-panoramica-${tag}`);
  });

  await check(`${device} · admin: cambio periodo, filtro persistente`, async () => {
    const before = await page.getByTestId('adm-period-label').innerText();
    const clicks = await tileValue(page, 'clicks');
    await page.getByRole('combobox', { name: 'Periodo' }).selectOption('last7');
    await page.waitForFunction((o) => document.querySelector('[data-testid="adm-period-label"]')?.textContent !== o, before);
    await page.waitForFunction((o) => document.querySelector('[data-testid="adm-tile"][data-key="clicks"] [data-testid="adm-tile-value"]')?.textContent !== o, clicks);
    await go(page, '/admin/adv/campagne');
    await go(page, '/admin/adv');
    assert.equal(await page.getByRole('combobox', { name: 'Periodo' }).inputValue(), 'last7');
    await page.getByRole('combobox', { name: 'Periodo' }).selectOption('custom');
    await page.getByLabel('Dal giorno', { exact: true }).fill('2026-12-10');
    await page.getByLabel('Al giorno', { exact: true }).fill('2026-12-01');
    await page.getByText('La data di inizio deve precedere quella di fine.').first().waitFor();
    await page.getByRole('combobox', { name: 'Periodo' }).selectOption('last30');
  });

  if (!mobile) {
    await check('desktop · moderazione: anteprime desktop e mobile, controlli e motivazione obbligatoria', async () => {
      await go(page, '/admin/adv/moderazione');
      await page.getByTestId('adm-review').waitFor();
      assert.equal(await page.locator('[data-testid="adm-queue"] button').count(), 6);
      assert.equal(await page.locator('[data-testid="adm-previews"] [data-testid="adv-preview"]').count(), 2);
      await shot(page, 'admin-moderazione-desktop');
      await page.locator('[data-testid="adm-queue"] button', { hasText: 'Mergellina' }).click();
      await page.waitForFunction(() => document.querySelector('[data-testid="adm-review"]')?.dataset.id === 'cmp-mergellina-noleggi-6');
      assert.equal(await page.locator('[data-check="phone"]').getAttribute('data-ok'), 'false');
      await page.getByTestId('adm-action-reject').click();
      await dialog(page).waitFor();
      assert.match(await page.getByTestId('adm-dialog-operator').innerText(), /admin@moviq\.test/);
      await page.getByTestId('adm-dialog-confirm').click();
      assert.match(await page.getByTestId('adm-dialog-error').innerText(), /motivazione/);
      await page.getByTestId('adm-dialog-reason').selectOption('other');
      await page.getByTestId('adm-dialog-confirm').click();
      assert.match(await page.getByTestId('adm-dialog-error').innerText(), /Altro/);
      await page.getByTestId('adm-dialog-reason').selectOption('misleading');
      await page.getByTestId('adm-dialog-note').fill('Il numero di telefono va tolto dal titolo.');
      await page.getByTestId('adm-dialog-confirm').click();
      await dialog(page).waitFor({ state: 'detached' });
      await page.waitForFunction(() => document.querySelectorAll('[data-testid="adm-queue"] button').length === 5);
      const s = await page.evaluate(() => window.__advMock.admin.sim.state());
      const c = s.campaigns.find(x => x.id === 'cmp-mergellina-noleggi-6');
      assert.equal(c.status, 'draft');
      assert.equal(c.review.reason, 'Informazioni ingannevoli. Il numero di telefono va tolto dal titolo.');
      const a = s.audit.at(-1);
      assert.equal(a.action, 'campaign.reject'); assert.equal(a.operator.email, 'admin@moviq.test'); assert.equal(a.entity.id, c.id);
    });

    await check('desktop · moderazione: approvazione della campagna di AutoLuca visibile al noleggiatore, annullo senza effetti', async () => {
      await page.locator('[data-testid="adm-queue"] button', { hasText: 'AutoLuca' }).click();
      await page.waitForFunction(() => document.querySelector('[data-testid="adm-review"]')?.dataset.id === 'cmp-3');
      await page.keyboard.press('a');
      await dialog(page).waitFor();
      await page.getByRole('button', { name: 'Annulla' }).click();
      await dialog(page).waitFor({ state: 'detached' });
      assert.equal(await page.evaluate(() => window.__advMock.sim.list().find(c => c.id === 'cmp-3').status), 'review', 'annullare non cambia nulla');
      await page.getByTestId('adm-action-approve').click();
      await page.getByTestId('adm-dialog-confirm').click();
      await dialog(page).waitFor({ state: 'detached' });
      assert.equal(await page.evaluate(() => window.__advMock.sim.list().find(c => c.id === 'cmp-3').status), 'approved');
      await page.waitForFunction(() => document.querySelectorAll('[data-testid="adm-queue"] button').length === 4);
    });
  }

  await check(`${device} · campagne: filtri, ricerca, CSV`, async () => {
    await go(page, '/admin/adv/campagne');
    await page.getByTestId('adm-campaign-table').waitFor();
    const total = Number((await page.getByTestId('adm-campaign-table-count').innerText()).match(/\d+/)[0]);
    assert.ok(total > 50, String(total));
    await page.getByRole('combobox', { name: 'Stato' }).selectOption('suspended');
    await page.waitForFunction((t) => !document.querySelector('[data-testid="adm-campaign-table-count"]')?.textContent.startsWith(String(t)), total);
    const n = Number((await page.getByTestId('adm-campaign-table-count').innerText()).match(/\d+/)[0]);
    assert.ok(n >= 1 && n < total);
    if (!mobile) {
      const csv = await download(page, () => page.getByRole('button', { name: 'Esporta CSV' }).click());
      assert.match(csv.name, /^moviq-campagne-admin-\d{4}-\d{2}-\d{2}\.csv$/);
      const lines = csv.text.replace(/^\uFEFF/, '').trim().split('\r\n');
      assert.equal(lines.length, n + 1);
      assert.match(lines[0], /^Campagna;ID;Inserzionista;Formato;Località;Budget;Inizio;Fine;Stato;Pagamento;Visualizzazioni;Clic;CTR;Anomalie$/);
      assert.ok(lines.slice(1).every(l => l.includes(';Sospesa;')));
    }
    await page.getByRole('button', { name: 'Azzera filtri' }).click();
    await page.getByRole('searchbox').fill('cmp-sassi-rent-8');
    await page.getByText('1 risultato').waitFor();
    await noOverflow(page);
    await page.getByRole('searchbox').fill('');
    if (!mobile) await shot(page, 'admin-campagne-desktop');
  });

  await check(`${device} · campagna: sospensione con motivo e riattivazione, storico con operatore`, async () => {
    await go(page, '/admin/adv/campagne/cmp-1');
    await page.getByTestId('adm-campaign').waitFor();
    if (!mobile) await page.getByTestId('adm-campaign-economic').waitFor();
    await page.getByTestId('adm-action-suspend').click();
    await page.getByTestId('adm-dialog-reason').selectOption('suspicious_traffic');
    await page.getByTestId('adm-dialog-confirm').click();
    await dialog(page).waitFor({ state: 'detached' });
    await page.getByTestId('adm-action-reactivate').waitFor();
    assert.match(await page.getByTestId('adm-history').innerText(), /Sospesa[\s\S]*Traffico sospetto[\s\S]*admin@moviq\.test/);
    assert.equal(await page.evaluate(() => window.__advMock.sim.list().find(c => c.id === 'cmp-1').status), 'suspended');
    await page.getByTestId('adm-action-reactivate').click();
    await page.getByTestId('adm-dialog-reason').selectOption('resolved');
    await page.getByTestId('adm-dialog-confirm').click();
    await page.getByTestId('adm-action-suspend').waitFor();
    assert.equal(await page.evaluate(() => window.__advMock.sim.list().find(c => c.id === 'cmp-1').status), 'active');
    await noOverflow(page);
    await shot(page, `admin-campagna-${tag}`);
  });

  await check(`${device} · inserzionisti: segmenti e CSV con importi solo per il Super Admin`, async () => {
    await go(page, '/admin/adv/inserzionisti');
    await page.getByTestId('adm-advertiser-table').waitFor();
    await page.locator('[data-testid="adm-segments"] button', { hasText: 'Mai acquistato' }).click();
    const never = (await page.locator('[data-testid="adm-segments"] button', { hasText: 'Mai acquistato' }).innerText()).match(/\d+/)[0];
    await page.getByText(`${never} risultati`).waitFor();
    await page.locator('[data-testid="adm-segments"] button', { hasText: 'Tutti' }).click();
    if (!mobile) {
      const csv = await download(page, () => page.getByRole('button', { name: 'Esporta CSV' }).click());
      assert.match(csv.text.split('\r\n')[0], /Investito;Medio/);
    }
    await noOverflow(page);
    await shot(page, `admin-inserzionisti-${tag}`);
  });

  // ─── ADV-07C · Configurazione, simulatore, territori, Google Ads ──────

  await check(`${device} · configurazione: simulazione immediata, data nel passato rifiutata, nuova versione non retroattiva`, async () => {
    await go(page, '/admin/adv/configurazione');
    await page.getByTestId('adm-config-form').waitFor();
    const bpsBefore = await page.evaluate(() => window.__advMock.admin.sim.state().orderBps['cmp-1']);
    const google = page.locator('#cfg-googleBps');
    await google.fill('35');
    assert.match(await page.getByTestId('adm-config-complement').innerText(), /65,00%/);
    assert.match(await tileValue(page, 'exGoogle'), /52,50/); // 150 € × 35%
    const yesterday = await page.evaluate(() => { const d = new Date(Date.now() - 864e5); return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome' }).format(d); });
    await page.getByLabel('In vigore dal').fill(yesterday);
    await page.getByText('Non si può applicare una modifica al passato.').waitFor();
    assert.ok(await page.getByTestId('adm-config-save').isDisabled());
    const tomorrow = await page.evaluate(() => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome' }).format(new Date(Date.now() + 864e5)));
    await page.getByLabel('In vigore dal').fill(tomorrow);
    await page.getByTestId('adm-config-save').click();
    await dialog(page).waitFor();
    await page.getByTestId('adm-dialog-confirm').click();
    await page.getByTestId('adm-dialog-error').waitFor();
    await page.getByTestId('adm-dialog-note').fill('Prova di riduzione della quota Google');
    await page.getByTestId('adm-dialog-confirm').click();
    await dialog(page).waitFor({ state: 'detached' });
    await page.locator('[data-testid="adm-config-history-table"] tbody tr', { hasText: 'Programmata' }).waitFor();
    const st = await page.evaluate(() => window.__advMock.admin.sim.state());
    assert.equal(st.config.length, 2); assert.equal(st.config[1].values.googleBps, 3500); assert.equal(st.config[1].operator, 'admin@moviq.test');
    assert.equal(st.orderBps['cmp-1'], bpsBefore, 'le campagne già pagate mantengono la quota');
    assert.equal(st.audit.at(-1).action, 'config.save');
    await noOverflow(page);
    await shot(page, `admin-configurazione-${tag}`);
  });

  await check(`${device} · simulatore: esempio del brief e scenari separati dai parametri reali`, async () => {
    await go(page, '/admin/adv/configurazione?vista=simulatore');
    await page.getByTestId('adm-sim-results').waitFor();
    assert.equal(await tileValue(page, 'paying'), '100');
    assert.match(await tileValue(page, 'revenueMonthly'), /^15\.000\s€$/);
    assert.match(await tileValue(page, 'googleMonthly'), /^6000\s€$/);
    assert.match(await tileValue(page, 'internalMonthly'), /^9000\s€$/);
    await page.getByLabel('Percentuale paganti', { exact: true }).fill('30');
    assert.equal(await tileValue(page, 'paying'), '150');
    const versions = await page.evaluate(() => window.__advMock.admin.sim.state().config.length);
    await page.getByLabel('Nome dello scenario').fill(`Scenario ${device}`);
    await page.getByTestId('adm-scenario-save').click();
    await page.locator('[data-scenario]', { hasText: `Scenario ${device}` }).waitFor();
    assert.equal(await page.evaluate(() => window.__advMock.admin.sim.state().config.length), versions, 'uno scenario non crea versioni');
    await page.locator('[data-scenario]', { hasText: `Scenario ${device}` }).getByRole('button', { name: 'Elimina' }).click();
    await page.getByTestId('adm-dialog-confirm').click();
    await page.locator('[data-scenario]', { hasText: `Scenario ${device}` }).waitFor({ state: 'detached' });
    await noOverflow(page);
    await shot(page, `admin-simulatore-${tag}`);
  });

  await check(`${device} · territori: mappa, ereditarietà delle quote, filtri e modifica`, async () => {
    await go(page, '/admin/adv/territori');
    await page.getByTestId('adm-map').waitFor();
    assert.ok(await page.locator('[data-testid="adm-map"] [data-point]').count() > 20);
    await page.getByRole('button', { name: 'Apri Campania' }).click();
    await page.getByRole('button', { name: 'Apri Napoli' }).click();
    const rate = (k) => page.locator(`[data-territory="${k}"] [data-rate]`);
    assert.equal(await rate('municipality:it-napoli').getAttribute('data-rate'), '2000');
    assert.equal(await rate('municipality:it-napoli').getAttribute('data-custom'), 'true');
    assert.equal(await rate('municipality:it-pozzuoli').getAttribute('data-rate'), '3000');
    assert.match(await rate('municipality:it-pozzuoli').innerText(), /da Campania/);
    assert.equal(await rate('region:cam').getAttribute('data-custom'), 'true');
    if (!mobile) {
      await page.getByRole('button', { name: 'Modifica quota di Pozzuoli' }).click();
      await page.getByTestId('adm-rate-input').fill('25');
      await page.getByTestId('adm-dialog-note').fill('Prova quota dedicata a Pozzuoli');
      await page.getByTestId('adm-dialog-confirm').click();
      await dialog(page).waitFor({ state: 'detached' });
      await page.waitForFunction(() => document.querySelector('[data-territory="municipality:it-pozzuoli"] [data-rate]')?.dataset.rate === '2500');
      assert.equal(await rate('municipality:it-pozzuoli').getAttribute('data-custom'), 'true');
    }
    for (const [label, expect] of [['Molte auto, poco traffico', 'Orio al Serio'], ['Molto traffico, poche auto', 'Capri'], ['Senza copertura pubblicitaria', null]]) {
      await page.locator('[data-testid="adm-territory-filters"] button', { hasText: label }).click();
      await page.getByTestId('adm-territory-count').waitFor();
      const n = Number((await page.getByTestId('adm-territory-count').innerText()).match(/\d+/)[0]);
      assert.ok(n >= 1, label);
      if (expect) assert.ok(await page.locator('[data-testid="adm-territory-table"] tbody', { hasText: expect }).count(), `${label}: ${expect}`);
      await page.locator('[data-testid="adm-territory-filters"] button', { hasText: label }).click();
    }
    if (!mobile) {
      const csv = await download(page, () => page.getByRole('button', { name: 'Esporta CSV' }).first().click());
      assert.match(csv.text.split('\r\n')[0], /^\uFEFF?Territorio;Livello;Noleggiatori;/);
    }
    await noOverflow(page);
    await shot(page, `admin-territori-${tag}`);
  });

  await check(`${device} · Google Ads: simulato, stop globale con conferma digitata, stop di zona, tetti`, async () => {
    await go(page, '/admin/adv/google-ads');
    await page.getByTestId('adm-google-simulated').waitFor();
    if (!mobile) {
      await page.getByTestId('adm-global-stop-button').click();
      await dialog(page).waitFor();
      await page.getByTestId('adm-dialog-note').fill('Verifica anomalie di spesa');
      await page.getByTestId('adm-dialog-confirm').click();
      assert.match(await page.getByTestId('adm-dialog-error').innerText(), /STOP/);
      await page.getByTestId('adm-dialog-typed').fill('stop');
      await page.getByTestId('adm-dialog-confirm').click();
      await dialog(page).waitFor({ state: 'detached' });
      await page.getByRole('heading', { name: 'Stop globale attivo' }).waitFor();
      const statuses = await page.locator('[data-testid="adm-google-table"] tbody tr').allInnerTexts();
      assert.ok(statuses.every(t => t.includes('Stop globale')), 'tutte le campagne Google ferme');
      await page.getByTestId('adm-global-resume').click();
      await page.getByTestId('adm-dialog-note').fill('Verifica conclusa');
      await page.getByTestId('adm-dialog-confirm').click();
      await page.getByTestId('adm-global-stop-button').waitFor();
      await page.getByRole('button', { name: 'Ferma Catania (CT)' }).click();
      await page.getByTestId('adm-dialog-note').fill('Troppi clic sospetti in zona');
      await page.getByTestId('adm-dialog-confirm').click();
      await page.locator('[data-testid="adm-google-table"] tr[data-row="gad-catania"]', { hasText: 'Zona ferma' }).waitFor();
      await page.getByLabel('Tetto giornaliero').fill('5000');
      await page.getByText('Il tetto giornaliero non può superare quello mensile.').waitFor();
      await page.getByLabel('Tetto giornaliero').fill('250');
      await page.getByTestId('adm-google-save').click();
      await page.getByTestId('adm-dialog-note').fill('Più budget nel weekend');
      await page.getByTestId('adm-dialog-confirm').click();
      await dialog(page).waitFor({ state: 'detached' });
      const st = await page.evaluate(() => window.__advMock.admin.sim.state());
      assert.equal(st.google.controls.dailyCapCents, 25000);
      assert.deepEqual(st.google.controls.stoppedAreas, ['it-catania']);
      const actions = st.audit.slice(-4).map(a => a.action);
      assert.deepEqual(actions, ['google.global_stop', 'google.global_resume', 'google.controls', 'google.controls']);
      await page.getByTestId('adm-google-history').getByText('Più budget nel weekend').waitFor();
    }
    await noOverflow(page);
    await shot(page, `admin-google-ads-${tag}`);
  });

  // ─── ADV-07D · Contabilità, anomalie, registro ───────────────────────

  await check(`${device} · contabilità: saldi, incongruenze evidenziate, filtri persistenti, CSV`, async () => {
    await go(page, '/admin/adv/contabilita');
    await page.getByTestId('adm-balances').waitFor();
    assert.equal(await tileValue(page, 'fees'), '—', 'commissioni non inventate');
    const { summary, entries } = await page.evaluate(() => window.__advMock.admin.api.ledger());
    for (const k of ['difference', 'negative', 'unreconciled', 'duplicate', 'unused']) assert.ok(summary[k] > 0, `flag ${k} presente nei dati dimostrativi`);
    assert.match(await page.getByTestId('adm-recon').innerText(), /Importo duplicato: \d/);
    await page.locator('[data-testid="adm-recon-filters"] button', { hasText: 'Importo duplicato' }).click();
    await page.getByText(summary.duplicate === 1 ? '1 risultato' : `${summary.duplicate} risultati`).waitFor();
    const refs = new Set(entries.filter(e => e.flags.includes('duplicate')).map(e => e.ref));
    assert.equal(refs.size, 1, 'i duplicati condividono il riferimento');
    if (!mobile) {
      const csv = await download(page, () => page.getByRole('button', { name: 'Esporta CSV' }).click());
      const lines = csv.text.trim().split('\r\n');
      assert.match(lines[0], /Data;Movimento;ID;Inserzionista;Campagna;Territorio;Importo;Stato;Riferimento;Controlli;Nota/);
      assert.equal(lines.length, summary.duplicate + 1);
      assert.ok(lines.slice(1).every(l => l.includes('Importo duplicato')));
    }
    await go(page, '/admin/adv');
    await page.getByTestId('adm-economic').waitFor();
    await go(page, '/admin/adv/contabilita');
    assert.equal(await page.locator('[data-testid="adm-recon-filters"] button', { hasText: 'Importo duplicato' }).getAttribute('aria-pressed'), 'true', 'filtro persistente');
    await page.locator('[data-testid="adm-recon-filters"] button', { hasText: 'Importo duplicato' }).click();
    await page.getByLabel('Tipo', { exact: true }).selectOption('refund');
    const refunds = entries.filter(e => e.type === 'refund').length;
    await page.getByText(refunds === 1 ? '1 risultato' : `${refunds} risultati`).waitFor();
    await page.getByLabel('Tipo', { exact: true }).selectOption('');
    await noOverflow(page);
    await shot(page, `admin-contabilita-${tag}`);
  });

  await check(`${device} · anomalie: gravità, presa in carico, risoluzione con nota obbligatoria, riapertura`, async () => {
    await go(page, '/admin/adv/anomalie');
    await page.getByTestId('adm-anomaly-list').waitFor();
    await page.locator('[data-testid="adm-anomaly-levels"] button', { hasText: 'Critico' }).click();
    const levels = await page.locator('[data-testid="adm-anomaly-list"] li').evaluateAll(els => els.map(e => e.dataset.level));
    assert.ok(levels.length > 0 && levels.every(l => l === 'critical'), levels.join(','));
    await page.locator('[data-testid="adm-anomaly-levels"] button', { hasText: 'Critico' }).click();
    // Presa in carico
    await page.locator('li[data-anomaly="anm-2"]').getByTestId('adm-anomaly-take').click();
    assert.match(await page.getByTestId('adm-dialog-operator').innerText(), /admin@moviq\.test/);
    await page.getByTestId('adm-dialog-confirm').click();
    await page.locator('li[data-anomaly="anm-2"][data-status="in_progress"]').waitFor();
    assert.equal(await page.locator('li[data-anomaly="anm-2"]').getByTestId('adm-anomaly-take').count(), 0);
    // Risoluzione: nota obbligatoria
    await page.locator('li[data-anomaly="anm-4"]').getByTestId('adm-anomaly-resolve').click();
    await page.getByTestId('adm-dialog-confirm').click();
    assert.match(await page.getByTestId('adm-dialog-error').innerText(), /almeno 5 caratteri/);
    await page.getByTestId('adm-dialog-note').fill('Zona corretta, erogazione ripartita');
    await page.getByTestId('adm-dialog-confirm').click();
    await dialog(page).waitFor({ state: 'detached' });
    await page.locator('li[data-anomaly="anm-4"]').waitFor({ state: 'detached' });
    let st = await page.evaluate(() => window.__advMock.admin.sim.state());
    assert.equal(st.anomalies.find(a => a.id === 'anm-4').status, 'resolved');
    assert.deepEqual(st.audit.slice(-2).map(a => [a.action, a.operator.email]), [['anomaly.take', 'admin@moviq.test'], ['anomaly.resolve', 'admin@moviq.test']]);
    assert.equal(st.audit.at(-1).reason, 'Zona corretta, erogazione ripartita');
    // Dettaglio e riapertura
    await page.getByLabel('Stato', { exact: true }).selectOption('resolved');
    await page.getByRole('button', { name: 'Dettagli anomalia anm-4' }).click();
    const drawer = page.getByTestId('adm-anomaly-drawer');
    assert.match(await drawer.getByTestId('adm-anomaly-history').innerText(), /Risolta[\s\S]*admin@moviq\.test — Zona corretta/);
    await drawer.getByTestId('adm-drawer-reopen').click();
    await page.getByTestId('adm-dialog-confirm').click();
    await dialog(page).waitFor({ state: 'detached' });
    await drawer.getByTestId('adm-drawer-take').waitFor();
    await page.keyboard.press('Escape');
    st = await page.evaluate(() => window.__advMock.admin.sim.state());
    assert.equal(st.anomalies.find(a => a.id === 'anm-4').status, 'open');
    await page.getByLabel('Stato', { exact: true }).selectOption('active');
    await noOverflow(page);
    await shot(page, `admin-anomalie-${tag}`);
  });

  await check(`${device} · registro: azioni appena eseguite, filtri per esito e area, paginazione, CSV`, async () => {
    await go(page, '/admin/adv/registro');
    const table = page.getByTestId('adm-audit-table');
    await table.waitFor();
    await table.getByText('Zona corretta, erogazione ripartita').first().waitFor();
    assert.match(await table.innerText(), /Anomalia riaperta/);
    await page.getByRole('navigation', { name: 'Pagine' }).getByText(/Pagina 1 di [2-9]/).waitFor();
    await page.getByLabel('Esito', { exact: true }).selectOption('denied');
    if (mobile) {
      const text = await table.innerText();
      assert.match(text, /Negata/);
      assert.doesNotMatch(text, /Riuscita/);
    } else {
      const texts = await table.locator('tbody tr').allInnerTexts();
      assert.ok(texts.length > 0 && texts.every(t => t.includes('Negata')), texts.join(' | '));
    }
    await page.getByLabel('Esito', { exact: true }).selectOption('');
    await page.getByLabel('Area', { exact: true }).selectOption('anomaly');
    if (!mobile) {
      const csv = await download(page, () => page.getByRole('button', { name: 'Esporta CSV' }).click());
      const lines = csv.text.trim().split('\r\n');
      assert.match(lines[0], /Data e ora;Operatore;Azione;Codice azione;Oggetto;Riferimento oggetto;Prima;Dopo;Motivazione;Esito/);
      assert.ok(lines.length > 1 && lines.slice(1).every(l => /;anomaly\./.test(l)), 'solo voci delle anomalie');
    }
    await page.getByRole('button', { name: 'Azzera filtri' }).click();
    await noOverflow(page);
    await shot(page, `admin-registro-${tag}`);
  });

  await check(`${device} · errore di rete con "Riprova"`, async () => {
    await page.evaluate(() => window.__advMock.sim.failNext('dashboard'));
    await go(page, '/admin/adv');
    await page.getByText('Non è stato possibile caricare i dati.').waitFor();
    await page.evaluate(() => window.__advMock.sim.restoreNetwork());
    await page.getByRole('button', { name: 'Riprova' }).click();
    await page.getByTestId('adm-economic').waitFor();
  });

  await check(`${device} · amministratore normale: nessun dato economico, sezioni riservate, accesso negato registrato`, async () => {
    await setRole(page, 'admin');
    await go(page, '/admin/adv');
    await page.getByTestId('adm-economic-reserved').waitFor();
    assert.equal(await page.getByTestId('adm-shell').getAttribute('data-role'), 'admin');
    assert.equal(await page.getByTestId('adm-economic').count(), 0);
    assert.equal(await page.locator('[data-testid="adm-tile"][data-key="avgInvestmentCents"]').count(), 0);
    const nav = await page.locator('nav[aria-label="MoviQ Advertising"] a').evaluateAll(els => els.map(e => e.dataset.section));
    assert.deepEqual(nav, ['dashboard', 'moderation', 'campaigns', 'advertisers', 'anomalies']);
    for (const path of ['/admin/adv/contabilita', '/admin/adv/google-ads', '/admin/adv/configurazione', '/admin/adv/territori', '/admin/adv/registro']) {
      await go(page, path);
      await page.getByTestId('adm-reserved').waitFor();
    }
    const dump = await page.evaluate(async () => {
      const a = window.__advMock.admin.api;
      const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome' }).format(new Date());
      const out = [await a.dashboard({ from: '2026-01-01', to: today }), await a.campaigns(), await a.campaign('cmp-1'), await a.moderationQueue(), await a.advertisers(), await a.anomalies()];
      const denied = [];
      for (const m of ['ledger', 'googleAds', 'territories', 'config', 'scenarios', 'audit']) { try { await a[m](); denied.push(`${m}:visibile`); } catch (e) { denied.push(`${m}:${e.code}`); } }
      try { await a.saveConfig({ values: {}, effectiveAt: today, reason: 'prova', expectedVersion: 1 }); denied.push('saveConfig:ok'); } catch (e) { denied.push(`saveConfig:${e.code}`); }
      return { json: JSON.stringify(out), denied };
    });
    assert.doesNotMatch(dump.json, ADMIN_FORBIDDEN_KEYS);
    assert.ok(dump.denied.every(d => d.endsWith(':FORBIDDEN')), dump.denied.join(','));
    await go(page, '/admin/adv/anomalie');
    await page.getByTestId('adm-anomalies-reserved').waitFor();
    await page.getByLabel('Stato', { exact: true }).selectOption('');
    await page.getByTestId('adm-anomaly-list').waitFor();
    assert.doesNotMatch(await mainText(page).then(t => t.replace(/Gli errori di pagamento[^\n]*/, '')), /Errore di pagamento|sincronizzazione Google/);
    assert.equal(await page.locator('li[data-anomaly="anm-7"], li[data-anomaly="anm-8"]').count(), 0);
    await page.getByLabel('Stato', { exact: true }).selectOption('active');
    await go(page, '/admin/adv/inserzionisti');
    await page.getByTestId('adm-advertiser-table').waitFor();
    if (!mobile) {
      const csv = await download(page, () => page.getByRole('button', { name: 'Esporta CSV' }).click());
      assert.doesNotMatch(csv.text, /Investito|Medio/);
    }
    await go(page, '/admin/adv/campagne/cmp-1');
    await page.getByTestId('adm-campaign').waitFor();
    assert.equal(await page.getByTestId('adm-campaign-economic').count(), 0);
    assert.doesNotMatch(await mainText(page), /Quota Google|Quota interna|Accantonato/);
    await noOverflow(page);
    await shot(page, `admin-ruolo-amministratore-${tag}`);
    await setRole(page, 'superadmin');
    const denied = await page.evaluate(() => window.__advMock.admin.sim.state().audit.filter(a => a.action === 'access.denied' && a.operator.email === 'admin@moviq.test').length);
    assert.ok(denied >= 7, String(denied));
  });

  await ctx.close();
}

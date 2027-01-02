// Prova end-to-end dell'anteprima ADV-02. Con l'anteprima accesa
// (node src/features/storefront/preview/serve.mjs):
//   node src/features/storefront/tests/preview.e2e.mjs [--shots docs/adv/screenshots]
// Usa solo Supabase locale moviq-dev. Il login del noleggiatore demo usa un
// token monouso generato con la chiave locale: nessuna password letta.
// Nessuna richiesta esterna: tutto ciò che non è 127.0.0.1 viene bloccato.

import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright'
import { service } from '../../../../local/client.mjs'

const BASE = 'http://127.0.0.1:5176'
const shotsArg = process.argv.indexOf('--shots')
const SHOTS = shotsArg > 0 ? process.argv[shotsArg + 1] : null
if (SHOTS) mkdirSync(SHOTS, { recursive: true })

const sql = (q) => execFileSync('docker', ['exec', 'supabase_db_moviq-dev', 'psql', '-U', 'postgres', '-d', 'postgres', '-At', '-c', q], { encoding: 'utf8' }).trim()
const fingerprint = () => sql("select md5(string_agg(t::text, '|' order by t::text)) from (select * from hosts) t") + sql("select md5(string_agg(t::text, '|' order by t::text)) from (select * from cars) t")

// Valori riservati reali di AutoLuca nel database locale: non devono mai comparire.
const privateValues = sql(`select concat_ws(E'\\n', h.owner_user_id::text, u.email, h.bank_iban, h.bank_bic, h.bank_holder, h.moderation_notes,
  h.legal_name, h.fiscal_code, h.legal_address, h.id_document_number, h.id_document_path, h.insurance_policy_number, h.representative_name)
  from hosts h left join auth.users u on u.id = h.owner_user_id where h.id = 'autoluca'`).split('\n').filter(v => v && v.length > 3)
const privateCarValues = sql("select concat_ws(E'\\n', license_plate, internal_notes, moderation_notes) from cars where host_id = 'autoluca'").split('\n').filter(v => v && v.length > 3)
const PRIVATE_COLUMNS = ['bank_iban', 'bank_bic', 'bank_holder', 'owner_user_id', 'moderation_notes', 'legal_', 'fiscal_code', 'id_document', 'insurance_policy', 'kyc_', 'license_plate', 'internal_notes']

const results = []
const external = []
const consoleErrors = []
const check = async (name, fn) => {
  try { await fn(); results.push(['ok', name]) } catch (err) { results.push(['FAIL', name, err.message.split('\n')[0]]) }
}

const before = fingerprint()
const browser = await chromium.launch()

async function open(device) {
  const mobile = device === 'mobile'
  const ctx = await browser.newContext({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 960 },
    isMobile: mobile, hasTouch: mobile, deviceScaleFactor: 1, locale: 'it-IT', timezoneId: 'Europe/Rome',
  })
  await ctx.route('**/*', route => {
    const u = new URL(route.request().url())
    if (u.hostname === '127.0.0.1' || u.protocol === 'data:' || u.protocol === 'blob:') return route.continue()
    external.push(route.request().url().slice(0, 100))
    return route.abort()
  })
  const page = await ctx.newPage()
  page.on('console', m => { if (m.type() === 'error') consoleErrors.push(`${device}: ${m.text().slice(0, 160)} @ ${(m.location().url || '').slice(0, 60)}`) })
  page.on('pageerror', e => consoleErrors.push(`${device}: ${e.message}`))
  const bodies = []
  page.on('response', async r => {
    if (!r.url().startsWith('http://127.0.0.1:56321/rest/')) return
    bodies.push({ url: decodeURIComponent(r.url()), body: await r.text().catch(() => '') })
  })
  // Link esterni (wa.me, tel:) fermati nel browser: gli eventi React partono comunque.
  await page.addInitScript(() => {
    document.addEventListener('click', e => { const a = e.target.closest?.('a[href^="tel:"], a[href^="https://wa.me"], a[href^="https://www.google.com/maps"]'); if (a) e.preventDefault() }, true)
  })
  return { ctx, page, bodies }
}

const expand = (page) => page.addStyleTag({ content: '#root > div{height:auto!important} main{overflow:visible!important}' })
const shot = async (page, name, full = true) => {
  if (!SHOTS) return
  if (full) { await expand(page); await page.waitForTimeout(250) }
  await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: full })
}
const events = (page) => page.evaluate(() => window.__storefrontEvents.map(e => ({ kind: e.kind, carId: e.carId, source: e.source, campaignId: e.campaignId, deliveryId: e.deliveryId })))

// ─── Vetrina pubblica con flotta ─────────────────────────────────────────
for (const device of ['desktop', 'mobile']) {
  const { ctx, page, bodies } = await open(device)
  await page.goto(`${BASE}/autonoleggio/autoluca-sesto?cmp=demo-cmp-1&dlv=demo-dlv-1&utm_source=moviq&utm_medium=sponsored`, { waitUntil: 'networkidle' })
  await page.waitForSelector('h1')

  await check(`${device} · flotta: testata, contatti, in evidenza e griglia`, async () => {
    assert.equal(await page.locator('h1').count(), 1)
    assert.equal(await page.locator('h1').textContent(), 'AutoLuca')
    assert.ok(await page.getByText('Verificato').first().isVisible())
    assert.equal(await page.locator('[data-testid="sf-grid"] a[href^="/auto/"]').count(), 2)
    assert.ok(await page.getByRole('heading', { name: 'In evidenza' }).isVisible())
    assert.ok(await page.locator('a[href^="https://wa.me/393330000001"]').first().isVisible())
    assert.ok(await page.locator('a[href="tel:+390200000001"]').first().isVisible())
  })

  if (device === 'mobile') {
    await check('mobile · barra di contatto persistente', async () => {
      const bar = page.getByRole('region', { name: 'Contatta AutoLuca' })
      const vh = page.viewportSize().height
      const box0 = await bar.boundingBox()
      await page.locator('main').evaluate(m => m.scrollTo(0, m.scrollHeight / 2))
      await page.waitForTimeout(200)
      const box1 = await bar.boundingBox()
      assert.ok(Math.abs(box0.y + box0.height - vh) < 2 && Math.abs(box1.y + box1.height - vh) < 2, `barra a ${box0.y}/${box1.y}`)
      await page.locator('main').evaluate(m => m.scrollTo(0, 0))
    })
    await shot(page, 'adv-02-vetrina-mobile', false)
  }

  await check(`${device} · SEO: title, description, canonical, Open Graph, JSON-LD`, async () => {
    assert.equal(await page.title(), 'AutoLuca · Autonoleggio a Sesto San Giovanni · MoviQ')
    const desc = await page.getAttribute('meta[name="description"]', 'content')
    assert.ok(desc.length > 60 && desc.length <= 155, `description ${desc.length}`)
    assert.equal(await page.getAttribute('link[rel="canonical"]', 'href'), 'https://moviq.it/autonoleggio/autoluca-sesto')
    assert.equal(await page.getAttribute('meta[property="og:url"]', 'content'), 'https://moviq.it/autonoleggio/autoluca-sesto')
    assert.ok((await page.getAttribute('meta[name="robots"]', 'content')).startsWith('index'))
    const ld = JSON.parse(await page.evaluate(() => [...document.querySelectorAll('script[type="application/ld+json"]')].map(x => x.textContent).find(t => t.includes('AutoRental'))))
    const types = ld['@graph'].map(n => n['@type'])
    assert.deepEqual(types, ['AutoRental', 'BreadcrumbList'])
    const shop = ld['@graph'][0]
    assert.equal(shop.openingHoursSpecification.length, 11)
    assert.equal(shop.makesOffer.length, 2)
    assert.equal(shop.aggregateRating.reviewCount, 142)
  })

  await check(`${device} · nessun dato privato nella pagina e nelle risposte`, async () => {
    const html = await page.content()
    for (const v of [...privateValues, ...privateCarValues]) assert.ok(!html.includes(v), `nella pagina: ${v.slice(0, 12)}…`)
    for (const b of bodies) {
      for (const col of PRIVATE_COLUMNS) assert.ok(!b.url.includes(col) && !b.body.includes(`"${col}`), `colonna ${col} in ${b.url.slice(0, 80)}`)
      for (const v of [...privateValues, ...privateCarValues]) assert.ok(!b.body.includes(v), 'valore privato in una risposta')
    }
    assert.ok(bodies.length >= 2, 'nessuna lettura osservata')
    assert.ok(bodies.every(b => /\/rest\/v1\/(hosts_public|cars_public)\?/.test(b.url)), bodies.map(b => b.url.split('?')[0]).join(', '))
  })

  if (device === 'desktop') {
    await shot(page, 'adv-02-vetrina-desktop')
    await page.reload({ waitUntil: 'networkidle' })
    await page.waitForSelector('h1')
    await check('desktop · filtri e ordinamento', async () => {
      const grid = page.locator('[data-testid="sf-grid"] h3')
      assert.deepEqual(await grid.allTextContents(), ['Citroën C3 · 2021', 'Volkswagen Polo · 2022'])
      await page.getByLabel('Ordina').selectOption('price_desc')
      assert.deepEqual(await grid.allTextContents(), ['Volkswagen Polo · 2022', 'Citroën C3 · 2021'])
      await page.getByLabel('Prezzo max').selectOption('30')
      assert.deepEqual(await grid.allTextContents(), ['Citroën C3 · 2021'])
      assert.ok(await page.getByText('1 auto trovata').isVisible())
      await page.getByRole('button', { name: 'Togli i filtri' }).click()
      assert.equal(await grid.count(), 2)
    })
    await check('desktop · date del noleggio nella ricerca condivisa', async () => {
      const d = new Date(Date.now() + 7 * 864e5), r = new Date(Date.now() + 10 * 864e5)
      const iso = (x) => x.toISOString().slice(0, 10)
      await page.getByLabel('Ritiro').fill(iso(d))
      await page.getByLabel('Riconsegna').fill(iso(r))
      const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('moviq.search.v1')))
      assert.equal(stored.from.d, d.getDate())
      assert.equal(stored.to.d, r.getDate())
    })
    await check('desktop · eventi ADV: visita, WhatsApp, telefono, condivisione, clic veicolo', async () => {
      await page.locator('a[href^="https://wa.me"]').first().click()
      await page.locator('a[href^="tel:"]').first().click()
      await page.evaluate(() => { navigator.share = undefined; navigator.clipboard.writeText = () => Promise.resolve() })
      await page.getByRole('button', { name: 'Condividi' }).first().click()
      await page.locator('[data-testid="sf-grid"] a[href="/auto/polo"]').click()
      await page.waitForURL('**/auto/polo')
      await page.waitForSelector('text=Volkswagen', { timeout: 10000 })
      const ev = await events(page)
      assert.deepEqual(ev.map(e => e.kind), ['storefront_view', 'whatsapp_click', 'phone_click', 'share', 'vehicle_click'])
      assert.ok(ev.every(e => e.source === 'moviq_adv' && e.campaignId === 'demo-cmp-1' && e.deliveryId === 'demo-dlv-1'))
      assert.equal(ev.at(-1).carId, 'polo')
      await page.goBack({ waitUntil: 'networkidle' })
      await page.waitForSelector('h1')
      assert.equal((await events(page)).filter(e => e.kind === 'storefront_view').length, 2, 'una visita per caricamento')
      assert.ok((await events(page)).at(-1).source === 'moviq_adv', 'campagna conservata nella sessione')
    })
  }
  await ctx.close()
}

// ─── Senza veicoli, senza copertina, inesistente, redirect ───────────────
for (const device of ['desktop', 'mobile']) {
  const { ctx, page } = await open(device)
  await page.goto(`${BASE}/autonoleggio/napoli-rent`, { waitUntil: 'networkidle' })
  await page.waitForSelector('h1')
  await check(`${device} · noleggiatore senza veicoli`, async () => {
    assert.ok(await page.getByText('Flotta in arrivo').isVisible())
    assert.equal(await page.locator('a[href^="/auto/"]').count(), 0)
    assert.ok(await page.locator('a[href^="https://wa.me/393330000002"]').first().isVisible())
    assert.ok(await page.getByText('Ancora nessuna recensione su MoviQ.').isVisible())
    assert.equal(await page.getByText('Verificato').count(), 0, 'non verificato: niente badge')
  })
  await shot(page, `adv-02-senza-veicoli-${device}`)

  await page.goto(`${BASE}/autonoleggio/greencar`, { waitUntil: 'networkidle' })
  await page.waitForSelector('h1')
  await check(`${device} · noleggiatore senza copertina né personalizzazione`, async () => {
    assert.equal(await page.locator('header img[alt=""]').count(), 0, 'nessuna copertina di repertorio')
    assert.equal(await page.locator('h1').textContent(), 'GreenCar MI')
    assert.equal(await page.locator('[data-testid="sf-grid"] a').count(), 2)
    assert.ok(await page.getByText('Orari non indicati').isVisible())
  })
  await shot(page, `adv-02-senza-copertina-${device}`)

  if (device === 'desktop') {
    await check('desktop · vetrina inesistente in noindex', async () => {
      await page.goto(`${BASE}/autonoleggio/non-esiste`, { waitUntil: 'networkidle' })
      await page.getByText('Vetrina non trovata').first().waitFor()
      assert.ok((await page.getAttribute('meta[name="robots"]', 'content')).startsWith('noindex'))
    })
    await check('desktop · id del noleggiatore porta allo slug personalizzato', async () => {
      await page.goto(`${BASE}/autonoleggio/autoluca`, { waitUntil: 'networkidle' })
      await page.waitForURL('**/autonoleggio/autoluca-sesto')
      assert.equal(await page.getAttribute('link[rel="canonical"]', 'href'), 'https://moviq.it/autonoleggio/autoluca-sesto')
    })
  }
  await ctx.close()
}

// ─── Backoffice: La mia vetrina ──────────────────────────────────────────
async function hostLogin(page) {
  const { data, error } = await service.auth.admin.generateLink({ type: 'magiclink', email: 'host@moviq.test' })
  if (error) throw error
  await page.goto(`${BASE}/accesso-test?token_hash=${data.properties.hashed_token}`, { waitUntil: 'networkidle' })
  await page.waitForURL('**/noleggia/vetrina')
  await page.getByRole('heading', { name: 'La mia vetrina' }).waitFor()
}

const PNG_1800x900 = async (page) => page.evaluate(async () => {
  const c = document.createElement('canvas'); c.width = 1800; c.height = 900
  const g = c.getContext('2d'); g.fillStyle = '#1F8F5F'; g.fillRect(0, 0, 1800, 900); g.fillStyle = '#F5C518'; g.fillRect(600, 200, 600, 500)
  return c.toDataURL('image/png').split(',')[1]
})

for (const device of ['desktop', 'mobile']) {
  const { ctx, page } = await open(device)
  await hostLogin(page)

  if (device === 'desktop') {
    await check('desktop · editor: anteprima, bozza, pubblicazione e pagina pubblica', async () => {
      assert.ok(await page.getByText('Pubblicata', { exact: true }).isVisible())
      const preview = page.locator('[data-testid="sf-preview"]')
      await page.getByLabel('Frase di presentazione').fill('Consegna in stazione in 10 minuti.')
      assert.ok(await preview.getByText('Consegna in stazione in 10 minuti.').isVisible(), 'anteprima aggiornata')
      assert.ok(await page.getByText('Modifiche non salvate').isVisible())
      await page.getByRole('button', { name: 'Smartphone' }).click()
      assert.equal(await preview.getAttribute('data-device'), 'mobile')
      assert.ok(await preview.getByRole('region', { name: 'Contatta AutoLuca' }).isVisible(), 'barra contatti nell’anteprima mobile')
      await page.getByRole('button', { name: 'Desktop' }).click()

      // Copertina: carica → ritaglia → anteprima.
      const png = Buffer.from(await PNG_1800x900(page), 'base64')
      await page.getByLabel('Copertina', { exact: true }).setInputFiles({ name: 'copertina.png', mimeType: 'image/png', buffer: png })
      const dialog = page.getByRole('dialog', { name: 'Ritaglia la copertina' })
      await dialog.waitFor()
      await dialog.locator('img').waitFor()
      assert.equal(await dialog.getByRole('alert').count(), 0)
      await dialog.getByRole('application').press('ArrowLeft')
      await dialog.getByRole('application').press('+')
      await shot(page, 'adv-02-ritaglio-copertina', false)
      await dialog.getByRole('button', { name: 'Usa immagine' }).click()
      await dialog.waitFor({ state: 'detached' })
      const src = await preview.locator('header img[alt=""]').getAttribute('src')
      assert.ok(src.startsWith('data:image/jpeg'), 'copertina ritagliata in anteprima')

      // Indirizzo già usato da un altro noleggiatore.
      await page.getByRole('textbox', { name: /Indirizzo della vetrina/ }).fill('greencar')
      await page.getByText('Indirizzo già usato da un altro noleggiatore.').waitFor()
      await page.getByRole('textbox', { name: /Indirizzo della vetrina/ }).fill('autoluca-sesto')
      await page.getByText('libero').waitFor()

      // Nessun link attivo nell'anteprima.
      await preview.locator('a[href^="/auto/"]').first().click()
      assert.ok(page.url().endsWith('/noleggia/vetrina'))
      assert.equal((await events(page)).length, 0, 'l’anteprima non genera eventi')

      await page.evaluate(() => { window.scrollTo(0, 0); document.querySelectorAll('main, #root *').forEach(el => { if (el.scrollTop) el.scrollTop = 0 }) })
      await page.waitForTimeout(200)
      await shot(page, 'adv-02-editor-desktop', false)
      await page.getByRole('button', { name: 'Salva bozza' }).click()
      await page.getByText('Bozza salvata').waitFor()
      assert.ok(await page.getByText('Modifiche non pubblicate').isVisible())
      await page.getByRole('button', { name: 'Pubblica' }).click()
      await page.getByText('Vetrina pubblicata').waitFor()
      assert.ok(await page.getByText('Pubblicata', { exact: true }).isVisible())

      await page.goto(`${BASE}/autonoleggio/autoluca-sesto`, { waitUntil: 'networkidle' })
      await page.getByText('Consegna in stazione in 10 minuti.').waitFor()
      assert.ok((await page.locator('header img[alt=""]').getAttribute('src')).startsWith('data:image/jpeg'))
    })
    await check('desktop · editor: errori di validazione', async () => {
      await page.goto(`${BASE}/noleggia/vetrina`, { waitUntil: 'networkidle' })
      await page.getByRole('heading', { name: 'La mia vetrina' }).waitFor()
      await page.getByLabel('Telefono').fill('12')
      await page.getByRole('button', { name: 'Salva bozza' }).click()
      await page.getByText('Numero non valido. Esempio: +39 081 123 4567.').waitFor()
    })
  } else {
    await check('mobile · editor guidato con anteprima smartphone', async () => {
      assert.ok(await page.getByText(/di 6 completati/).isVisible())
      await shot(page, 'adv-02-editor-mobile', false)
      await page.getByRole('button', { name: 'Anteprima' }).click()
      await page.locator('[data-testid="sf-preview"][data-device="mobile"]').waitFor()
      await shot(page, 'adv-02-editor-mobile-anteprima', false)
    })
  }
  await ctx.close()
}

await browser.close()

await check('nessuna scrittura su hosts e cars', async () => assert.equal(fingerprint(), before))
await check('nessuna richiesta esterna', async () => assert.deepEqual([...new Set(external)], []))
await check('nessun errore in console', async () => assert.equal(consoleErrors.length, 0, consoleErrors.slice(0, 5).join(' | ')))

for (const r of results) console.log(r[0] === 'ok' ? '✓' : '✗', r[1], r[2] ? `— ${r[2]}` : '')
const failed = results.filter(r => r[0] !== 'ok').length
console.log(`\n${results.length - failed}/${results.length} verifiche superate`)
process.exit(failed ? 1 : 0)

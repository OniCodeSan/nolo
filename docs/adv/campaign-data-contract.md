# ADV-04 · Creazione campagne · Contratto dati e integrazione

Autore Claude, ramo `feat/adv-04-campagne`, base `feat/adv-integrazione` f3ce602. Questo documento è per Codex: integrazione di rotte e menu (ADV-03), API delle campagne, serving delle card (ADV-05). In questo ramo non sono stati toccati schema, rotte, menu, `supabase/`, `local/`, `scripts/` né configurazioni Docker o di produzione.

## 1. Cosa esiste

| Percorso | Ruolo |
|---|---|
| `src/features/advertising/services/campaignModel.js` | Logica pura: formati, stati, CTA, destinazioni, importi in centesimi, date Europe/Rome, validazione per passaggio, whitelist dei campi, azioni consentite, riepiloghi, composizione dell'annuncio pubblico (`buildAd`). Testata con `node --test`. |
| `src/features/advertising/services/campaignService.js` | Adapter. I componenti chiamano solo queste funzioni. Riceve l'implementazione del contratto (§3) con `configureAdvertising({ api, places })`. |
| `src/features/advertising/pages/AdvHome.jsx` | `/noleggia/adv`: elenco campagne per stato, riepilogo investimento e risultati, stato vuoto. |
| `src/features/advertising/pages/CampaignWizard.jsx` | `/noleggia/adv/nuova` e `/noleggia/adv/campagna/:id/modifica?passo=N`: 5 passaggi con anteprima. |
| `src/features/advertising/pages/CampaignDetail.jsx` | `/noleggia/adv/campagna/:id`: stato, motivazione del rifiuto, pagamento predisposto, risultati, riepilogo, anteprima. |
| `src/features/advertising/components/SponsoredCards.jsx` | `SponsoredVehicleCard`, `SponsoredFleetCard`, `SponsoredBrandCard`, `SponsoredDisplayCard`, `SponsoredAd` (§6). |
| `src/features/advertising/components/AdPreview.jsx` | Cornice "risultati di ricerca" per l'anteprima, desktop e smartphone. Card inerti. |
| `src/features/advertising/components/AreaMap.jsx` | Mappa Leaflet (dipendenza già presente), caricata in lazy. Tile opzionali (§7). |
| `src/features/advertising/i18n.js` | Namespace i18next `advertising` (etichette card e CTA). |
| `src/features/advertising/index.js` | Punto d'ingresso per l'integrazione. **Non** importa nulla da `preview/`. |
| `src/features/advertising/preview/` | Anteprima separata, porta 5178: mock API in localStorage, comuni di esempio, simulatore. Fuori dalla build di produzione (verificato: nessuna stringa dei mock nel bundle della feature). |
| `src/features/advertising/tests/` | `model.test.mjs` (unit) e `preview.e2e.mjs` (Playwright, desktop e mobile). |

Riutilizzati senza modifiche: `components/ui.jsx`, `components/icons.jsx`, `components/Toast.jsx`, `theme/tokens.js`, `routes/host/HostLayout.jsx` (via `useOutletContext()` → `{ host, isDesktop }`), servizi della vetrina ADV-02 (`getMyStorefront`, `buildStorefront`) per dati del brand.

**Unico file condiviso modificato:** `src/features/storefront/components/ImageCropper.jsx` accetta una prop facoltativa `preset` (formato di ritaglio esterno, usata per la grafica 1200×800 della promozione). Senza `preset` il comportamento è identico a prima.

## 2. Forma della campagna (JSON dell'API)

La UI passa tutto ciò che riceve da `normalizeCampaign`, una whitelist: qualsiasi altro campo (quote, margini, ripartizioni, pesi di rotazione, dati di altri inserzionisti) viene scartato prima del rendering. Il backend non deve comunque inviarli.

```jsonc
{
  "id": "uuid",
  "revision": 3,                       // concorrenza ottimistica
  "status": "draft",                   // draft|review|approved|scheduled|active|paused|suspended|ended
  "name": "Polo a Napoli – gennaio",   // max 80, niente link
  "format": "vehicle",                 // vehicle|fleet|brand|display
  "carIds": ["uuid"],                  // vehicle: 1 · fleet: 2..maxFleetCars, in ordine di visualizzazione · altri: []
  "creative": {
    "title": "",                       // solo display, max 60
    "description": "",                 // display e brand, max 150
    "cta": "see_offer",                // solo display: learn_more|see_cars|see_offer|visit_store|check_availability
    "imageUrl": "https://res.cloudinary.com/...", // solo display, 1200×800
    "destination": { "type": "store", "carId": null } // solo display: store|fleet|vehicle (+carId)
  },
  "area": {
    "placeId": "istat-063049",         // comune scelto
    "label": "Napoli (NA)",
    "level": "municipality",
    "province": "NA", "region": "Campania", "regionId": "cam",
    "center": [40.8518, 14.2681],
    "radiusKm": 20
  },
  "schedule": { "startMode": "asap", "startDate": null, "days": 15 }, // startMode asap|date; startDate YYYY-MM-DD (Europe/Rome)
  "dailyCents": 500,                   // EUR, interi
  "period": { "start": "2027-01-10", "endExclusive": "2027-01-25" }, // assegnato da MoviQ dopo il pagamento
  "review": { "reason": "…", "at": "ISO" },      // ultimo rifiuto, se la campagna è tornata in bozza
  "suspension": { "reason": "…", "at": "ISO" },  // se sospesa da MoviQ
  "payment": { "status": "none" },     // none|pending|paid|failed
  "stats": { "impressions": 0, "clicks": 0, "simulated": false },
  "createdAt": "ISO", "updatedAt": "ISO", "submittedAt": "ISO"
}
```

Il totale non viene letto dal backend: la UI lo calcola come `dailyCents × days` (interi, nessun arrotondamento). Il backend deve applicare la stessa formula.

### 2.1 Cosa manca in `supabase/adv/001_core.sql`

`adv.campaigns` ha già id, host_id, format, starts, days, daily_cents, revision, status e `adv.campaign_cars`. Mancano:

| Campo | Proposta | Note |
|---|---|---|
| name | text not null default '' | max 80, niente link. |
| creative | jsonb | title, description, cta, image_url, destination {type, car_id}. Validazione nel §4. |
| ordine auto | `campaign_cars.position int` | L'ordine della flotta è scelto dal titolare. |
| area | place_id, center (lat/lng), radius_km | Oggi c'è solo `area_id → adv.areas` (vuota in locale). Va deciso come mappare comune + raggio sulle aree di ADV-03: tabella `adv.places` (ISTAT) e area derivata, oppure area = comune + raggio. La UI ha bisogno solo dei campi del §2. |
| start_mode | 'asap' \| 'date' | Con `asap` `starts` resta null fino all'approvazione e al pagamento. |
| review_reason, reviewed_at | text, timestamptz | Motivo del rifiuto mostrato al titolare. |
| suspension_reason | text | Motivo della sospensione. |
| payment_status | derivato da `adv.orders` | La UI legge solo `none/pending/paid/failed`. |
| stats | derivato dai report | impressions e clicks di `hostReport`, mai dati di altri inserzionisti. |

## 3. Contratto dell'adapter

Da implementare (RPC Supabase o Edge Function) e passare a `configureAdvertising` in `src/main.jsx`. Tutte le funzioni ricevono `hostId` del titolare autenticato; il server deve comunque ricavarlo dalla sessione e ignorare quello del client. Gli errori vanno lanciati con `code` (§5).

```js
api = {
  getConfig() → {
    minDailyCents, maxDailyCents, minDays, maxDays, leadDays,
    dailyOptionsCents: [300, 500, 1000, 2000], durationOptions: [7, 15, 30],
    radiusOptionsKm: [5, 10, 20, 30, 50], defaultRadiusKm, maxRadiusKm,
    maxFleetCars, paymentsEnabled, mapTiles, // mapTiles: URL template, null = niente tile
  },
  listMyCampaigns(hostId) → Campaign[],
  getCampaign(hostId, id) → Campaign,                       // NOT_FOUND se non è del titolare
  saveDraft(hostId, { id, expectedRevision, requestId, draft }) → Campaign, // id null = crea
  submitForReview(hostId, id, expectedRevision) → Campaign, // draft → review
  changeStatus(hostId, id, expectedRevision, 'pause'|'resume') → Campaign,
  duplicate(hostId, id) → Campaign,                         // nuova bozza, date azzerate
  deleteDraft(hostId, id, expectedRevision) → void,
  uploadCreative(hostId, file) → { url },                   // jpeg/png/webp, max 2 MB, già ritagliata 1200×800
}
places = {
  regions() → [{ id, name }],
  provinces(regionId) → [{ id, name }],                     // id = sigla (MI, NA…)
  municipalities(provinceId) → Place[],
  search(text) → Place[],                                   // autocompletamento, max ~8
  nearby(center, radiusKm, limit) → Place[] (+ distanceKm), // elenco "Comprende anche"
  resolve(cityText) → Place | null,                         // "Usa la sede" a partire da hosts.city
}
Place = { id, name, level: 'municipality', province, provinceName, regionId, region, center: [lat, lng] }
```

`draft` contiene solo `name, format, carIds, creative, area, schedule, dailyCents` (`draftPayload`). Qualsiasi altra chiave → `INVALID_INPUT`. `requestId` è un UUID per rendere idempotente il salvataggio.

**Differenze rispetto alla tabella API di `docs/adv/README.md`.** La creatività è inline in `draft.creative` invece di un `creativeId` separato (l'upload restituisce solo l'URL). L'area è l'oggetto `area` (comune + raggio) invece di `areaId`. `quote` non è usato: il totale mostrato è `dailyCents × days`, e l'eventuale `sharedGoogle` della quote non deve mai arrivare alla UI del titolare. `changeStatus` dal titolare ammette solo pause/resume, senza `reason`.

I valori commerciali (minimi, opzioni, durata massima, anticipo) arrivano **solo** da `getConfig`: nel codice non ci sono valori fissi. Quelli dell'anteprima (`MOCK_CONFIG`) sono ipotetici.

## 4. Validazioni che il server deve ripetere

La UI valida per passaggio (`validateStep`), ma il server è l'autorità. Il mock dell'anteprima applica già queste regole e i test e2e le verificano con chiamate dirette.

- **Proprietà delle auto.** Ogni `carId` (anche `destination.carId`) deve essere un'auto **attiva e pubblicata del titolare autenticato**, altrimenti `INVALID_CAR`. Già coperto in parte dal trigger `check_car` di 001_core. Da ricontrollare anche all'invio e alla duplicazione: alla duplicazione le auto non più pubblicate vanno tolte.
- **Numero di auto.** vehicle = 1, fleet da 2 a `maxFleetCars`.
- **Destinazioni solo interne.** `destination.type` ∈ store | fleet | vehicle; nessun campo URL o `href` accettato (`INVALID_DESTINATION`). L'URL lo costruisce il frontend (`destinationPath`): `/autonoleggio/:slug`, `/autonoleggio/:slug#sf-fleet`, `/auto/:id`.
- **Niente link nei testi.** name, title, description: rifiutare URL, `www.`, domini, `wa.me`, email, `//` (`containsLink` nel modello) → `INVALID_INPUT`.
- **Lunghezze.** name 80, title 60, description 150.
- **Immagine.** Solo URL del nostro storage (Cloudinary), jpeg/png/webp.
- **Budget e date.** `dailyCents` intero tra min e max; `days` intero tra minDays e maxDays; con `startMode = 'date'`, `startDate ≥ oggi (Europe/Rome) + leadDays`.
- **Stato.** saveDraft, submitForReview e deleteDraft solo su `draft` (`NOT_EDITABLE`). pause solo da `active`; resume solo da `paused` e dentro il periodo. Dopo l'invio nessuna modifica economica: niente rinnovi automatici, estensioni, rimborsi o compensazioni in questo step.
- **Revisione.** `expectedRevision` diversa → `CONFLICT`.

## 5. Codici di errore

`UNAVAILABLE, INVALID_INPUT, INVALID_CAR, INVALID_DESTINATION, FORBIDDEN, NOT_FOUND, CONFLICT, NOT_EDITABLE, NETWORK, UNKNOWN`. L'adapter li traduce in messaggi italiani (`AdvError`). Codici sconosciuti → `UNKNOWN`. Una campagna di un altro titolare deve rispondere `NOT_FOUND`, non `FORBIDDEN`.

## 6. Annuncio pubblico e card (per ADV-05)

`buildAd(campaign, { brand, cars })` produce l'unico oggetto che le card ricevono:

```jsonc
{
  "format": "vehicle|fleet|brand|display",
  "label": "Sponsorizzato",
  "title": "", "description": "",
  "cta": { "id": "see_offer", "label": "Scopri l'offerta" },
  "imageUrl": null,
  "host": { "id", "name", "slug", "logoUrl", "coverUrl", "rating", "reviewsCount", "verified", "city" },
  "cars": [ /* righe di cars_public */ ],
  "href": "/auto/… | /autonoleggio/…"
}
```

`rating` è valorizzato solo con almeno una recensione. Il serving dovrebbe restituire questa stessa forma (o i dati per costruirla), senza budget, quote o informazioni sulla rotazione.

Props comuni delle card: `{ T, ad, layout: 'grid'|'list', interactive = true, onOpen }`. Le card **non** tracciano nulla: il click chiama `onOpen(ad)` e ADV-05 registra l'evento (impression/click) con il proprio `deliveryId`. `interactive={false}` rende la card inerte: l'anteprima del wizard la usa così e non genera eventi né navigazione.

## 7. Integrazione (file riservati a Codex)

**`src/App.jsx`**, dentro il blocco `/noleggia` di HostLayout (accanto a `vetrina`):

```jsx
import { AdvHome, CampaignWizard, CampaignDetail } from './features/advertising/index.js'

<Route path="adv" element={<AdvHome T={T} />} />
<Route path="adv/nuova" element={<CampaignWizard T={T} />} />
<Route path="adv/campagna/:id" element={<CampaignDetail T={T} />} />
<Route path="adv/campagna/:id/modifica" element={<CampaignWizard T={T} />} />
```

Le pagine hanno un fallback sul tema se `T` manca.

**`src/components/HostSidebar.jsx`**, dopo "La mia vetrina":

```js
{ id: 'adv', l: 'Pubblicità', to: '/noleggia/adv', i: 'bolt' },
```

**`src/main.jsx`** (o dove si configura la vetrina): `configureAdvertising({ api, places })` con l'implementazione reale. Senza `api` l'area mostra "La pubblicità non è ancora disponibile". Senza `places` il passaggio Zona non trova località ("Ricerca delle località non disponibile") e la campagna non si può completare: servono entrambi.

**Altro:**
- **Tile della mappa.** `getConfig().mapTiles`: `undefined` → OSM standard, `null` → mappa senza tile (come nell'anteprima, dove le richieste esterne sono bloccate). Valutare la policy OSM o un provider in produzione.
- **Ancora `#sf-fleet`.** La destinazione "Vedi le auto" porta a `/autonoleggio/:slug#sf-fleet`. Verificare che la vetrina scorra all'ancora al caricamento.
- **Traduzioni.** Il namespace `advertising` in `i18n.js` va spostato nei file `locales` quando la traduzione AI lo coprirà. Le pagine del backoffice sono oggi solo in italiano, come il resto dell'area noleggiatore.

**Da segnalare (non corretto, file riservato).** In `f3ce602` `App.jsx` monta `<StorefrontEditor />` e `<StorefrontPage />` **senza** la prop `T`. Entrambi i componenti usano `T.ink3` e simili senza fallback, quindi nell'app integrata vanno in errore al primo render. Soluzione: passare `T={T}` come per le altre rotte.

## 8. Cosa è simulato nell'anteprima

| Elemento | Simulazione | Chi lo sostituisce |
|---|---|---|
| API delle campagne | `preview/mockApi.js`, localStorage `moviq.adv.preview.v1`. Applica le stesse validazioni del §4. | Codex (ADV-03/05) |
| Comuni, province, regioni | `preview/mockPlaces.js`: 20 regioni, 41 province, circa 90 comuni, coordinate approssimative. | Codex: dataset ISTAT o tabella `adv.places` |
| Moderazione, pagamento, attivazione, sospensione, fine | Pannello "Simula MoviQ" (approva, rifiuta con motivo, paga, attiva, sospendi, termina). | Codex: moderazione admin e pagamento (Stripe non è usato; il pulsante "Paga" resta disabilitato con `paymentsEnabled: false`) |
| Visualizzazioni e clic | Numeri dimostrativi con badge "Dati simulati" (`stats.simulated`). | ADV-05 / report |
| Valori commerciali | `MOCK_CONFIG` ipotetico (3 €/giorno minimo, 7 giorni minimo, 90 massimo, anticipo 1 giorno). | Codex via `getConfig` |
| Upload della grafica | Data URL in localStorage, nessun upload. | Codex: Cloudinary firmato |

**Reali** (Supabase locale, sola lettura): noleggiatore autenticato, auto pubblicate del titolare (`cars_public`), vetrina pubblicata ADV-02 (`my_storefront`). Nessuna scrittura sul database: i test e2e confrontano le tabelle prima e dopo.

## 9. Testi commerciali

Nella UI non compaiono in nessun punto: percentuali destinate a Google Ads, margini MoviQ, ripartizioni interne, budget di altri inserzionisti, meccanismi di rotazione. Non ci sono promesse di clienti, visualizzazioni o prenotazioni garantite, né stime di pubblico o traffico. Compare solo la frase "La tua sponsorizzazione contribuisce anche alle campagne Google Ads di MoviQ nella zona selezionata." Il test e2e cerca termini vietati (percentuali, quota Google, margine, ripartizione, rotazione) nel testo delle pagine e chiavi interne (google, bps, margin, allocation, ledger, weight…) nelle risposte dell'adapter.

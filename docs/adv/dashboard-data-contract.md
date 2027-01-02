# ADV-07 · Dashboard pubblicitaria e MoviQ Advertising · Contratto dati e integrazione

Ramo `feat/adv-07-dashboard` (da `2c9ef26`, integrazione ADV-04/05). Questo documento descrive
cosa c'è già nel frontend, cosa deve restituire il server e come montare le rotte. Nessuna delle
API descritte esiste ancora: l'anteprima usa mock marcati "Dati simulati", esclusi dalla build.

## 1. Cosa esiste

| Area | Percorso | File |
|---|---|---|
| Noleggiatore · panoramica (4 KPI + suggerimenti) | `/noleggia/adv` | `pages/AdvHome.jsx` (ADV-04, esteso) |
| Noleggiatore · statistiche | `/noleggia/adv/statistiche` | `analytics/pages/AdvStats.jsx` |
| Noleggiatore · statistiche campagna | `/noleggia/adv/campagna/:id/statistiche` | `analytics/pages/CampaignStats.jsx` |
| Noleggiatore · pagamenti | `/noleggia/adv/pagamenti` | `analytics/pages/AdvPayments.jsx` |
| Admin · panoramica | `/admin/adv` | `admin/pages/AdminAdvDashboard.jsx` |
| Admin · moderazione | `/admin/adv/moderazione` | `admin/pages/AdminAdvModeration.jsx` |
| Admin · campagne e dettaglio | `/admin/adv/campagne`, `/campagne/:id` | `admin/pages/AdminAdvCampaigns.jsx` |
| Admin · inserzionisti | `/admin/adv/inserzionisti` | `admin/pages/AdminAdvAdvertisers.jsx` |
| Super Admin · territori | `/admin/adv/territori` | `admin/pages/AdminAdvTerritories.jsx` |
| Super Admin · Google Ads | `/admin/adv/google-ads` | `admin/pages/AdminAdvGoogleAds.jsx` |
| Super Admin · contabilità | `/admin/adv/contabilita` | `admin/pages/AdminAdvAccounting.jsx` |
| Super Admin · configurazione e simulatore | `/admin/adv/configurazione` | `admin/pages/AdminAdvConfig.jsx` |
| Admin · anomalie | `/admin/adv/anomalie` | `admin/pages/AdminAdvAnomalies.jsx` |
| Super Admin · registro | `/admin/adv/registro` | `admin/pages/AdminAdvAudit.jsx` |

Logica pura e testata: `analytics/analyticsModel.js` (periodi, metriche, divisioni per zero,
suggerimenti) e `admin/adminModel.js` (permessi, ripartizioni, configurazione, simulatore,
ereditarietà territoriale, riconciliazione, anomalie, registro). Grafici SVG in `charts/`, tabelle
e CSV in `reports/`. Nessuna nuova dipendenza.

## 2. Regole comuni

- **Metriche non calcolabili → "—".** `safeDiv` restituisce `null` se il divisore è 0. Il
  frontend non inventa valori: un campo assente o `null` è mostrato come trattino.
- **Contatti ≠ prenotazioni.** `whatsapp` e `phone` sono clic sui pulsanti di contatto e sono
  chiamati sempre "contatti". Non esistono metriche di prenotazione o di clienti acquisiti.
- **Importi in centesimi interi**, IVA esclusa. Date come `YYYY-MM-DD` (giorno Europe/Rome),
  istanti come ISO 8601 UTC.
- **Errori**: l'adapter rilancia `{ code }` con uno tra `UNAVAILABLE`, `FORBIDDEN`, `NOT_FOUND`,
  `NETWORK`, `INVALID_INPUT`, `INVALID_TRANSITION`, `CONFLICT`. Altri codici diventano `UNKNOWN`.
- **Scritture idempotenti**: ogni scrittura admin riceve `requestId` (UUID). Stesso `requestId`
  → stessa risposta, nessun doppio effetto.
- **`simulated: true`** solo dai mock. L'implementazione reale non deve impostarlo: il badge
  "Dati simulati" scompare da solo.

## 3. API del noleggiatore (`configureAnalytics({ api })`)

Identità e attività arrivano dalla sessione. `hostId` serve solo a scegliere l'attività se
l'utente ne gestisce più di una: il server verifica che gli appartenga.

```
hostReport(hostId, { from, to, previousFrom, previousTo, filters }) → HostReport
campaignReport(hostId, campaignId)                                 → HostReport (una campagna, tutta la durata)
campaignHistory(hostId, campaignId)                                → [{ status, at, note }]
payments(hostId)                                                   → Payment[]
```

`filters`: `{ campaignId?, carId?, format?, areaId?, status? }` (stringhe; assenti = tutti).

```
HostReport = {
  range: { from, to }, previous: { from, to } | null,
  activeCampaigns: int,
  totals:         Counts,  previousTotals: Counts | null,
  series:         [{ day, ...Counts }],                    // un punto per giorno con dati
  breakdowns: {
    device:  [{ key: 'mobile'|'desktop'|'tablet', impressions, clicks }],
    places:  [{ key, label, impressions, clicks }],        // comune di chi ha visto l'annuncio
    weekday: [7 × { impressions, clicks }],                // 0 = lunedì
    hour:    [24 × { impressions, clicks }],               // ora Europe/Rome
  },
  campaigns: [{ campaignId, ...Counts }],
  vehicles:  [{ carId, ...Counts }],
}
Counts = { impressions, clicks, storeVisits, vehicleViews, whatsapp, phone, spendCents }
```

`spendCents` è il budget erogato nel periodo (quota giornaliera dei giorni attivi), non la spesa
Google. Da qui derivano CTR, CPC e costo per contatto (`analyticsModel.metrics`).

`campaignHistory`: stati visibili al titolare, **senza identità degli operatori** né note interne.

```
Payment = { id, campaignId, campaignName, paidAt, amountCents,
            status: 'pending'|'paid'|'failed'|'refunded'|'partially_refunded',
            reference, invoiceUrl (solo https, o null), refunds: [{ at, amountCents, status: 'done'|'pending' }] }
```

Nessun documento fiscale è generato dal frontend: se `invoiceUrl` è `null` la colonna mostra "—".

**Mai nelle risposte al noleggiatore**: quota Google, quota interna, margini, contabilità, dati di
altri inserzionisti, identità degli operatori, anomalie. Il test e2e lo verifica sulle risposte
dell'adapter con l'espressione `HOST_FORBIDDEN_KEYS` di `tests/dashboard.e2e.mjs`.

## 4. API della sezione admin (`configureAdvAdmin({ api })`)

### 4.1 Ruoli

Due ruoli pubblicitari, entrambi dentro `/admin` (che già richiede `profiles.is_admin`):

| | Admin | Super Admin |
|---|---|---|
| Panoramica (commerciale, traffico) | sì | sì, più l'economia |
| Moderazione, campagne, inserzionisti, anomalie non economiche | sì | sì |
| Territori, Google Ads, contabilità, configurazione, simulatore, registro | no | sì |
| Anomalie `payment_error`, `google_sync_error` | no | sì |

Proposta per il server: tabella `adv.operators(user_id, role check in ('admin','superadmin'))`,
funzione `adv.operator_role()` usata da tutte le RPC. Il ruolo **non** è dichiarato dal client.

- Ogni metodo economico chiamato da un Admin → `FORBIDDEN` e una voce `access.denied` nel registro.
- Le risposte per l'Admin non contengono campi economici. Il client applica comunque
  `stripEconomic` (in `adminModel.js`), che rimuove le chiavi che corrispondono a
  `google*, internal*, margin*, revenue*, bps, fee*, refund*, ledger, balance*, contribution*,
  split*, policy*, cash*, invested*, avgInvestment*, economic`. È una seconda difesa, non la prima.

### 4.2 Metodi

Letture (entrambi i ruoli, con i campi economici solo per il Super Admin):

```
access()                          → { role: 'admin'|'superadmin'|null, operator: { id, email } }
dashboard({ from, to, previousFrom, previousTo })
                                  → { range, previous, commercial, traffic, sessions, series,
                                      previousTraffic, previousSessions, openAnomalies,
                                      economic?, previousEconomic? }
campaigns()                       → CampaignRow[]
campaign(id)                      → CampaignDetail
moderationQueue()                 → CampaignDetail[]   // stato 'review', dal più vecchio
advertisers()                     → AdvertiserRow[]
anomalies()                       → Anomaly[]           // già filtrate per ruolo
```

Solo Super Admin:

```
territories()   → { globalBps, window: { from, to }, thresholds, tree, overrides[] }
googleAds()     → { connection, controls, totals, campaigns[], history[] }
ledger()        → { entries: LedgerEntry[], summary: { difference, negative, unreconciled, duplicate, unused }, balances }
config()        → { current, pending[], latestVersion, history[] }
scenarios()     → Scenario[]
audit()         → AuditEntry[]      // dal più recente
```

Scritture (tutte con `requestId`; l'operatore è quello della sessione):

```
campaignAction({ id, action, reasonCode, note, expectedRevision })   // approve|request_changes|reject|suspend|reactivate
anomalyAction({ id, action, note })                                  // take (da open) | resolve (da open/in_progress, nota ≥ 5 caratteri) | reopen (da resolved)
saveConfig({ values, effectiveAt, reason, expectedVersion })         // Super Admin
setTerritoryRate({ level, id, bps | null, effectiveAt, reason })     // Super Admin; bps null = torna a ereditare
updateGoogleControls({ patch, reason })                              // Super Admin
saveScenario({ id?, name, inputs }) · deleteScenario({ id })         // Super Admin; nessun effetto sui parametri reali
```

Ogni scrittura, nella stessa transazione, aggiunge una voce al registro.

### 4.3 Forme principali

```
dashboard.economic = { cashInCents, purchasedCents, deliveredCents, internalCents,
                       googleReservedCents, googleCommittedCents, googleSpentCents, googleAvailableCents,
                       refundsCents, feesCents | null, contributionCents }
dashboard.commercial = { activeAdvertisers, newAdvertisers, registeredHosts, payingHosts, activeCampaigns,
                         reviewCampaigns, expiringCampaigns, repeatBuyers, orders,
                         formats: [{ key, count }], avgInvestmentCents? }
dashboard.sessions = { organic, ads, other }       // sessioni del sito per origine
dashboard.series[] = { day, impressions, clicks, contacts, organic, ads, purchasesCents?, googleSpentCents? }

CampaignRow = { id, revision, name, format, status, advertiser: { id, name, city, verification },
                area: { placeId, label, province, regionId, radiusKm } | null,
                dailyCents, days, totalCents, start, end, payment: { status },
                impressions, clicks, contacts, anomalies, submittedAt, updatedAt, review, suspension,
                economic?: { googleBps, googleCents, internalCents, deliveredCents, paidDay } }
CampaignDetail = CampaignRow + { creative, carIds, cars[], destination, ad, history[], actions[], checks[] }
   checks[] = [{ id: 'links'|'phone'|'verified'|'cars'|'image', label, ok }]
   history[] = [{ at, status, operator?, reason? }]   // qui l'operatore è visibile: è l'area admin

AdvertiserRow = { id, name, city, placeId, regionId, verification, signupAt, fleet, orders, lastPurchase,
                  activeCampaigns, suspensions, impressions, clicks, contacts,
                  investedCents?, avgInvestmentCents? }

LedgerEntry = { id, day, type, status: 'confirmed'|'pending'|'reversed', cents, ref, note,
                account: 'google'|'internal'|null,   // solo per type 'reversal'
                advertiserId, advertiserName, campaignId, campaignName, orderId, areaId, areaLabel,
                endDay?,                              // per google_reserve: ultimo giorno della campagna
                flags: string[] }                     // calcolati dal server con le regole di §5.3
   type ∈ purchase | internal_share | google_reserve | google_commit | google_spend | reversal | refund | payment_fee | adjustment

Anomaly = { id, type, level: 'info'|'warning'|'critical', status: 'open'|'in_progress'|'resolved',
            detectedAt, entity: { type: 'campaign'|'advertiser'|'area', id, label }, summary,
            details: [[etichetta, valore]], assignee, history: [{ at, action, operator, note }] }

AuditEntry = { id, at, operator: { email }, action, entity: { type, id, label },
               before, after, reason, outcome: 'ok'|'denied'|'error' }
   action ∈ campaign.* | anomaly.* | config.save | territory.rate | google.controls |
            google.global_stop | google.global_resume | scenario.* | access.denied

ConfigVersion = { version, values: { googleBps, minDailyCents, maxDailyCents, minDays, maxDays,
                  maxRadiusKm, maxCars, minLeadDays }, effectiveAt, createdAt, reason, operator }
```

## 5. Regole economiche che il server deve garantire

1. **Ripartizione**: quota Google = `round(totale × bps / 10000)`, arrotondamento a metà lontano da
   zero; quota interna = resto. Distribuzione giornaliera: `floor(g / giorni)` più 1 centesimo ai
   primi `g % giorni` giorni (`adminModel.splitCents` e `dailyAllocation`, allineati a
   `adv.record_paid`).
2. **Non retroattività**: la quota è fissata al pagamento. Modifiche di configurazione o territorio
   hanno una data di entrata in vigore non nel passato e valgono solo per i nuovi acquisti.
3. **Ereditarietà territoriale**: Comune > Provincia > Regione > Globale (`resolveRate`). Chiavi
   override: `municipality:<placeId>`, `province:<sigla>`, `region:<regionId>`.
4. **Riconciliazione** (`reconcile`):
   - `duplicate`: due movimenti con stesso tipo, riferimento e importo;
   - `difference`: quota interna + accantonamento Google ≠ acquisto dello stesso ordine;
   - `negative`: in una zona, accantonato (meno gli storni Google) − speso < 0;
   - `unreconciled`: spesa Google ancora in attesa o senza impegno nella stessa settimana;
   - `unused`: accantonamento di una campagna finita da più di 7 giorni senza spesa nella zona
     durante il suo periodo.
   Residuo Google (`balances.googleAvailable`) = accantonato − storni Google − speso − impegni
   aperti (`google_commit` in attesa). Il server calcola i flag; il client li mostra e li filtra.
5. **Saldi** (`balances`): incassi = acquisti confermati − rimborsi confermati. Le commissioni
   di pagamento non sono note finché non c'è un processore: `feesCents: null` → "Non disponibili".

## 6. Integrazione (file riservati, da fare)

In `src/App.jsx`, dentro le rotte host esistenti (`/noleggia`):

```jsx
import { AdvStats, CampaignStats, AdvPayments, configureAnalytics } from './features/advertising/analytics/index.js';
configureAnalytics({ api: realAnalyticsApi });   // implementazione di §3
<Route path="adv/statistiche" element={<AdvStats T={T} />} />
<Route path="adv/campagna/:id/statistiche" element={<CampaignStats T={T} />} />
<Route path="adv/pagamenti" element={<AdvPayments T={T} />} />
```

Dentro `<Route path="/admin" element={<AdminLayout …/>}>`:

```jsx
import { AdvAdminRoutes, configureAdvAdmin } from './features/advertising/admin/index.js';
configureAdvAdmin({ api: realAdminApi });        // implementazione di §4
<Route path="adv/*" element={<AdvAdminRoutes T={T} />} />
```

In `src/routes/admin/AdminLayout.jsx`, una voce nelle `SECTIONS`:
`{ id: 'adv', l: 'Pubblicità', path: '/admin/adv', icon: 'sparkle' }`.
La navigazione interna (laterale su desktop, a pillole su mobile) è fornita da `AdvAdminLayout`.

Senza `configure*` le pagine mostrano "non ancora collegata" e non chiamano nulla.

## 7. File ADV-04 estesi (solo dentro `src/features/advertising/`)

- `hooks/useCampaignWizard.js`: parametro facoltativo `preset` (valori iniziali di una nuova bozza).
- `pages/CampaignWizard.jsx`: `?auto=<carId>` preimposta l’auto promossa (pulsante "Sponsorizza di nuovo" della
  classifica veicoli).
- `pages/AdvHome.jsx`: intestazione e schede comuni (Campagne, Statistiche, Pagamenti), panoramica
  con 4 KPI e suggerimenti; l'elenco campagne resta invariato.
- `preview/mockPlaces.js`: esportato `PLACE_DATA` (solo anteprima).
- `reports/DataTable.jsx` (nuovo in 07A): colonne `hidden` usate solo nel CSV.

Nessun file riservato è stato modificato (App.jsx, HostSidebar, Listing, AdminLayout, adDelivery,
databaseAdvertising.js, supabase.js, supabase/, local/, scripts/).

## 8. Cosa è simulato nell'anteprima

Tutto sotto `preview/dashboard/` (porta 5180), **non importato** da `analytics/index.js` né da
`admin/index.js` e verificato assente dalla build (`dist` senza stringhe dei mock):

- `mockAnalytics.js`: impression, clic, contatti, dispositivi, località, orari, pagamenti del
  noleggiatore (numeri pseudo-casuali deterministici).
- `demoWorld.js`: 33 inserzionisti immaginari più i 4 host locali, campagne, traffico del sito.
- `mockAdmin.js`: ruolo (selettore nel pannello "Simula MoviQ"), moderazione, contabilità con
  incongruenze volute (differenza su Etna Drive, duplicato Duomo Car, rimborso Conca d'Oro,
  sforamento Pozzuoli, spesa Roma senza impegno), anomalie, registro, configurazione, quote
  territoriali (Napoli 20%, Roma 35%, Milano 40%, Bologna 50%), Google Ads (nessuna connessione).

Reali, in sola lettura: sessione Supabase locale, host e auto pubblicate (vetrina AutoLuca).
Nessuna scrittura sul database, nessuna chiamata esterna (verificato dagli e2e).

## 9. Verifiche

```
node --test src/features/advertising/tests/*.test.mjs             # modello (analytics + admin)
node src/features/advertising/tests/dashboard.e2e.mjs             # host + admin, desktop e mobile
node src/features/advertising/tests/dashboard.e2e.mjs --shots docs/adv/screenshots
npm run build
```

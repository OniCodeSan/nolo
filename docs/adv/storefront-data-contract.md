# ADV-02 · Vetrina del noleggiatore · Contratto dati e integrazione

Autore Claude, ramo `feat/adv-02-vetrina`, base a10ca62. Questo documento è per Codex (ADV-03 database, integrazione di rotte e menu). Descrive cosa serve allo schema, come collegare le pagine e cosa oggi è simulato. Nessuna modifica allo schema condiviso, alle rotte o ai menu è stata fatta in questo ramo.

## 1. Cosa esiste

| Percorso | Ruolo |
|---|---|
| `src/features/storefront/services/storefrontModel.js` | Logica pura: slug, orari, whitelist delle colonne pubbliche, composizione della vetrina, filtri del catalogo, SEO, JSON-LD. Testata con `node --test`. |
| `src/features/storefront/services/storefrontService.js` | Adapter. Legge `hosts_public` e `cars_public` con colonne in whitelist. Le impostazioni della vetrina passano da uno *store* intercambiabile (§3). |
| `src/features/storefront/services/tracking.js` | Eventi ADV della vetrina e contesto di campagna (§5). Nessun invio finché non si registra un sink. |
| `src/features/storefront/pages/StorefrontPage.jsx` | Pagina pubblica `/autonoleggio/:slug`. |
| `src/features/storefront/pages/StorefrontEditor.jsx` | Backoffice "La mia vetrina". Usa `useOutletContext()` di HostLayout (`{ host, isDesktop }`). |
| `src/features/storefront/index.js` | Punto d'ingresso per l'integrazione. |
| `src/features/storefront/preview/` | Anteprima temporanea, separata dal frontend principale, porta 5176. Da **non** includere nel bundle di produzione. |
| `src/features/storefront/services/demoData.js` | Dati di prova usati **solo** dall'anteprima. |

Componenti riutilizzati senza modifiche: `components/ui.jsx`, `components/icons.jsx`, `components/HostPolicies.jsx` (condizioni e pagamenti), `lib/seo.js` (`useSeo`), `utils/phone.js`, `lib/analytics.js` (eventi `leadWhatsappClick`, `leadCallClick` e `track`), `lib/cloudinary.js` (validazione immagini), `state/SearchContext.jsx` (date), `routes/Vehicle.jsx` (scheda auto, link invariati `/auto/:id`).

## 2. Campi mancanti nello schema

Proposta. La forma esatta (colonne in `hosts` oppure tabella dedicata) la decide Codex in ADV-03. Consiglio una tabella `host_storefronts` con una riga per noleggiatore, perché contiene bozza e versione pubblicata.

| Campo | Tipo | Note |
|---|---|---|
| host_id | text PK, FK hosts.id | Una vetrina per noleggiatore. |
| slug | text unique | `^[a-z0-9]+(-[a-z0-9]+)*$`, 3–60 caratteri. Riservati: admin, api, nuovo, modifica, anteprima, cerca, moviq, noleggia, vetrina (`RESERVED_SLUGS` nel modello). Lo slug pubblicato deve restare risolvibile: conservare gli slug precedenti in `host_storefront_slugs(slug unique, host_id)` per i redirect. |
| draft | jsonb | Impostazioni in bozza, forma in §2.1. |
| published | jsonb null | Ultima versione pubblicata. È l'unica letta dalla pagina pubblica. |
| revision | int not null default 0 | Concorrenza ottimistica, `CONFLICT` se diversa da quella attesa. |
| published_at, updated_at | timestamptz | |

### 2.1 Forma delle impostazioni (draft / published)

```json
{
  "slug": "autoluca-sesto",
  "tagline": "≤ 90 caratteri",
  "description": "≤ 1500 caratteri, testo semplice, paragrafi separati da riga vuota",
  "foundedYear": 2016,
  "logoUrl": "https://res.cloudinary.com/…",
  "coverUrl": "https://res.cloudinary.com/…",
  "contacts": { "whatsapp": "+39…", "phone": "+39…", "email": "info@…", "showEmail": false },
  "locations": [{ "label": "Sede principale", "address": "Viale Italia 1", "city": "Sesto San Giovanni" }],
  "hours": { "mon": [{ "from": "08:30", "to": "13:00" }, { "from": "15:00", "to": "19:30" }], "sun": [] },
  "featuredCarIds": ["c3"]
}
```

Vincoli lato server, gli stessi di `validateSettings`: massimo 5 sedi, massimo 2 fasce orarie per giorno, fasce ordinate e senza sovrapposizioni, massimo 4 auto in evidenza che devono essere auto **del noleggiatore** con `status = 'active'`, telefoni in formato E.164, `foundedYear` tra 1900 e l'anno corrente. Le auto in evidenza non più pubblicate vengono ignorate anche lato client.

### 2.2 Vista pubblica

Estendere `hosts_public` (o creare `storefronts_public`) con i soli campi della versione **pubblicata**: slug, tagline, description, foundedYear, logoUrl, coverUrl, contacts (email solo se `showEmail`), locations, hours, featuredCarIds, published_at. Visibile solo per host con `status in ('verified','pending')`, come oggi. Mai esporre draft, revision o campi di `hosts` fuori whitelist.

Colonne che la pagina legge oggi da `hosts_public`: `HOST_SELECT` in `storefrontModel.js`. Da `cars_public`: `CAR_SELECT`. I campi riservati (`bank_*`, `owner_user_id`, `legal_*`, `fiscal_code`, `id_document_*`, `insurance_*`, `kyc_*`, `moderation_notes`, `license_plate`, `internal_notes`) non sono mai richiesti e il test e2e verifica che non arrivino né nel DOM né nelle risposte.

### 2.3 Recensioni del noleggiatore

La tabella `reviews` non ha `host_id`. Oggi la vetrina mostra solo `rating` e `reviews_count` di `hosts_public`, e il voto medio compare solo se `reviews_count > 0`. Per l'elenco serve una vista pubblica `host_reviews_public(host_id, author_first_name, rating, text, created_at)` con sole recensioni moderate e il solo nome dell'autore. L'adapter ha già il punto di aggancio (`reviews` in `getPublicStorefront`). Nell'anteprima le recensioni sono di prova e marcate "Dati dimostrativi": **non vanno portate in produzione**.

### 2.4 Disponibilità per date

Oggi non esiste una logica di disponibilità condivisa: `create_booking` non controlla sovrapposizioni e `Listing.jsx` filtra in memoria. Per non duplicare logica la vetrina **non filtra per date**: salva le date in `SearchContext` (come la ricerca), che le porta alla scheda auto e alla richiesta di prenotazione, e mostra il testo "La disponibilità la conferma il noleggiatore". Quando Codex definirà una RPC, ad esempio `cars_available(host_id, from, to) → car_id[]`, basta aggiungere il filtro in `filterCars` del modello.

## 3. RPC per lo store della vetrina

Lo store dell'anteprima (`createBrowserStore`, localStorage) simula esattamente questo contratto. Per attivarlo in produzione basta un'implementazione Supabase passata a `configureStorefront({ store })` in `src/main.jsx` o nel layout.

| Metodo | RPC proposta | Input | Output | Errori |
|---|---|---|---|---|
| getBySlug | `storefront_by_slug(slug)` anon | slug | `{ hostId, published, canonicalSlug }` oppure null | — |
| getForHost | `my_storefront()` authenticated | — (host da `auth.uid()`) | `{ draft, published, revision, publishedAt, updatedAt }` oppure null | FORBIDDEN |
| saveDraft | `save_storefront_draft(draft jsonb, expected_revision int)` | | record | INVALID_INPUT, CONFLICT, SLUG_TAKEN |
| publish | `publish_storefront(expected_revision int)` | | record | CONFLICT, INVALID_INPUT |
| isSlugTaken | `storefront_slug_available(slug)` | | boolean | — |
| storeImage | upload Cloudinary firmato esistente (`uploadImage`) | file, kind `logo` o `cover` | url | — |

RLS: il titolare (`hosts.owner_user_id = auth.uid()`) legge e scrive solo la propria riga. Nessuna scrittura diretta sulla tabella dal client, solo tramite RPC `security definer` che validano come `validateSettings`. Admin in sola lettura più moderazione.

Immagini: cartella Cloudinary proposta `noleggio/storefront/{hostId}`. Il ritaglio avviene nel browser (logo 512×512 PNG, copertina 1800×600 JPEG). Nell'anteprima le immagini restano data URL in localStorage.

## 4. Integrazione di rotte e menu (per Codex)

In `src/App.jsx`:

```jsx
import { StorefrontPage, StorefrontEditor } from './features/storefront/index.js';

// pubbliche, anche con prefisso lingua come le altre rotte
<Route path="/autonoleggio/:slug" element={<StorefrontPage />} />

// dentro il ramo <Route path="/noleggia" element={<HostLayout />}>
<Route path="vetrina" element={<StorefrontEditor />} />
```

- Aggiungere `/^\/autonoleggio\//` a `HIDE_TABBAR`: su mobile la vetrina ha la sua barra fissa WhatsApp, Chiama e Condividi.
- In `src/routes/host/HostLayout.jsx` aggiungere la voce "La mia vetrina" (icona `home` di `components/icons.jsx`) tra Profilo e Flotta, verso `/noleggia/vetrina`.
- Facoltativo: in `Vehicle.jsx` trasformare il nome del noleggiatore in un link a `storefrontPath(slug)`.
- `scripts/prerender.js` e `scripts/generate-sitemap.js`: aggiungere `/autonoleggio/{slug}` per ogni vetrina pubblicata. La pagina aspetta `networkidle` e scrive title, description, canonical, Open Graph e JSON-LD (`AutoRental` + `BreadcrumbList`) con `useSeo`, quindi è compatibile col prerender attuale. Le vetrine inesistenti sono `noindex`.
- Lingue: i testi pubblici sono nel namespace `storefront` (`src/features/storefront/i18n.js`), in italiano, con fallback per le altre lingue. Da spostare in `src/i18n/locales/*.json` e tradurre con `scripts/translate-i18n.js` al momento dell'integrazione. Il backoffice usa testo italiano in linea, come il resto di `/noleggia`.
- `/autonoleggio/{hostId}` reindirizza allo slug personalizzato: la destinazione d'esempio di ADV-01 (`/autonoleggio/autoluca`) funziona già.

## 5. Eventi ADV

`trackStorefront(kind, { hostId, carId, campaign })` produce:

```json
{ "eventId": "uuid", "kind": "whatsapp_click", "hostId": "autoluca", "carId": null,
  "deliveryId": "dlv-…", "campaignId": "cmp-…", "source": "moviq_adv",
  "utm": { "source": "moviq", "medium": "sponsored" }, "referrerHost": null, "at": "ISO" }
```

- Tipi: `storefront_view` (una per caricamento), `vehicle_click`, `whatsapp_click`, `phone_click`, `share`.
- Contesto di campagna letto dall'URL di arrivo: `cmp` o `adv_campaign`, `dlv` o `adv_delivery`, `utm_*`. Per `gclid` si registra solo la presenza, il referrer è ridotto al dominio. Il contesto resta per noleggiatore in `sessionStorage` durante la navigazione (vetrina → auto → ritorno).
- `source`: `moviq_adv` se c'è una consegna MoviQ, `campaign` con sole UTM, `referral`, `direct`.
- Oggi il sink della pagina manda WhatsApp e telefono a `leadWhatsappClick` e `leadCallClick` esistenti con `source: 'storefront'` (un solo conteggio per clic) e gli altri eventi a `track()`. Quando esisterà il contratto `track(eventId, deliveryId, kind)` di ADV-01 basterà un `registerStorefrontSink` che lo chiama quando `deliveryId` è presente. Nessun evento genera addebiti o movimenti: nessuna logica economica in questo ramo.
- L'anteprima dell'editor non genera eventi.

## 6. Cosa è simulato

| Funzione | Simulazione | Sostituire con |
|---|---|---|
| Salvataggio, pubblicazione, slug | `createBrowserStore` in localStorage del browser | RPC §3 |
| Logo e copertina | data URL in localStorage | upload Cloudinary |
| Impostazioni AutoLuca | `DEMO_SETTINGS` (contatti fittizi +39 333 000 0001, sedi e orari di prova) | dati inseriti dal titolare |
| Noleggiatore senza auto e senza copertina | host fittizio `napoli-rent` in `demoData.js` | — |
| Elenco recensioni | 3 recensioni di prova, marcate "Dati dimostrativi" | vista §2.3 |
| Filtro per disponibilità | non applicato, date passate alla scheda | RPC §2.4 |
| Invio eventi | `window.__storefrontEvents` e pannello "Eventi ADV" | contratto `track` |

Fuori dall'anteprima (`StorefrontPage` senza store configurato) la vetrina mostra solo dati reali del profilo: nessun dato demo, nessuna recensione inventata, badge "Verificato" solo con `verified = true`.

## 7. Anteprima e test

```
PATH=/opt/homebrew/bin:$PATH node src/features/storefront/preview/serve.mjs          # http://127.0.0.1:5176
PATH=/opt/homebrew/bin:$PATH node src/features/storefront/preview/serve.mjs --build  # build di controllo
node --test src/features/storefront/tests/*.test.mjs
PATH=/opt/homebrew/bin:$PATH node src/features/storefront/tests/preview.e2e.mjs [--shots docs/adv/screenshots]
```

Serve Node 22: `local/client.mjs` crea client Supabase che con Node 18 falliscono. L'anteprima legge solo dallo stack `moviq-dev` (API 56321) e non scrive nel database. Il test e2e entra come noleggiatore demo con un link magico monouso generato dalla chiave locale, quindi non legge password, e blocca ogni richiesta non locale.

Note: nell'anteprima i font Google non si caricano perché tutte le richieste esterne sono bloccate, come sulla 5175. I campi data e ora seguono la lingua del sistema operativo del browser di test (mm/dd/yyyy, AM/PM), non è un difetto della pagina.

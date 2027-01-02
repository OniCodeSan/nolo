# MoviQ | Registro condiviso Codex e Claude

Leggere prima di iniziare. Aggiornare questo registro nello stesso ramo di ogni intervento. Prima di lavorare indicare responsabile, ambito e file interessati. Usare rami separati e concordare eventuali interventi sugli stessi file. Partire in locale, verificare e annotare i risultati prima di proporre il rilascio. Non inserire credenziali, dati personali o file .env.

## 2 gennaio 2027 · Codex · Verifica iniziale

- Preservate le modifiche locali preesistenti. Creato un clone separato da main e riprodotta la versione di riferimento in un secondo albero di lavoro.
- Build Vite completata per 0898b04, 59840d1 e c13b737. Confrontati 41 asset della versione di riferimento con la build di 0898b04. Tutti coincidenti.
- Conservati gli aggiornamenti di main per prenotazioni e gratuità. Avviata una seconda anteprima e verificato il caricamento del bundle.
- Pagine di accesso raggiungibili. Autenticazione e migrazioni da verificare. Nessuna modifica ai dati e nessun rilascio.
- Prima delle prove di scrittura predisporre un ambiente isolato e utenze di test. Non usare dati reali.
- Sviluppo ADV in attesa di conferma. Nessuna attività assegnata.

## Modello per i prossimi interventi

Data e autore · Stato · Ramo e commit di partenza · Attività e file · Test ed esito · Impatto sui dati · Prossimo passaggio

## 2 gennaio 2027 · Codex · Ambiente isolato per le prove

Base c654a1a sul ramo docs/moviq-coordinamento. Modificati .gitignore e MOVIQ.md, aggiunti local/server.mjs, local/check.mjs e i manifest npm in local/.

- Dalla radice del clone con dipendenze installate eseguire `npm ci --prefix local` e `npm start --prefix local`. Aprire http://127.0.0.1:5174 e verificare la barra gialla. Riavviare dopo ogni modifica al frontend. Usare solo questa porta per prove di scrittura.
- PostgreSQL integrato con PGlite. Prima inizializzazione con schema.sql e seed.sql esclusivamente su un database nuovo locale. Otto auto dimostrative, due assegnate ad AutoLuca. I dati persistono tra i riavvii. Le sessioni vengono azzerate al riavvio.
- Le credenziali generate per ogni copia restano in local/.state/accounts.json, escluso da Git insieme al database e alla build. La barra gialla cambia account. Dopo il login aprire /noleggia per la flotta, /profilo per il cliente o /admin per l'amministratore autenticato dal modulo cliente.
- Verificato con `node local/check.mjs` a server acceso. Login e logout per tre ruoli, password errata, isolamento flotta, accesso admin, protezione del ruolo e modifica del nome con ripristino superati. Verificati anche nel browser il login noleggiatore e la dashboard con due veicoli attivi.
- Limiti: Docker non disponibile nella sessione. API locali parziali, sessioni simulate, nessuna replica delle policy RLS, delle Edge Functions o delle integrazioni esterne. Verificare su Supabase isolato prima di rilasciare. Nessuna modifica in produzione.
- Da coordinare con Claude prima dello sviluppo ADV. La home mostra ancora una prova gratuita di 30 giorni. Rivedere il testo per il nuovo modello gratuito.

## 2 gennaio 2027 · Codex · Ricontrollo dopo avvio CLI

Al controllo sul ramo docs/moviq-coordinamento, base a208fe3, il test locale sulla porta 5174 è passato per i tre ruoli e otto auto demo. La build usa ancora PGlite. Nessun nuovo commit di configurazione Docker rilevato sul remoto. Accesso al motore Docker non disponibile da questa sessione. Prima di procedere con ADV, verificare dalla CLI la cartella di lavoro, il ramo e i servizi dedicati a MoviQ. Nessun deploy.

## 2 gennaio 2027 · Codex · Supabase Docker dedicato

Base e72c202 su docs/moviq-coordinamento. Ambito MOVIQ.md, local/ e .gitignore. Sostituzione di PGlite e verifica accessi.

Completato. Questa configurazione sostituisce le istruzioni PGlite e la porta 5174 delle note precedenti.

- Docker verificato. Stack Supabase CLI dedicato `moviq-dev`, rete e volumi separati da Learn e dai container MoviQ esistenti. La CLI installata pubblicava inizialmente su tutte le interfacce. Arrestato solo il nuovo stack prima del caricamento dei dati. `local/start.mjs` limita le porte a 127.0.0.1 tramite socket Unix temporaneo. Verificati i binding Docker dopo il riavvio.
- Con Docker locale, Supabase CLI, Node 22 e dipendenze della radice installate, eseguire `npm start --prefix local`. Con la versione CLI provata (Homebrew supabase-beta 2.99.0-beta.2) usare il socket Unix locale. Per fermare il frontend usare Ctrl+C e per il solo backend `supabase stop --workdir local`. Evitare i comandi Supabase dalla radice senza workdir e il compose di produzione.
- Frontend http://127.0.0.1:5175 con barra gialla e CSP locale. API http://127.0.0.1:56321, PostgreSQL 127.0.0.1 porta 56322, Studio http://127.0.0.1:56323, Mailpit http://127.0.0.1:56324. Le credenziali generate e i link di accesso restano in `local/.state/MoviQ.md`, escluso da Git. Amministratore tramite modulo cliente e /admin, noleggiatore /noleggia, cliente /profilo. Il vecchio archivio PGlite resta inattivo, senza importazione.
- `local/schema.mjs` inizializza il database vuoto dagli SQL selezionati del repository. Aggiunti localmente hosts.created_at, colonne UTM, RPC admin_list_users e correzione dei riferimenti ambigui nei KPI. Escluse due viste storiche assenti e le policy di lettura pubblica della tabella cars. Il catalogo usa cars_public. Nessun webhook, cron esterno, pagamento, Edge Function o Realtime. Registrazione e reset password tramite funzioni restano fuori dalle prove.
- `npm test --prefix local` con Chromium Playwright superato. Auth reale, password errata, logout, RLS su profili, privilegi e flotta, otto veicoli demo di cui due AutoLuca, scrittura profilo con ripristino, upload e lettura nel bucket privato host-documents con diniego anonimo e pulizia. Verificati in Chromium i tre login e i rispettivi pannelli senza errori HTTP. Verificata anche la riesecuzione del bootstrap ad ambiente attivo.
- Nessun intervento su Learn, produzione o ADV. Nessun deploy.

## 2 gennaio 2027 · Codex · Piano MoviQ ADV

Base 624c44c, ramo docs/moviq-coordinamento. Ambito di questa attività: MOVIQ.md e [MOVIQ-ADV.md](MOVIQ-ADV.md). Consultati ricerca, contatti veicolo e rotte del pannello. Verificato HTTP 200 sulla porta 5175. Piano redatto, implementazione da iniziare. Nessuna modifica applicativa, migrazione, spesa o pubblicazione in produzione.

Prossimo lavoro: ADV-01. Prima di aprire un ramo leggere la tabella nel piano e registrare qui ID, responsabile, ramo, base e file coinvolti. A fine intervento aggiornare stato, verifiche e lavoro residuo. Un solo responsabile per ogni modifica condivisa a rotte, navigazione e schema. Mai inserire credenziali nel registro.

## 2 gennaio 2027 · Codex · ADV-01 in corso

Base 66eae8a, ramo docs/moviq-coordinamento. Aggiornati MOVIQ-ADV.md e MOVIQ.md. Pagamento anticipato a periodo, rotazione ponderata, clic solo statistici. Priorità alla quota Google configurabile dal Super Admin e aggregata per zona. Percentuali e gestione residui ancora da definire. Prossimo lavoro: contratto dati e prove simulate di ripartizione. Nessuna integrazione attivata o spesa reale.

## 2 gennaio 2027 · Codex · ADV-01 architettura

Ramo feat/adv-01-architettura da 650821a. Ambito riservato: docs/adv, MOVIQ-ADV.md e registro. Contratto dati, modello economico e simulazioni offline. Nessuna modifica alle rotte, allo schema in uso o ai servizi Google e Stripe.

Esito ADV-01: [architettura v1](docs/adv/README.md) completata come specifica. Definiti confini dei ruoli, contratti UI, stati, eventi, rotazione e contabilità territoriale. In docs/adv/budget.mjs simulatore offline. Superati 5 test con `node --test docs/adv/budget.test.mjs`, inclusi 90 scenari di ripartizione in centesimi. Prossimi rami proposti: feat/adv-02-vetrina per Claude e feat/adv-03-database per Codex. Nessuna API o migrazione applicata.

## 2 gennaio 2027 · Codex · ADV-03 in corso

Worktree separato, ramo feat/adv-03-database da a10ca62. Riservati supabase/adv/, local/adv/, docs/adv/database.md e la presente voce. Database privato, autorizzazioni, budget simulato e prove di isolamento. Nessun intervento su storefront, menu o rotte.

Esito ADV-03 · [Database e comandi](docs/adv/database.md). Migrazione 001 applicata unicamente al PostgreSQL demo di MoviQ. Verificata la riesecuzione con 11 tabelle private protette. Prove a due aziende, richieste simultanee, pagamenti ripetuti, budget e cinque test aritmetici superati. Durante i primi test negativi il DB locale ha interrotto le connessioni ed è entrato temporaneamente in recovery. Causa non determinata. Ripuliti gli schemi di test, sostituite tre prove di accesso negato con ispezione dei privilegi. Verificare i log locali prima di ripetere quelle prove dirette. Frontend 5175 raggiungibile. Nessuna modifica alla vetrina o alla produzione. Nessuna spesa. Restano da integrare API e interfaccia. Claude può proseguire ADV-02 indipendentemente.
## 2 gennaio 2027 · Claude · ADV-02 vetrina

Stato: completato sul ramo, in attesa di integrazione da parte di Codex. Ramo feat/adv-02-vetrina da a10ca62 (docs/moviq-coordinamento), worktree separato. Responsabile Claude. Nessun merge su main, nessun deploy.

- Attività: vetrina pubblica /autonoleggio/{slug}, catalogo della flotta con filtri, ordinamento e date, backoffice "La mia vetrina" con ritaglio di logo e copertina e anteprima desktop e smartphone, SEO con JSON-LD AutoRental e breadcrumb, punti di aggancio ADV (solo eventi, nessun addebito).
- File nuovi in src/features/storefront/:
  - components/: ContactActions, DevicePreview, EditorFields, ImageCropper, InfoSections, StorefrontHero, StorefrontView, VehicleCatalog;
  - pages/: StorefrontPage, StorefrontEditor;
  - services/: storefrontModel, storefrontService, tracking, demoData (solo anteprima);
  - i18n.js e index.js;
  - preview/ (index.html, main.jsx, serve.mjs): entry point temporaneo;
  - tests/: model.test.mjs, preview.e2e.mjs.
- Altri file nuovi: [docs/adv/storefront-data-contract.md](docs/adv/storefront-data-contract.md) e 10 screenshot in docs/adv/screenshots/.
- File modificati: solo MOVIQ.md. Non toccati: App.jsx, Listing.jsx, Vehicle.jsx, HostLayout.jsx, AdminLayout.jsx, supabase/, local/ (solo lettura di local/client.mjs), Docker, i18n condivisi, configurazioni di produzione, package.json.
- Campi DB necessari (dettagli nel contratto):
  - tabella host_storefronts con slug unico, bozza e versione pubblicata in jsonb, revisione e date, più lo storico degli slug;
  - vista pubblica con la sola versione pubblicata;
  - recensioni collegate al noleggiatore;
  - RPC di disponibilità;
  - RPC my_storefront, save_storefront_draft, publish_storefront, storefront_by_slug e storefront_slug_available, con RLS per il solo titolare;
  - cartella Cloudinary per le immagini.
- Per Codex: rotte /autonoleggio/:slug e /noleggia/vetrina, voce di menu "La mia vetrina", /autonoleggio/ in HIDE_TABBAR, prerender e sitemap, spostamento dei testi nei file di lingua. Tutto nel §4 del contratto.
- Simulato solo nell'anteprima:
  - salvataggio e pubblicazione nel localStorage del browser;
  - immagini come data URL;
  - impostazioni e contatti fittizi di AutoLuca;
  - host fittizio napoli-rent, senza auto e senza copertina;
  - recensioni di prova marcate "Dati dimostrativi";
  - eventi raccolti in un pannello.

  Senza store configurato la pagina usa solo dati reali del profilo. La disponibilità per date non viene filtrata: le date passano alla scheda auto, come nella ricerca.
- Ambiente: anteprima su http://127.0.0.1:5176 con Node 22 (`node src/features/storefront/preview/serve.mjs`), in sola lettura sullo stack moviq-dev. La 5175 non è stata toccata.
- Test superati:
  - `node --test src/features/storefront/tests/*.test.mjs`: 11/11.
  - `node src/features/storefront/tests/preview.e2e.mjs`: 22/22 verifiche. Coprono:
    - desktop e mobile;
    - flotta, senza veicoli e senza copertina;
    - filtri e ordinamento, date condivise;
    - barra contatti fissa su mobile;
    - SEO, canonical e JSON-LD;
    - redirect dall'id del noleggiatore allo slug, vetrina inesistente in noindex;
    - editor: anteprima, ritaglio, slug occupato, bozza, pubblicazione e pagina pubblica aggiornata, validazione;
    - eventi ADV con campagna;
    - assenza di dati privati nel DOM e nelle risposte;
    - nessuna scrittura su hosts e cars, nessuna richiesta esterna, nessun errore in console.
  - `npm run build` e build dell'anteprima completate. Resta solo l'avviso sulla dimensione dei chunk, già presente su main.
- Impatto sui dati: nessuna scrittura sul database locale né su quello di produzione. Il login di prova usa un link magico monouso locale, senza leggere password.
- Prossimo passaggio: Codex definisce lo schema (ADV-03) e integra rotte e menu. Poi va sostituito lo store del browser con le RPC. Non inizio altri step senza coordinamento.

## Codex · Integrazione ADV-02 e ADV-03
Ramo feat/adv-integrazione, basi ec4c644 e b41b281. Ambito: rotte, menu, adapter e persistenza delle vetrine locali.

Esito integrazione locale. Risolto conflitto del registro preservando entrambi i contributi. Rotte in src/App.jsx, menu in src/components/HostSidebar.jsx, adapter databaseStore.js e risoluzione pubblica in storefrontService.js. Migrazione supabase/adv/002_storefront.sql tramite local/adv/apply.mjs dopo la 001. Test local/adv/storefront.test.mjs con rollback. Configurati scripts/prerender.js e scripts/generate-sitemap.js per gli slug pubblicati con VITE_STOREFRONT_DB=1. Non abilitare in produzione prima di migrazioni e collaudo.

Anteprima integrata temporanea 5177, URL /autonoleggio/autoluca-sesto e /noleggia/vetrina. Porte 5175 e 5176 lasciate invariate. Per riavvio con Docker accessibile usare il server locale del ramo integrato sulla 5175 quando libera. Database locale su 56322, accesso API 56321. Verifiche: build Vite, 11 test modello, privilegi e revisioni SQL, cinque RPC del contratto via HTTP, indice pubblico. Creata solo la vetrina demo AutoLuca con due veicoli, senza recapiti fittizi. Immagini locali in JSON come data URL (1,35 MB per immagine ritagliata). Da completare storage definitivo, recensioni per host, disponibilità comune, traduzioni e collaudo browser integrato. Nessun deploy o merge su main.

## Codex · ADV-05 in corso
Ramo feat/adv-05-rotazione da f3ce602, worktree adv05. Riservati supabase/adv/003, local/adv, src/routes/Listing.jsx, src/features/adDelivery e docs/adv/rotation.md. Nessuna modifica al wizard di Claude.

ADV-05 · Implementati API di salvataggio, elenco e stati, approvazione interna, selezione geografica e rotazione ponderata. [Contratto per Claude](docs/adv/rotation.md). Migrazione 003 applicata solo al DB locale. Catalogo iniziale di cinque località. Verifiche superate: build, 16 test unitari, suite SQL ADV-03, vetrina e rotazione (1.000 opportunità, pesi 60/40, 584/416 e 615/385 in due esecuzioni). Test con rollback, nessun acquisto o annuncio persistente. Segnalato avviso dimensione bundle. Restano da integrare wizard e card ADV-04, verificare nel browser e registrare eventi ADV-06. Nessun merge su main o deploy.
## 2 gennaio 2027 · Claude · ADV-04 campagne completato

Stato: completato sul ramo feat/adv-04-campagne (da f3ce602, feat/adv-integrazione), worktree separato. Nessun merge su main, nessun deploy. STEP 05 non iniziato.

- Consegnato: area "Pubblicità" del backoffice (/noleggia/adv, /noleggia/adv/nuova, /noleggia/adv/campagna/:id, /noleggia/adv/campagna/:id/modifica) con elenco per stato, riepilogo investimento e risultati, stato vuoto. Creazione guidata in 5 passaggi (formato, annuncio, zona, budget e date, riepilogo) con bozza salvata, avanzamento, ritorno indietro e ripresa. Anteprima live desktop e pulsante Anteprima su mobile. Card SponsoredVehicleCard, SponsoredFleetCard, SponsoredBrandCard e SponsoredDisplayCard con etichetta "Sponsorizzato", senza tracciamento. Dettaglio con motivo del rifiuto, pagamento predisposto e disabilitato, azioni (duplica, pausa, riprendi, elimina bozza, nuova da terminata).
- File nuovi: src/features/advertising/ (components, pages, services, hooks, preview, tests, i18n.js, index.js), docs/adv/campaign-data-contract.md, 19 screenshot docs/adv/screenshots/adv-04-*.png.
- File condiviso modificato: src/features/storefront/components/ImageCropper.jsx, nuova prop facoltativa preset (compatibile, senza preset nulla cambia).
- File riservati non toccati: src/App.jsx, src/components/HostSidebar.jsx, src/routes/Listing.jsx, src/routes/host/HostLayout.jsx, src/lib/supabase.js, supabase/, local/, scripts/, Docker, configurazioni di produzione, rotazione e transazioni.
- Simulato (solo anteprima, fuori dalla build): API campagne (preview/mockApi.js in localStorage, con le stesse validazioni richieste al server), comuni e province (preview/mockPlaces.js), moderazione, pagamento, attivazione e sospensione (pannello "Simula MoviQ"), visualizzazioni e clic (badge "Dati simulati"), valori commerciali ipotetici (MOCK_CONFIG). Reali in sola lettura: host autenticato, auto pubblicate, vetrina pubblicata.
- Per Codex: rotte in App.jsx e voce "Pubblicità" in HostSidebar, configureAdvertising({ api, places }) con implementazione reale, campi mancanti in adv.campaigns (nome, creatività, area come comune e raggio, avvio asap, motivi di rifiuto e sospensione, ordine auto), validazioni server, dataset dei comuni, upload Cloudinary, pagamento. Dettagli in docs/adv/campaign-data-contract.md §2–§8.
- Segnalazione: App.jsx in f3ce602 monta StorefrontEditor e StorefrontPage senza prop T, che va in errore al primo render. Da correggere passando T={T}.
- Verifiche: build Vite dell'app e bundle della feature senza stringhe dei mock; 11/11 test unitari (node --test src/features/advertising/tests/model.test.mjs); 19/19 verifiche e2e desktop e mobile (node src/features/advertising/tests/preview.e2e.mjs), senza scritture sul database, senza richieste esterne, senza errori in console.
- Ambiente: anteprima http://127.0.0.1:5178 (node src/features/advertising/preview/serve.mjs, Node 22), Supabase locale moviq-dev in sola lettura. Porte 5175, 5176 e 5177 non toccate.

## Codex · Integrazione 04/05
Ramo feat/adv-04-05-integrazione, basi 1e528e2 e 1ed3a79. Rotte, tema, adapter, validazioni e test locali.

Esito integrazione. Corretto il tema mancante di StorefrontPage e StorefrontEditor in App.jsx. Aggiunte quattro rotte e menu HostSidebar. Adapter databaseAdvertising.js collegato a Supabase locale, SponsoredSlot usa le card ADV-04. Migrazioni 004 e 005 solo su MoviQ locale. Bozze parziali, controllo revisioni, invio, partenza ASAP alla conferma pagamento. Directory local/adv: eseguire npm ci, node apply.mjs, node municipalities.mjs, node wizard.test.mjs e node rotation.test.mjs. Catalogo di prova da italian-cap-comuni-province 1.2.0 (7894 comuni, aggiornamento amministrativo non certificato).

Anteprima temporanea 5179. Build riuscita con avviso dimensione bundle. Passati 27 test unitari, SQL sui quattro formati e rotazione, salvataggio/lettura/eliminazione bozza via HTTP autenticato. Vetrina AutoLuca verificata in browser. Da ripetere il flusso grafico completo del wizard con API integrate. Grafiche locali inline fino a 2 MB, storage definitivo e controlli media da completare. Limiti di prova, gestione rifiuti lato amministrazione, eventi e pagamenti da completare. Nessuna spesa, nessun rilascio o merge su main.

## Codex · ADV-06 in corso
Ramo feat/adv-06-tracking da 2c9ef26. Riservati supabase/adv/006, local/adv, src/features/adDelivery, src/routes/Vehicle.jsx, src/features/advertising/services/databaseAdvertising.js e docs/adv/tracking.md. Claude gestisce separatamente ADV-07.

## Codex · ADV-06 · Implementazione locale

Ramo feat/adv-06-tracking. Migrazioni 006_tracking e 007_operators applicate solo in locale. 17 tabelle protette. Collegati SponsoredSlot, eventi vetrina e Vehicle. Report, moderazione, anomalie, ripartizione Google e registro operazioni disponibili tramite advReports. [Contratto per Claude ADV-07](docs/adv/tracking.md).

Build riuscita con avviso bundle. Superati 27 test unitari e 5 suite SQL locali con rollback, inclusi permessi, scadenza, duplicati e invarianza degli importi. Restano verifica browser integrata con ADV-07 e consuntivo di spesa. Nessuna spesa reale, merge su main o pubblicazione.
Controlli aggiuntivi su visita assente e cambio rapido di scheda auto. Build ripetuta.
## 2 gennaio 2027 · Claude · ADV-07 dashboard completato

Stato: completato sul ramo feat/adv-07-dashboard (da 2c9ef26, feat/adv-04-05-integrazione), worktree separato ../nolo-adv-07. Commit intermedi 07A dashboard noleggiatore, 07B Super Admin e moderazione, 07C controllo economico e Google Ads, 07D contabilità, anomalie e registro. Nessun merge su main, nessun deploy. STEP 08 non iniziato.

- Consegnato, noleggiatore: /noleggia/adv (4 KPI con variazione e suggerimenti), /noleggia/adv/statistiche (filtri, periodi, andamento, dispositivi, località, orari, classifica veicoli, tabella campagne, CSV), /noleggia/adv/campagna/:id/statistiche, /noleggia/adv/pagamenti. Metriche non calcolabili mostrate con "—"; i clic sui pulsanti di contatto sono "contatti", mai prenotazioni. Nessun documento fiscale generato.
- Consegnato, "MoviQ Advertising" in /admin/adv: panoramica economica, commerciale e traffico; moderazione con anteprima desktop e mobile, APPROVA / RICHIEDI MODIFICHE / RIFIUTA con 9 motivazioni; campagne con azioni confermate e operatore registrato; inserzionisti con segmenti e CSV; territori con mappa e quote ereditate (Comune > Provincia > Regione > Globale); centro Google Ads con stop globale e di zona, tetti e soglie (nessun collegamento); contabilità con incongruenze evidenziate e CSV; configurazione economica con versioni non retroattive e simulatore con scenari separati; anomalie con presa in carico, risoluzione con nota e riapertura; registro con filtri, paginazione e CSV.
- Ruoli: Admin e Super Admin distinti. L'Admin non riceve dati economici (filtro server richiesto, più stripEconomic lato client), le sezioni economiche e il registro gli sono negati e il tentativo è registrato.
- File nuovi: src/features/advertising/analytics/, admin/, charts/, reports/, preview/dashboard/ (solo anteprima), tests/analytics.test.mjs, admin.test.mjs, dashboard.e2e.mjs, admin.e2e.mjs, docs/adv/dashboard-data-contract.md, 33 screenshot docs/adv/screenshots/adv-07-*.png.
- File ADV-04 estesi (dentro la feature): hooks/useCampaignWizard.js (preset), pages/CampaignWizard.jsx (?auto=ID), pages/AdvHome.jsx (schede e panoramica), preview/mockPlaces.js (export PLACE_DATA). Dettagli in docs/adv/dashboard-data-contract.md §7.
- File riservati non toccati: src/App.jsx, src/components/HostSidebar.jsx, src/routes/Listing.jsx, src/routes/admin/AdminLayout.jsx, src/features/adDelivery/, services/databaseAdvertising.js, src/lib/supabase.js, supabase/, local/, scripts/, Docker, configurazioni di produzione, rotazione, database e logica economica.
- Simulato (solo anteprima, fuori dalla build): statistiche e pagamenti del noleggiatore, 33 inserzionisti immaginari, ruolo pubblicitario, moderazione, contabilità con incongruenze dimostrative, anomalie, registro, configurazione, quote territoriali, Google Ads. Reali in sola lettura: sessione Supabase locale, host e auto pubblicate.
- Per Codex: API di §3 (noleggiatore) e §4 (admin) del contratto, tabella dei ruoli pubblicitari (proposta adv.operators), calcolo dei flag di riconciliazione sul server, registro scritto nella stessa transazione delle azioni, rotte in App.jsx, voce "Pubblicità" in AdminLayout. Dettagli in docs/adv/dashboard-data-contract.md §6.
- Verifiche: 39/39 test unitari (node --test src/features/advertising/tests/*.test.mjs); 55/55 verifiche e2e desktop e mobile (node src/features/advertising/tests/dashboard.e2e.mjs), senza scritture sul database, senza richieste esterne, senza errori in console; build Vite riuscita (avviso dimensione bundle preesistente), nessuna stringa dei mock nel dist.
- Ambiente: anteprima http://127.0.0.1:5180 (node src/features/advertising/preview/dashboard/serve.mjs, Node 22), Supabase locale moviq-dev in sola lettura. Porte 5175–5179 non toccate.

## Codex · Integrazione ADV-06 e ADV-07 in corso

Ramo feat/adv-06-07-integrazione, uniti e47bd51 e 44d9446. Migrazione 008_dashboard_roles applicata al solo DB locale. Ruoli ADV espliciti con verifica profiles.is_admin, default admin senza privilegi economici. adv_access restituisce il ruolo della sessione. Dashboard economica, regole Google e report globale riservati a superadmin. Rotte e menu montati solo in locale. Build e 55 test unitari passati, suite SQL tracking con rollback superata.

Le nuove pagine restano nello stato scollegato finché non vengono configurati gli adapter. Da fare report noleggiatore, API operative Admin separate dalle economiche, riconciliazione, audit dei rifiuti e test browser integrati. Nessun deploy o modifica a main.

## Codex · ADV-07 · Dashboard integrata parzialmente

Ramo feat/adv-06-07-integrazione. Applicate in locale 009_dashboard e 010_actions. Collegati dashboardApi.js e reportRows.js tramite App.jsx per Supabase locale sulla 56321. Anteprima http://127.0.0.1:5181/noleggia/adv/statistiche. Nessun deploy o modifica a main.

- Noleggiatore · statistiche e confronto tra periodi, filtri, cronologia moderazione senza note interne, pagamenti registrati. Costi non consuntivati null. Nessuna geolocalizzazione del visitatore.
- Admin · panoramica, campagne, inserzionisti, moderazione e anomalie. Test SQL su replay, permessi, cronologia. Liste operative e registro su 366 giorni. Gli alert provengono dal rilevamento degli ultimi 90 giorni.
- Super Admin · movimenti da ordini e ripartizioni, controlli parziali, registro azioni riuscite. Restano impegni e spese Google, riconciliazione completa, accessi negati, configurazione, simulazioni e quote territoriali. Nessun collegamento al provider.
- Build riuscita con avviso bundle. Passati 56 test unitari, cinque suite SQL e lettura HTTP autenticata AutoLuca. Admin locale senza ruolo ADV persistente. Test dei ruoli in transazione annullata. Chromium bloccato da macOS, nel browser integrato verificata la pagina protetta prima del login. Restano collaudo autenticato desktop e mobile e verifica delle schermate con dati popolati.

## ADV-08 · Proposta per Claude

Preparato [brief guide e video](docs/adv/adv-08-guide.md) dalla base 5cbfa15. Lavorazione non avviata. ADV-07 resta a Codex.

## 2 gennaio 2027 · Claude · ADV-08 guide e video in corso

Stato: in corso. Ramo feat/adv-08-guide da 300db1f (feat/adv-06-07-integrazione, brief docs/adv/adv-08-guide.md), worktree separato ../nolo-adv-08. Responsabile Claude. Sottofasi con commit intermedi: 08A centro guide, 08B prime operazioni, 08C pubblicità, 08D video.

- Attività: centro guide per i noleggiatori (/noleggia/guide e /noleggia/guide/:slug, consultabile anche senza accesso), guide illustrate con schermate locali e due video dimostrativi con sottotitoli e trascrizioni.
- File: src/features/advGuides/, public/adv-guides/, docs/adv/adv-08*, docs/adv/screenshots/adv-08-*. In MOVIQ.md solo questa voce.
- Non tocco: src/App.jsx, menu condivisi, ADV-07, database, pagamenti, Google Ads, integrazione finale, supabase/, local/ (solo lettura di local/client.mjs), scripts/.
- Dati: nessuna scrittura su Supabase. L'anteprima passa da un proxy locale: letture dal Supabase moviq-dev, scritture simulate in memoria con dati fittizi. Servizi esterni (foto, indirizzi, mappa) sostituiti da risposte locali solo nell'anteprima.
- Ambiente: anteprima http://127.0.0.1:5182, Node 22. Porte 5175–5181 non toccate.
- 08A fatto: centro guide con ricerca (sinonimi, senza accenti), categorie, percorso «Da dove iniziare», stato vuoto con suggerimenti; 14 guide in 4 categorie (Iniziare, Auto e prezzi, La tua vetrina, Pubblicità) con prerequisiti, passaggi, risultato verificabile, problemi frequenti e pulsante verso l'azione. Istruzioni di montaggio e incongruenze trovate in docs/adv/adv-08-integrazione.md. Avvio anteprima: `node src/features/advGuides/preview/serve.mjs`.

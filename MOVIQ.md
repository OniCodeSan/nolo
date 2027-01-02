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

## 2 gennaio 2027 · Claude · ADV-02 vetrina in corso

Stato: in corso. Ramo feat/adv-02-vetrina da a10ca62 (docs/moviq-coordinamento), worktree separato. Responsabile Claude.

- Attività: vetrina pubblica /autonoleggio/{slug}, catalogo della flotta con filtri, sezione backoffice "La mia vetrina", SEO e punti di aggancio ADV (solo eventi, nessun addebito).
- File nuovi, tutti isolati: src/features/storefront/ (components, pages, services, preview, tests), docs/adv/storefront-data-contract.md, docs/adv/screenshots/.
- File modificati: solo MOVIQ.md.
- Non tocco: src/App.jsx, Listing.jsx, HostLayout.jsx, AdminLayout.jsx, Vehicle.jsx, supabase/, local/ (uso solo in lettura local/client.mjs), Docker, i18n condivisi, configurazioni di produzione.
- Rotte e menu: documentati nel contratto per l'integrazione di Codex.
- Ambiente: Supabase Docker moviq-dev in sola lettura dal frontend di anteprima su http://127.0.0.1:5176. Il frontend sulla 5175 resta com'è.
- Campi della vetrina mancanti nello schema: simulati da un adapter locale nel browser dell'anteprima.
- Impatto sui dati: nessuna scrittura sul database locale né su quello di produzione. Nessun deploy.

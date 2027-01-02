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

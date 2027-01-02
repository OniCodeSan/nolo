# ADV-03 · Database di sviluppo

Eseguire dalla radice con Supabase MoviQ locale già avviato. Gli script usano solo il loopback sulla porta 56322, verificano le fixture MoviQ e ignorano gli URL applicativi. Per installazioni con password locale personalizzata usare MOVIQ_LOCAL_DB_PASSWORD solo nella shell.

```sh
npm ci --prefix local/adv --ignore-scripts
node local/adv/apply.mjs
npm test --prefix local/adv
node --test docs/adv/budget.test.mjs
```

Dopo una ricreazione del database rieseguire apply.mjs. L'avvio ordinario non richiama lo script. La migrazione 001 è transazionale e registrata con digest. La seconda esecuzione verifica la versione e le protezioni. Non modificare la 001 dopo averla applicata. Le evoluzioni richiedono una migrazione successiva. Nessun reset automatico.

## Superficie disponibile

- Schema privato adv, 10 tabelle funzionali più versions, RLS attiva senza policy aperte. Accesso host solo tramite my_campaigns(), filtrato per proprietario e senza ripartizione. set_policy richiede una concessione attiva in operators. Nessun operatore o valore predefinito creato.
- Le funzioni SQL non sono esposte come endpoint HTTP. Le future API dovranno trasferire l'identità autenticata senza accettare il ruolo dal browser. record_paid, refresh_pool e reserve rimangono riservate al backend. Nessuna chiave di servizio nel frontend.
- Ordini saldati simulati, una revisione per acquisto. Rate in punti base, giorni commerciali di Roma, importi in centesimi. La ripartizione è congelata in orders. I centesimi residui vanno ai primi giorni. Ledger in sola aggiunta. Deduplicazione e lock per pagamento, campagna e impegno territoriale.
- Il fondo giornaliero somma solo campagne attive. Se la spesa non è confermata, reserve rifiuta nuovi impegni. Un impegno non causa spesa esterna. Il worker futuro dovrà gestire scadenze, importi riconciliati, rilascio degli impegni e sospensione remota.

## Test e limiti

Il test crea uno schema temporaneo con due aziende fittizie, usa due connessioni PostgreSQL e identità demo locali. La seconda identità rappresenta un proprietario solo nella fixture. Le tabelle applicative reali restano invariate. Verifica proiezioni separate, proprietà dei veicoli, ruolo economico distinto, tentativi duplicati, immutabilità, ripartizione, limite giornaliero e pausa. Per accesso diretto negato verifica i privilegi di catalogo. Non testa PostgREST o la UI.

Prossimi interventi: API bozze e moderazione, vincoli completi delle creatività e ciclo di vita, autorizzazioni per ruoli host, conferma firmata dei pagamenti, annullamenti e storni, report Google e riconciliazione. Nessuna attivazione commerciale finché queste parti non sono verificate.

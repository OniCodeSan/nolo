# MoviQ ADV · Piano di sviluppo

Obiettivo: un noleggiatore può pubblicare la flotta gratuitamente, scegliere cosa promuovere nella propria zona e capire quanto ha speso per ottenere visibilità e contatti. Una parte del budget finanzia campagne Google Ads per MoviQ.

**Stato iniziale** · ADV-01 completato come specifica. [Architettura, contratti ed esempi](docs/adv/README.md). ADV-02 integrato su feat/adv-integrazione con persistenza locale. [ADV-03 database locale](docs/adv/database.md) implementato e testato, integrazione API successiva. Assegnazioni proposte, da confermare nel registro prima di lavorare. Usare il ramo di coordinamento aggiornato come base. Un ramo per attività, ad esempio `feat/adv-02-vetrina`. Test su http://127.0.0.1:5175 con dati demo. Nessun servizio esterno attivo durante le prove.

## Sequenza e responsabilità

| ID | Attività | Proposta | Dipende da | Verifica per chiudere |
|---|---|---|---|---|
| ADV-01 | Regole commerciali e contratto dati | Codex | — | Esempi condivisi di campagna, annuncio, evento e movimento economico. Documentati stati, errori, importi, quota Google e casi limite. |
| ADV-02 | Vetrina pubblica personalizzabile del noleggiatore | Claude | 01 | Logo, copertina, descrizione, sedi, flotta pubblicata e contatti su mobile e desktop. Nessun dato riservato. Il titolare modifica solo la propria pagina. |
| ADV-03 | Database, permessi e budget di prova | Codex | 01 | Due aziende demo indipendenti. Nessuna lettura o scrittura incrociata. Saldo riconciliato anche con richieste concorrenti e duplicate. |
| ADV-04 | Creazione e gestione campagne | Claude | 01 per prototipo, 02 e 03 per integrazione | Si salva, riapre e mette in pausa una campagna con grafica, singolo veicolo o più veicoli. Anteprima, destinazione, area, date, durata e budget giornaliero verificati. |
| ADV-05 | Rotazione ponderata e annunci nei risultati | Codex | 03 e 04 | Due noleggiatori competono nella stessa zona. Si mostra solo un annuncio pertinente e finanziato, etichettato “Sponsorizzato”. Nessuna campagna valida lascia intatti i risultati organici. |
| ADV-06 | Misurazione ed erogazione simulata | Codex | 05 | Impression, clic, WhatsApp e telefono distinti. Nessun evento modifica il prezzo. Alla scadenza si ferma la pubblicazione. |
| ADV-07 | Dashboard noleggiatore e amministrazione | Claude | 01 per prototipo, 06 per dati | Il titolare vede le proprie campagne, spesa, residuo, CTR, CPC e clic di contatto. L’admin verifica i movimenti, modera le grafiche e sospende le campagne. |
| ADV-08 | Pagamento anticipato di prova | Codex | 03 e 06 | Test separati dagli abbonamenti. Conferma server, pagamento registrato una sola volta, rimborso, errore e ripetizione del webhook verificati in ambiente di test. |
| ADV-09 | Collegamento Google Ads | Codex | 06, 07 e 08 | Simulata una campagna MoviQ per zona con quota aggregata. Riconciliati importi destinati, impegnati, spesi e residui. Nessuna spesa reale. |
| ADV-10 | Guide, video e collaudo pilota | Claude per guide, Codex per test | 02 e 04 per bozze, 07–09 per chiusura | Tutorial di iscrizione, caricamento flotta, prima campagna e lettura dei risultati. Collaudo dei tre ruoli e verifica del percorso gratuito. |

## Prima dimostrazione locale

Dopo ADV-07, simulare due noleggiatori nella stessa città con budget giornalieri di 6 € e 4 €. A parità di idoneità, verificare su 1.000 opportunità una distribuzione vicina a 60/40. Verificare che un clic su WhatsApp e dieci aperture non cambino il prezzo. Mettere in pausa il primo e simulare la scadenza del secondo. Fuori zona o senza annunci idonei mantenere i risultati organici. Ripetere con una grafica che porta alla vetrina.

## ADV-01 · Modello concordato

- Pagamento anticipato per il periodo di sponsorizzazione. Totale = giorni acquistati × budget giornaliero. Durata, località, formato, destinazione e totale visibili prima della conferma.
- Rotazione interna ponderata sul budget giornaliero tra campagne pertinenti, distribuita durante la giornata. Nessuna offerta CPC. Le quote sono indicative, senza garanzia di volumi. La flotta con più veicoli non moltiplica il peso della campagna.
- Impression, aperture, visite alla vetrina, clic su WhatsApp e telefono sono metriche. Nessun addebito per evento. I clic di contatto non provano conversazioni o noleggi. CPC medio calcolato a fini statistici, non disponibile con zero clic.

## Quota Google Ads · Priorità di progetto

Il Super Admin imposta la percentuale del budget destinata ad acquisire traffico per MoviQ. Aggregare le quote per area e periodo, con destinazione alle pagine locali pertinenti. Mostrare al noleggiatore che la promozione Google riguarda il portale e non garantisce un annuncio Google individuale.

### Regole tecniche proposte per il prototipo

1. Configurazione globale con data di efficacia, autore e storico. Salvare la versione e la percentuale applicata al pagamento. Le modifiche successive valgono solo per nuovi acquisti. Solo il Super Admin può cambiarle.
2. Importi in centesimi. Calcolare la quota Google una volta sul totale, arrotondare al centesimo e assegnare la differenza alla quota interna. Ripartire i centesimi residui senza duplicarli. Calendario Europe/Rome.
3. Per area e giorno sommare le quote delle sole campagne pagate e attive. Evitare doppi conteggi per zone sovrapposte. Tenere separati budget riservato, impegni ancora aperti, spesa verificata e residuo libero. Senza fondi disponibili bloccare nuovi impegni.
4. Nel pannello Super Admin mostrare per area stanziamento, spesa effettiva, residuo, traffico acquisito e clic di contatto. Prevedere sospensione manuale, soglie di allerta e riconciliazione. Se manca un dato di spesa, indicarlo come in attesa.
5. Simulare prima di collegare Google. Nessun invio o pagamento reale. Testare variazione percentuale a campagna attiva, pausa, fine periodo, duplicazione dei dati di spesa, budget insufficiente e quote 0% e 100%.

### Esempio di collaudo, non un listino

Napoli, 15 giorni × 5 € = 75 €. Con quota ipotetica del 40%, 30 € riservati a Google e 45 € per la promozione interna. Se Google registra 24 € di spesa e non restano impegni aperti, il residuo è 6 €. Una successiva modifica al 25% non altera questo acquisto.

### Decisioni aperte prima della vendita

Percentuale iniziale (ipotesi 40–50% al lancio), eventuali eccezioni territoriali, soglie minime, pause, criteri di compensazione per scarsa visibilità, rimborsi e trattamento delle quote Google inutilizzate. Nessuna riduzione automatica per crescita organica senza regole approvate.

## Confini tecnici e passaggio tra collaboratori

- Codex presidia SQL, autorizzazioni, servizi, conteggi, rotazione, integrazioni e inserimento in src/routes/Listing.jsx. La scelta e gli addebiti avvengono lato server. Integra anche le rotte e i menu comuni in un unico passaggio concordato.
- Claude prepara componenti e pagine isolate con esempi condivisi, poi collega i servizi. Per la vetrina usare solo campi pubblici. Per i contatti riutilizzare il comportamento di src/routes/Vehicle.jsx evitando conteggi doppi.
- Prima della demo controllare i testi ancora legati alla prova di 30 giorni. L’accesso gratuito deve restare possibile senza acquisto di credito.
- Le funzioni server esterne e i webhook non sono attivi nella base locale. Prima di ADV-08 e ADV-09 predisporre modalità test, segreti fuori da Git, limiti e interruttore di arresto. Prima di qualsiasi rilascio verificare migrazioni su copia isolata, ripristino, tracciamento, autorizzazioni e approvazione esplicita di Mariano.

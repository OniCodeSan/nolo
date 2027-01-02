# MoviQ ADV · Piano di sviluppo

Obiettivo: un noleggiatore può pubblicare la flotta gratuitamente, scegliere cosa promuovere nella propria zona e capire quanto ha speso per ottenere visibilità e contatti. Una parte del budget finanzia campagne Google Ads per MoviQ.

**Stato iniziale** · Piano pronto. Tutti gli step sono da fare. Assegnazioni proposte, da confermare nel registro prima di lavorare. Usare il ramo di coordinamento aggiornato come base. Un ramo per attività, ad esempio `feat/adv-02-vetrina`. Test su http://127.0.0.1:5175 con dati demo. Nessun servizio esterno attivo durante le prove.

## Sequenza e responsabilità

| ID | Attività | Proposta | Dipende da | Verifica per chiudere |
|---|---|---|---|---|
| ADV-01 | Regole commerciali e contratto dati | Codex | — | Esempi condivisi di campagna, annuncio, evento e movimento economico. Documentati stati, errori, importi, quota Google e casi limite. |
| ADV-02 | Vetrina pubblica personalizzabile del noleggiatore | Claude | 01 | Logo, copertina, descrizione, sedi, flotta pubblicata e contatti su mobile e desktop. Nessun dato riservato. Il titolare modifica solo la propria pagina. |
| ADV-03 | Database, permessi e budget di prova | Codex | 01 | Due aziende demo indipendenti. Nessuna lettura o scrittura incrociata. Saldo riconciliato anche con richieste concorrenti e duplicate. |
| ADV-04 | Creazione e gestione campagne | Claude | 01 per prototipo, 02 e 03 per integrazione | Si salva, riapre e mette in pausa una campagna con grafica, singolo veicolo o più veicoli. Anteprima, destinazione, area, date, offerta e budget verificati. |
| ADV-05 | Asta e annunci nei risultati | Codex | 03 e 04 | Due noleggiatori competono nella stessa zona. Vince solo un annuncio pertinente e finanziato, etichettato “Sponsorizzato”. Nessuna campagna valida lascia intatti i risultati organici. |
| ADV-06 | Misurazione e addebiti simulati | Codex | 05 | Impression, clic, WhatsApp e telefono distinti. Un evento duplicato non genera un secondo addebito. A budget esaurito si ferma la pubblicazione. |
| ADV-07 | Dashboard noleggiatore e amministrazione | Claude | 01 per prototipo, 06 per dati | Il titolare vede le proprie campagne, spesa, residuo, CTR, CPC e clic di contatto. L’admin verifica i movimenti, modera le grafiche e sospende le campagne. |
| ADV-08 | Ricariche e pagamenti di prova | Codex | 03 e 06 | Test separati dagli abbonamenti. Conferma server, accredito unico, rimborso, errore e ripetizione del webhook verificati in ambiente di test. |
| ADV-09 | Collegamento Google Ads | Codex | 06, 07 e 08 | Simulata una campagna MoviQ per zona con quota aggregata. Riconciliati importi destinati, impegnati, spesi e residui. Nessuna spesa reale. |
| ADV-10 | Guide, video e collaudo pilota | Claude per guide, Codex per test | 02 e 04 per bozze, 07–09 per chiusura | Tutorial di iscrizione, caricamento flotta, prima campagna e lettura dei risultati. Collaudo dei tre ruoli e verifica del percorso gratuito. |

## Prima dimostrazione locale

Dopo ADV-07, usare due autonoleggi demo nella stessa città. Creare un annuncio per un’auto e uno per una flotta. Cercare da cliente, aprire il vincitore e verificare la variazione del saldo. Mettere in pausa il vincitore e ripetere la ricerca. Poi esaurire il credito del secondo. Fuori zona o senza budget devono restare disponibili gli annunci gratuiti. Ripetere con una grafica che porta alla vetrina.

## Decisioni da prendere in ADV-01

Le seguenti ipotesi servono al prototipo. Non costituiscono un listino.

- Primo spazio nei risultati di ricerca, geografia riferita alla località cercata. Partire da città e raggio. Rispettare date e filtri. Se la località è incerta, nessun addebito.
- Asta al primo prezzo per clic valido sull’annuncio. Offerta più alta tra gli idonei, rotazione a parità. Una sola candidatura per noleggiatore e spazio. Escludere anteprime, autoclic e duplicati. Concordare durata della finestra di deduplicazione.
- Distinguere il clic che apre l’annuncio dal clic su WhatsApp o telefono. Questi ultimi indicano intenzione di contatto, senza confermare conversazioni o noleggi.
- Budget totale e limite giornaliero in centesimi, calendario Europe/Rome. Stabilire soglie, durata, gestione residui, rimborsi e criterio per distribuire la quota Google tra aree.
- Esempio esclusivamente dimostrativo: su 100 € di credito, con quota Google ipotetica del 20%, 80 € finanziano i clic interni e 20 € sono riservati a Google. Dopo 10 clic validi a 0,40 €, la spesa interna è 4 €, restano 76 € interni e 20 € riservati. La quota riservata non è spesa effettiva. Mai sottrarla due volte.
- Mostrare la ripartizione prima della conferma. Decidere come trattare l’eventuale quota Google non utilizzata. Nessun importo reale finché le condizioni non sono approvate.

## Confini tecnici e passaggio tra collaboratori

- Codex presidia SQL, autorizzazioni, servizi, conteggi, asta, integrazioni e inserimento in src/routes/Listing.jsx. La scelta e gli addebiti avvengono lato server. Integra anche le rotte e i menu comuni in un unico passaggio concordato.
- Claude prepara componenti e pagine isolate con esempi condivisi, poi collega i servizi. Per la vetrina usare solo campi pubblici. Per i contatti riutilizzare il comportamento di src/routes/Vehicle.jsx evitando conteggi doppi.
- Prima della demo controllare i testi ancora legati alla prova di 30 giorni. L’accesso gratuito deve restare possibile senza acquisto di credito.
- Le funzioni server esterne e i webhook non sono attivi nella base locale. Prima di ADV-08 e ADV-09 predisporre modalità test, segreti fuori da Git, limiti e interruttore di arresto. Prima di qualsiasi rilascio verificare migrazioni su copia isolata, ripristino, tracciamento, autorizzazioni e approvazione esplicita di Mariano.

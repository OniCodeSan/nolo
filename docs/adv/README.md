# MoviQ ADV · Architettura v1

Decisione ADV-01. Estendere React e Supabase esistenti. Il frontend acquista un periodo, il server distribuisce la visibilità. La quota per Google è interna. Questa specifica e il simulatore offline precedono le migrazioni ADV-03. Nessun endpoint è già disponibile.

## Dal pagamento alla visibilità

```mermaid
flowchart TD
  H["Pannello noleggiatore"] --> C["Bozza e preventivo"]
  C --> M["Moderazione"]
  M --> P["Pagamento verificato dal server"]
  P --> L["Ordine e ripartizione immutabile"]
  L --> D["Quote giornaliere"]
  D --> R["Rotazione nei risultati"]
  D --> G["Fondo Google per zona"]
  G --> W["Processo Google Ads"]
  W --> T["Pagina locale MoviQ"]
  W --> A["Riconciliazione spesa"]
  R --> E["Eventi statistici"]
  E --> H
  A --> S["Super Admin"]
  S --> V["Nuova versione percentuali"]
  V --> C
```

- **Noleggiatore** · In /noleggia/adv sceglie veicolo, flotta, grafica o brand, destinazione MoviQ, area e periodo. Vede prezzo totale, durata e risultati. Testo proposto prima del pagamento: «La promozione include la visibilità su MoviQ e contribuisce alle campagne Google Ads condivise nella zona scelta. Gli annunci Google portano alla pagina locale di MoviQ.»
- **Admin** · Modera grafiche e sospende annunci con motivazione. Il ruolo corrente is_admin non conferisce automaticamente poteri economici.
- **Super Admin** · In /admin/adv gestisce percentuali, blocco globale o territoriale, plafond, spesa e anomalie. Concessione esplicita lato server, registrata e revocabile. Nessun valore economico interno nei payload pubblici o host, nemmeno se nascosto dalla UI.
- **Cliente** · Vede il risultato etichettato e contatta direttamente il noleggiatore. Nessun acquisto ADV richiesto per comparire nei risultati organici.

## Dati PostgreSQL proposti

Tabelle nello schema privato adv, senza accesso diretto anonimo o autenticato. RLS attiva e funzioni con privilegi minimi, search_path fisso e autorizzazione esplicita. Controllare auth.uid() e hosts.owner_user_id su ogni operazione host. Identificatori di hosts e cars esistenti di tipo text, nuovi identificatori UUID. Centesimi EUR interi, percentuali in punti base (4000 = 40%), orari UTC e giorni commerciali Europe/Rome.

| Entità | Dati e vincoli principali |
|---|---|
| operators, audit | Utente, ruolo, revoca. Registro append-only di attore, azione, oggetto, motivo e istante. |
| areas, policies | Zona canonica, pagina locale, versione, google_bps tra 0 e 10000, efficacia, autore. Vincolo univoco su ambito e inizio. Precedenza zona, poi globale. Nessun valore implicito se manca la regola. |
| campaigns, creatives, campaign_cars | host_id, area_id, raggio, formato, destinazione, data iniziale, giorni, daily_cents, stato, revisione. Asset privato moderato. Coppia campagna/auto unica, verificare proprietà e pubblicazione. |
| orders, payments | Revisione acquistata, prezzo, periodo e politica congelati, stato, identificatore pagamento univoco. Un solo ordine saldato per revisione. Dati di ripartizione privati. |
| allocations | Una riga per ordine e giorno di servizio, zona unica, internal_cents + google_cents = daily_cents. Una pausa non cancella lo storico. |
| ledger | Movimenti append-only con chiave evento unica, ordine, conto origine e destinazione, importo positivo, data e riferimento a eventuale storno. Saldo per conto derivato. |
| area_days, google_jobs, spend_reports | Fondo univoco per area e giorno. Comando con chiave idempotente, stato e tentativi. Rendiconti per campagna esterna, giorno e versione, senza sommare due volte rilevazioni cumulative. |
| deliveries, events | Opportunità unica, annuncio servito, variante, zona, data e scadenza. Eventi con event_id unico riferito alla consegna. Niente testo dei messaggi o numeri telefonici. |
| outbox | Evento interno inserito nella transazione di origine. Worker con lease, retry limitato e coda anomalie. Nessuna chiamata a fornitori dentro una transazione SQL. |

## Contratto delle interfacce v1

Nomi logici dei servizi. React chiama un adapter condiviso, RPC per dati e transazioni, funzioni server per fornitori. Scritture con requestId e revisione attesa. Ripetere la stessa richiesta restituisce il risultato precedente. Riutilizzare la chiave con dati diversi genera CONFLICT. Identità e ruolo derivano dalla sessione.

| Operazione | Richiesta | Risultato |
|---|---|---|
| saveDraft | formato, carIds, creativeId, areaId, radiusKm, startDate, days, dailyCents, destination | campaignId, revision, status |
| quote | campaignId, revision | quoteId, totalCents, currency, startDate, endExclusive, expiresAt, sharedGoogle |
| checkout | quoteId | orderId, checkoutUrl. Prezzo ricalcolato sul server. |
| changeStatus | campaignId, revision, action, reason | status, effectiveAt |
| serve | searchId, slot, opportunityId | deliveryId, label, publicCreative, destination oppure nessun annuncio |
| track | eventId, deliveryId, kind | accepted. Nessun movimento contabile. |
| hostReport | campaignId, dateFrom, dateTo | totale pagato, giorni, impression, aperture, visite vetrina, clic WhatsApp e telefono, CTR e CPC statistico |
| setPolicy | areaId facoltativo, googleBps, effectiveAt, reason | policyId, version. Solo Super Admin. |
| areaReport | areaId, dateFrom, dateTo | riserva, impegni aperti, spesa verificata, residuo, aggiornamento, anomalie. Solo Super Admin. |

Esempio per il prototipo UI, identificatori simbolici. Le prime quattro righe rappresentano oggetti distinti. L'ultima è riservata al server.

```json
{
  "draft": {"format":"fleet","carIds":["demo-1","demo-2"],"areaId":"NA","radiusKm":30,"startDate":"2027-02-01","days":15,"dailyCents":500,"destination":"store"},
  "quote": {"quoteId":"q1","totalCents":7500,"currency":"EUR","startDate":"2027-02-01","endExclusive":"2027-02-16","expiresAt":"2027-01-31T12:15:00Z","sharedGoogle":true},
  "ad": {"deliveryId":"d1","label":"Sponsorizzato","publicCreative":{"format":"fleet","title":"AutoLuca"},"destination":"/autonoleggio/autoluca"},
  "event": {"eventId":"e1","deliveryId":"d1","kind":"whatsapp_click"},
  "ledgerEntry": {"key":"o1:google","orderId":"o1","from":"paid","to":"google_reserved","cents":3000}
}
```

Errori comuni: INVALID_INPUT (validazione), FORBIDDEN (ruolo), NOT_FOUND (oggetto non visibile), CONFLICT (revisione), QUOTE_EXPIRED (nuovo preventivo), NO_POLICY (acquisto sospeso), PROVIDER_PENDING (verifica in corso, mai ripetere alla cieca).

## Stati, transazioni e casi limite

1. **Campagna** · draft → review → approved → scheduled → active → ended. Da review si può tornare in draft con motivo. Da active si può passare a paused e rientrare solo nel periodo valido. Suspended esclude dalla rotazione fino a revisione. Annullamento prima del pagamento. Dopo il pagamento modifiche economiche richiedono un nuovo ordine. Pause e rimborsi non generano estensioni automatiche finché manca una regola commerciale.
2. **Ordine** · pending → paid oppure failed o expired. Un ritorno dal checkout non attiva la campagna. Solo conferma verificata lato server con importo e valuta attesi. Bloccare la riga ordine, deduplicare evento e pagamento, registrare in un’unica transazione quote, movimenti e attivazione programmata. Pagamenti tardivi o doppi vanno in revisione. Storni espliciti per rimborsi parziali o totali.
3. **Rotazione** · Selezionare per zona cercata, filtri, disponibilità e periodo. Una sola candidatura per host e spazio. Peso host pari alla somma dei budget giornalieri idonei, poi selezione proporzionale della sua campagna e rotazione dei veicoli compatibili. Mai moltiplicare il peso per il numero dei mezzi. Se manca un candidato, una località attendibile o il servizio ADV, mostrare la lista organica senza spazi vuoti. Riutilizzare la decisione sulla stessa opportunità.
4. **Metriche** · CTR = aperture / impression. CPC statistico = valore dei giorni erogati / aperture. Con divisore zero mostrare un trattino. Separare aperture, visite vetrina e clic di contatto, escludere anteprime e duplicati. Nessun evento tocca il prezzo.
5. **Google** · 75 € al 40% riservano 30 € esterni e 45 € interni. Una sola zona contabile per campagna anche se il raggio ne intercetta altre. Le aree sommano le quote attive del giorno. Riservare ogni impegno sotto blocco del fondo, senza superare il residuo. Calcolare il residuo sottraendo spesa verificata e soli impegni ancora aperti. Se il dato manca o è obsoleto, sospendere nuovi impegni e segnalare. Se la spesa supera la riserva, registrare il disavanzo e bloccare l’area senza addebiti automatici ai noleggiatori. Stop manuale prioritario. Nessuna redistribuzione tra territori senza regola approvata.
6. **Guasti** · Dopo timeout del fornitore verificare lo stato remoto prima di ripetere. Un job di riconciliazione confronta ordini, quote, movimenti e rendiconti. Le differenze restano visibili al Super Admin. La sospensione del worker non garantisce da sola l’arresto di campagne esterne già attive. Prevedere comando di pausa e riscontro remoto.

## Consegna a Claude e verifiche successive

Claude può iniziare ADV-02 su ramo dedicato con vetrina, stati vuoti e componenti isolati. Per ADV-04 usare i dati pubblici dell'esempio. Codex integra rotte e menu e sviluppa ADV-03. Non modificare la configurazione Supabase condivisa in parallelo.

Eseguire dalla radice `node --test docs/adv/budget.test.mjs`. I test sono simulazioni aritmetiche in memoria. Prima del rilascio servono prove di transazioni concorrenti, RLS tra due aziende, falsi privilegi admin, webhook duplicati, cambio ora, rimborsi e indisponibilità dei fornitori. Percentuali, minimi, compensazioni e uso dei residui restano da approvare. Nessuna connessione reale prevista in ADV-01.

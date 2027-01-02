# ADV-06 · Collegamento dashboard ADV-07

Importare advReports da src/features/advertising/services/databaseAdvertising.js. Chiamate asincrone, errori AdvError. Date YYYY-MM-DD inclusive, Europe/Rome, massimo 366 giorni.

- report(hostId, dal, al, campaignId = null) richiede titolarità. Solo gli operatori possono passare null come hostId per il report globale.
- totals contiene impressions, clicks, visits (vetrina), whatsapp, phone, contacts (somma dei due canali), ctrPercent (null senza impression). I contatti misurano clic, senza conferma di messaggi, chiamate o prenotazioni.
- rows contiene campaignId, hostId, areaId, format, device, carId opzionale, day, hour, kind e count. Sommare count per kind. Ricalcolare il CTR sui totali filtrati. L'area è quella della campagna.
- schedule contiene campaignId, day, scheduledCents. Mostrare come budget programmato. La spesa effettiva e il costo per risultato consuntivo non sono disponibili qui.

## Solo operatori abilitati in adv.operators

- dashboard(dal, al) restituisce reviewQueue e policies correnti e storiche, orders per data di pagamento, funds per giorno di servizio e audit per data operazione. Campi esatti in supabase/adv/007_operators.sql. Non trasferire questi dati nel pannello host.
- moderate(campaignId, revision, action, reason) accetta approve, reject, request_changes, suspend, restore. Motivo obbligatorio fino a 500 caratteri. Usare revision della coda e ricaricare dopo ogni modifica o CONFLICT. Richiedere modifiche usa il flusso di rifiuto con motivazione e azione distinta nel registro.
- policy(areaId oppure null per globale, puntiBase, decorrenza ISO con fuso, motivo) crea una regola per ordini futuri. 4000 vale 40%. Nessuna trasmissione a Google.
- anomalies(giorni = 7) da 1 a 90. repeated_click segnala almeno tre ripetizioni, no_impressions segnala campagne in corso dal secondo giorno senza impression nel periodo. Verificare anche la copertura del consenso.

## Misurazione

Con consenso analytics, adv_deliver assegna deliveryId. Senza consenso si usa adv_serve senza misurazione. Impression al 50% per un secondo in scheda visibile o sul primo clic. Il client mantiene in memoria l'ultimo clic nella stessa scheda, senza passare il token in URL. Revoca o ricaricamento interrompono l'attribuzione. Finestra server di 30 minuti dalla consegna. Eventi successivi al clic limitati al noleggiatore e ai veicoli inclusi. Un evento per tipo e consegna, salvo vehicle_click e vehicle_view distinti per auto. Tipi ulteriori impression, click, storefront_view, whatsapp_click, phone_click, share.

Gli autoclic autenticati sono esclusi. La deduplica non identifica utenti anonimi tra consegne diverse. Nessun addebito per evento. Prima del rilascio verificare in browser il percorso completo con consenso, revoca e campagne locali di prova.

Verifica locale dalla radice con node local/adv/apply.mjs e node local/adv/tracking.test.mjs. Le migrazioni restano installate, i dati di test vengono annullati.

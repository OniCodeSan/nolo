# ADV-05 · Contratto locale per ADV-04

Base f3ce602, ramo feat/adv-05-rotazione. RPC Supabase nel database locale MoviQ. Non collegare la produzione. Per una nuova installazione dopo il bootstrap locale eseguire dalla radice:

```sh
npm ci --prefix local/adv --ignore-scripts
node local/adv/apply.mjs
node local/adv/areas.mjs
node local/adv/rotation.test.mjs
```

## Wizard

Chiamare con sessione del titolare. h è hosts.id. I dati restituiti non includono la percentuale Google. Controllare sempre error prima di usare data.

```js
const h = 'autoluca'
const cid = crypto.randomUUID()
const areas = await supabase.rpc('adv_areas')
const v = {
  name:'Sesto in auto', format:'fleet', areaId:'MI-SESTO', radiusKm:10,
  startDate:'2027-06-01', days:7, dailyCents:500, carIds:['polo','c3'],
  destination:'store', title:'Scopri la flotta', description:'', cta:'Vedi le auto'
}
const saved = await supabase.rpc('adv_save',{h,cid,r:0,v})
if (saved.error) throw saved.error
const r = saved.data.revision
const submitted = await supabase.rpc('adv_action',{h,cid,r,action:'submit'})
const campaigns = await supabase.rpc('adv_list',{h})
```

- Usare una data valida non trascorsa in Europe/Rome. Per creare, r=0, UUID nuovo. Per modificare, r è la revisione restituita. Una revisione obsoleta produce CONFLICT, ricaricare l’elenco. La stessa UUID non crea due campagne. Importi in centesimi. Totale calcolato sul server. Limiti tecnici 1–366 giorni e raggio 1–100 km. Minimi commerciali da definire.
- adv_save richiede una bozza completa. Conservare i passaggi parziali nel wizard. Formati vehicle (una sola auto), fleet (almeno due), brand (nessuna selezione), display (title e imageUrl Cloudinary). Ordinamento tramite carIds. Destinazioni store o vehicle, quest’ultima richiede una sola auto. Nessun URL di destinazione libero. CTA previste dal brief con apostrofo tipografico.
- adv_action accetta submit, delete (solo draft), pause e resume (periodo in corso). Restituisce lo stato. Approvazione via adv.review_campaign riservata al server. Un ordine verificato e le quote giornaliere sono necessari per la pubblicazione. Non esiste un pulsante di pagamento reale in ADV-05.
- Il catalogo iniziale locale contiene Milano, Sesto San Giovanni, Napoli, Roma e Firenze. I codici sono identificativi locali. Comuni aggiuntivi, regioni, province e geocodifica completa richiedono un catalogo dedicato.

## Ricerca

Lo slot in Listing usa adv_serve con UUID opportunità, luogo cercato, coordinate e ID filtrati. Coordinate valide hanno precedenza, altrimenti serve una corrispondenza testuale esatta del comune. Intervallo date [ritiro, riconsegna) a giorni interi, escluse le prenotazioni confermate sovrapposte. Le date non cambiano l’elenco organico. Se manca il servizio o il risultato, lo slot resta vuoto.

Ogni campagna idonea occupa un intervallo proporzionale al budget giornaliero. Una flotta ha un intervallo solo. A candidati invariati la medesima opportunità produce la stessa scelta. Il numero di ricerche è una simulazione, non un conteggio di impression. Nessun addebito per clic. Stato programmato attivo calcolato per data senza cron. Le nuove prenotazioni del fondo verificano anche le campagne programmate nel periodo. Non è previsto un aggiornamento retroattivo del fondo dopo una pausa.

Flag locale automatico sulla 56321. Fuori dal locale il componente resta disattivato salvo VITE_ADV_ENABLED=1. Non attivarlo prima di completare moderazione, test pubblici, protezione antispam, registrazione server delle consegne e adapter del wizard. La card provvisoria in src/features/adDelivery va sostituita con i componenti ADV-04. Il test usa una transazione con rollback, quindi non lascia campagne pubblicate.

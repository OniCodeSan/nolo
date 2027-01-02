// Contenuto delle guide per i noleggiatori (ADV-08).
//
// Regole di scrittura:
// - italiano semplice, frasi brevi, una azione per frase;
// - i nomi di pulsanti e campi sono scritti **in grassetto**, esattamente
//   come compaiono nell'interfaccia (verificati sull'anteprima locale);
// - ogni guida ha: prerequisiti, passaggi, risultato verificabile,
//   problemi frequenti e collegamento all'azione giusta;
// - le immagini (image.name) sono schermate catturate dall'interfaccia reale
//   con dati dimostrativi: vedi tools/capture.mjs.
// - Pubblicità: nessuna promessa su posizionamenti, volumi o risultati,
//   nessuna quota interna o costo riservato, pagamenti e Google Ads non attivi.

export const CATEGORIES = [
  { id: 'inizia', label: 'Iniziare', description: 'Iscrizione, profilo e verifica dell’azienda', icon: 'user' },
  { id: 'auto', label: 'Auto e prezzi', description: 'Pubblica le auto con foto, prezzi e punto di ritiro', icon: 'car' },
  { id: 'vetrina', label: 'La tua vetrina', description: 'La pagina pubblica del tuo autonoleggio', icon: 'home' },
  { id: 'pubblicita', label: 'Pubblicità', description: 'Sponsorizzazioni: come funzionano e come si creano', icon: 'sparkle' },
];

const ADV_DEMO = 'Le sponsorizzazioni sono in prova. Puoi preparare la campagna, salvarla in bozza e inviarla in revisione. **Il pagamento online non è ancora attivo** e nessun importo viene addebitato. Google Ads non fa parte di MoviQ Pubblicità.';

export const GUIDES = [
  // ─── Iniziare ───────────────────────────────────────────────────────────
  {
    slug: 'iscrizione',
    category: 'inizia',
    title: 'Iscriviti come noleggiatore',
    summary: 'Crea il tuo account noleggiatore con email e password e dai un nome alla tua attività. Bastano due minuti.',
    minutes: 2,
    public: true,
    keywords: ['registrazione', 'registrarsi', 'account', 'nuovo account', 'creare account', 'email', 'password', 'accesso'],
    prerequisites: [
      'Un indirizzo **email** che controlli (non serve che sia aziendale).',
      'Una **password** di almeno 8 caratteri.',
      'Il **nome** con cui i clienti conoscono il tuo autonoleggio e la **città** principale.',
    ],
    steps: [
      {
        title: 'Apri l’area noleggiatori',
        text: ['Vai su **moviq.it/noleggia**. Se non hai ancora fatto l’accesso vedi la pagina **Area noleggiatori**.', 'Premi **Accedi come noleggiatore**.'],
        image: { name: 'iscrizione-1', alt: 'Pagina Area noleggiatori con il pulsante Accedi come noleggiatore' },
      },
      {
        title: 'Passa alla registrazione',
        text: 'Nella finestra che si apre, in basso, premi **Registrati come noleggiatore**. Il titolo diventa **Diventa noleggiatore**.',
        image: { name: 'iscrizione-2', alt: 'Finestra di accesso con il collegamento Registrati come noleggiatore', narrow: true },
      },
      {
        title: 'Scrivi email e password',
        text: 'Inserisci **Email** e **Password** (minimo 8 caratteri), poi premi **Crea account noleggiatore**.',
        tip: 'Usa una password che non usi su altri siti. Se la dimentichi potrai reimpostarla con **Password dimenticata?**.',
        image: { name: 'iscrizione-3', alt: 'Finestra Diventa noleggiatore con i campi email e password compilati', narrow: true },
      },
      {
        title: 'Dai un nome alla tua attività',
        text: ['Compare la pagina **Diventa noleggiatore**. Scrivi il **Nome attività** (per esempio «Rossi Rent») e la **Città principale**.', 'Premi **Crea account noleggiatore**.'],
        tip: 'Il nome attività è quello che vedranno i clienti. Potrai cambiarlo dopo da **Profilo aziendale**.',
        image: { name: 'iscrizione-4', alt: 'Pagina Diventa noleggiatore con nome attività e città principale' },
      },
      {
        title: 'Guarda la tua dashboard',
        text: 'Compare il messaggio **Account noleggiatore creato!** e si apre la **Dashboard**. In alto trovi il riquadro per la verifica dell’azienda e l’elenco **Cose da fare**.',
        image: { name: 'iscrizione-5', alt: 'Dashboard del nuovo noleggiatore con il riquadro di verifica e le cose da fare' },
      },
    ],
    result: 'Vedi la **Dashboard** con il nome della tua attività e l’etichetta **Account non verificato**. È normale: il prossimo passo è la verifica dell’azienda.',
    errors: [
      { problem: 'Il pulsante **Crea account noleggiatore** non fa nulla', solution: 'Controlla che l’email sia scritta bene e che la password abbia almeno 8 caratteri. Il messaggio di errore compare sotto i campi.' },
      { problem: 'L’email risulta già registrata', solution: 'Hai già un account con quella email. Premi **Accedi**, inserisci la password oppure usa **Password dimenticata?** per riceverne una nuova.' },
      { problem: 'Ho fatto l’accesso ma vedo «Sei loggato con un account cliente»', solution: 'Quella email è usata per un account cliente. Premi **Esci e cambia account** e registrati come noleggiatore con un’email diversa.' },
    ],
    action: { label: 'Vai all’area noleggiatori', to: '/noleggia?accedi=noleggiatore', lead: 'Pronto? Apri la registrazione.' },
    related: ['profilo', 'verifica-azienda'],
  },
  {
    slug: 'profilo',
    category: 'inizia',
    title: 'Completa il profilo aziendale',
    summary: 'Contatti, termini del noleggio e modalità di pagamento che accetti: sono le informazioni che il cliente legge prima di prenotare.',
    minutes: 4,
    keywords: ['profilo', 'anagrafica', 'contatti', 'telefono', 'whatsapp', 'termini', 'condizioni', 'pagamenti accettati', 'contanti', 'carta'],
    prerequisites: ['Hai fatto l’accesso come noleggiatore.', 'Tieni a portata di mano i **termini del noleggio** che usi già (età minima, chilometri, carburante, ecc.).'],
    steps: [
      {
        title: 'Apri il profilo',
        text: 'Nel menu a sinistra premi **Profilo aziendale**. Da smartphone apri prima il menu con il pulsante in alto a sinistra.',
        image: { name: 'profilo-1', alt: 'Pagina Profilo aziendale con la sezione Anagrafica' },
      },
      {
        title: 'Controlla l’anagrafica',
        text: 'Verifica **Nome attività** e **Città**. Aggiungi **Email contatto**, **Telefono** e **WhatsApp** se vuoi essere contattato anche così, e una breve **Descrizione**.',
      },
      {
        title: 'Scrivi i termini del noleggio',
        text: 'Nella sezione **Termini e condizioni del noleggio** scrivi le regole principali con parole semplici: età minima, patente, chilometri inclusi, carburante, cosa succede in caso di ritardo.',
        image: { name: 'profilo-2', alt: 'Sezioni Termini e condizioni del noleggio e Modalità di pagamento accettate' },
      },
      {
        title: 'Scegli come ti pagano i clienti',
        text: 'In **Modalità di pagamento accettate** seleziona almeno una voce (per esempio carte, contanti o bonifico).',
      },
      {
        title: 'Salva',
        text: 'Premi **Salva modifiche** in fondo alla pagina.',
      },
    ],
    result: 'Dopo il salvataggio, nella **Dashboard** le voci sui termini e sulle modalità di pagamento in **Cose da fare** risultano completate.',
    errors: [
      { problem: 'Compare «Seleziona almeno una modalità di pagamento.»', solution: 'Scegli almeno una voce in **Modalità di pagamento accettate** e premi di nuovo **Salva modifiche**.' },
      { problem: 'Ho chiuso la pagina senza salvare', solution: 'Le modifiche non salvate si perdono. Riapri **Profilo aziendale**, inserisci di nuovo i dati e premi **Salva modifiche**.' },
    ],
    action: { label: 'Apri il profilo aziendale', to: '/noleggia/profilo' },
    related: ['verifica-azienda', 'vetrina'],
  },
  {
    slug: 'verifica-azienda',
    category: 'inizia',
    title: 'Verifica la tua azienda',
    summary: 'Invia i dati della tua azienda e dell’assicurazione. MoviQ li controlla e attiva la pubblicazione delle auto.',
    minutes: 5,
    keywords: ['verifica', 'kyc', 'partita iva', 'p.iva', 'ateco', 'assicurazione', 'rc', 'polizza', 'sede legale', 'documenti', 'approvazione', 'account non verificato'],
    prerequisites: [
      '**Ragione sociale** e **Partita IVA** (11 cifre) della tua azienda.',
      'Il **codice ATECO** dell’attività di noleggio.',
      'L’indirizzo della **sede legale** con CAP e provincia.',
      'I dati della **polizza RC** sulla flotta: compagnia, numero e scadenza.',
    ],
    steps: [
      {
        title: 'Avvia la verifica',
        text: 'Nella **Dashboard** premi **Completa verifica**. In alternativa scegli **Verifica account** nel menu.',
        image: { name: 'verifica-1', alt: 'Riquadro Completa la verifica per pubblicare i tuoi veicoli con il pulsante Completa verifica' },
      },
      {
        title: 'Dati aziendali',
        text: ['Compila **Ragione sociale**, **Partita IVA** e **Codice ATECO** (scegli dall’elenco). Codice fiscale e numero REA sono facoltativi.', 'Premi **Avanti**.'],
        tip: 'Se il pulsante **Avanti** resta grigio, manca un campo obbligatorio oppure la Partita IVA non ha 11 cifre.',
        image: { name: 'verifica-2', alt: 'Primo passo della verifica: dati aziendali compilati' },
      },
      {
        title: 'Sede legale',
        text: 'Inserisci **Indirizzo**, **Città**, **CAP** (5 cifre) e **Provincia**. Premi **Avanti**.',
      },
      {
        title: 'Assicurazione RC',
        text: 'Spunta la dichiarazione sulla polizza RC e scrivi **Compagnia**, **Numero polizza** e **Scadenza**. Premi **Avanti**.',
        image: { name: 'verifica-3', alt: 'Passo Assicurazione RC con dichiarazione e dati della polizza' },
      },
      {
        title: 'Controlla e invia',
        text: 'Nel riepilogo controlla i dati e premi **Invia per la verifica**. Compare il messaggio **Verifica inviata. Ti contattiamo entro 48h.**',
        image: { name: 'verifica-4', alt: 'Riepilogo della verifica con il pulsante Invia per la verifica' },
      },
    ],
    result: 'In **Verifica account** vedi lo stato **Verifica in corso**. Quando MoviQ ha controllato i dati lo stato diventa **Account verificato** e puoi pubblicare le auto.',
    errors: [
      { problem: 'Lo stato è **Da correggere**', solution: 'Apri **Verifica account**: trovi il motivo indicato da MoviQ. Correggi i dati e invia di nuovo.' },
      { problem: 'Non trovo il mio codice ATECO nell’elenco', solution: 'L’elenco contiene i codici del noleggio e del commercio di autoveicoli. Se il tuo è diverso, scrivici dalla pagina **Contatti** prima di inviare.' },
      { problem: 'Non riesco a salvare un’auto mentre la verifica è in corso', solution: 'Alcune operazioni sulle auto si sbloccano solo con **Account verificato**. Intanto completa il profilo aziendale e prepara foto e prezzi.' },
    ],
    action: { label: 'Apri la verifica', to: '/noleggia/verifica' },
    related: ['profilo', 'prima-auto'],
  },

  // ─── Auto e prezzi ─────────────────────────────────────────────────────
  {
    slug: 'prima-auto',
    category: 'auto',
    title: 'Pubblica la tua prima auto',
    summary: 'Dal modello al punto di ritiro: tutto quello che serve perché l’auto compaia nei risultati di MoviQ.',
    minutes: 6,
    keywords: ['auto', 'veicolo', 'aggiungere auto', 'nuovo veicolo', 'pubblicare', 'flotta', 'marchio', 'modello', 'bozza', 'ritiro', 'mappa', 'pin'],
    prerequisites: [
      'Il tuo account è **verificato**.',
      'Almeno **una foto** dell’auto (meglio 4 o 5).',
      'Il **prezzo giornaliero** e l’**indirizzo di ritiro**.',
    ],
    steps: [
      {
        title: 'Apri «I miei veicoli»',
        text: 'Nel menu premi **I miei veicoli**, poi **Nuovo veicolo**. Se non hai ancora auto premi **Aggiungi un veicolo**.',
        image: { name: 'prima-auto-1', alt: 'Pagina I miei veicoli vuota con il pulsante Aggiungi un veicolo' },
      },
      {
        title: 'Scegli marchio e modello',
        text: 'In **Identificazione** scrivi le prime lettere del **Marchio** e scegli dall’elenco, poi fai lo stesso con il **Modello**. Seleziona la **Categoria**.',
        tip: 'La **Targa** è visibile solo a te: serve a riconoscere l’auto.',
        image: { name: 'prima-auto-2', alt: 'Sezione Identificazione con marchio, modello e categoria' },
      },
      {
        title: 'Dettagli tecnici',
        text: 'Scegli **Carburante**, **Cambio** e numero di **Posti**: sono obbligatori. Gli altri campi sono facoltativi ma aiutano il cliente a scegliere.',
      },
      {
        title: 'Aggiungi le foto',
        text: 'In **Foto del veicolo** premi **Trascina o clicca per caricare** e scegli le immagini. Vedi la guida sulle foto per i consigli.',
        image: { name: 'prima-auto-3', alt: 'Riquadro Foto del veicolo con tre foto caricate' },
      },
      {
        title: 'Inserisci il prezzo',
        text: 'In **Prezzi** scrivi il **Giornaliero (€)**. Vedi la guida sui prezzi per settimanale, mensile e cauzione.',
      },
      {
        title: 'Indica dove si ritira l’auto',
        text: ['In **Ritiro** scrivi via e città nell’**Indirizzo di ritiro** e scegli il suggerimento giusto.', 'Controlla il pin sulla mappa: quando vedi **✓ posizione confermata** è a posto.'],
        tip: 'Il pin è obbligatorio per pubblicare. Se è nel punto sbagliato, spostalo sulla mappa.',
        image: { name: 'prima-auto-4', alt: 'Sezione Ritiro con indirizzo scelto e pin sulla mappa' },
      },
      {
        title: 'Pubblica',
        text: 'Premi **Pubblica veicolo**. Se non sei pronto premi **Salva bozza**: l’auto resta visibile solo a te.',
        image: { name: 'prima-auto-5', alt: 'Pulsanti Salva bozza e Pubblica veicolo in alto nel modulo' },
      },
    ],
    result: 'Compare il messaggio **Veicolo pubblicato** e l’auto è nell’elenco **I miei veicoli** come pubblicata. Se hai pubblicato la vetrina, la trovi anche lì insieme alle altre auto.',
    errors: [
      { problem: 'Il pulsante **Pubblica veicolo** è grigio', solution: 'Manca qualcosa di obbligatorio: marchio, modello, prezzo giornaliero, carburante, cambio, posti, indirizzo di ritiro con pin oppure almeno una foto.' },
      { problem: 'Compare «Compila i campi obbligatori — Mancano: …»', solution: 'Il riquadro elenca esattamente cosa manca. Compila quei campi e riprova.' },
      { problem: 'Non trovo il mio modello nell’elenco', solution: 'Scrivi solo le prime lettere (per esempio «pol» per Polo). Se non c’è proprio, scegli il modello più vicino e scrivi la versione nel campo **Motorizzazione**.' },
      { problem: 'L’auto è pubblicata ma voglio toglierla', solution: 'Apri l’auto da **I miei veicoli** e premi **Metti fuori catalogo**. Potrai ripubblicarla quando vuoi.' },
    ],
    action: { label: 'Aggiungi un veicolo', to: '/noleggia/veicoli/nuovo' },
    related: ['foto', 'prezzi'],
  },
  {
    slug: 'prezzi',
    category: 'auto',
    title: 'Imposta prezzi e cauzione',
    summary: 'Prezzo giornaliero, tariffe per noleggi lunghi e cauzione: cosa scrivere in ogni campo.',
    minutes: 3,
    keywords: ['prezzo', 'prezzi', 'tariffa', 'tariffe', 'giornaliero', 'settimanale', 'mensile', 'cauzione', 'deposito', 'euro', 'costo'],
    prerequisites: ['Hai aperto un’auto in **I miei veicoli** oppure ne stai aggiungendo una nuova.'],
    steps: [
      {
        title: 'Trova la sezione Prezzi',
        text: 'Nel modulo dell’auto la sezione **Prezzi** è nella colonna a destra (da smartphone più in basso, dopo le foto).',
        image: { name: 'prezzi-1', alt: 'Sezione Prezzi con giornaliero, settimanale, mensile e cauzione' },
      },
      {
        title: 'Prezzo giornaliero',
        text: 'Scrivi in **Giornaliero (€)** quanto costa un giorno di noleggio, solo il numero. È l’unico prezzo obbligatorio ed è quello mostrato nei risultati.',
      },
      {
        title: 'Settimanale e mensile',
        text: '**Settimanale (€)** e **Mensile (€)** sono facoltativi. Compilali solo se offri una tariffa dedicata ai noleggi lunghi; il mensile vale per noleggi di 30 giorni o più.',
      },
      {
        title: 'Cauzione',
        text: 'In **Cauzione (€)** indica la somma che trattieni al ritiro e restituisci alla riconsegna. Scrivi **0** se non chiedi cauzione.',
      },
      {
        title: 'Salva',
        text: 'Premi **Pubblica veicolo** (o **Aggiorna & pubblica** se l’auto è già online). Con **Salva bozza** le modifiche restano visibili solo a te.',
      },
    ],
    result: 'In **I miei veicoli** e nella scheda pubblica dell’auto il prezzo al giorno corrisponde a quello che hai scritto in **Giornaliero (€)**.',
    errors: [
      { problem: 'Ho scritto «45 €» e il campo non lo accetta', solution: 'Scrivi solo il numero, senza simbolo dell’euro: per esempio **45**.' },
      { problem: 'Ho cambiato il prezzo ma online vedo ancora il vecchio', solution: 'Probabilmente hai premuto **Salva bozza**. Riapri l’auto e premi **Aggiorna & pubblica**.' },
    ],
    action: { label: 'Apri i tuoi veicoli', to: '/noleggia/veicoli' },
    related: ['prima-auto', 'foto'],
  },
  {
    slug: 'foto',
    category: 'auto',
    title: 'Carica foto che convincono',
    summary: 'Quante foto caricare, in che ordine e come farle bene anche con lo smartphone.',
    minutes: 3,
    keywords: ['foto', 'fotografie', 'immagini', 'caricare foto', 'upload', 'copertina', 'illustrazione', 'fallback'],
    prerequisites: ['Da 4 a 10 foto dell’auto (JPG o PNG, massimo 10 MB ciascuna).', 'Hai aperto il modulo dell’auto.'],
    steps: [
      {
        title: 'Scatta le foto giuste',
        text: 'Fotografa l’auto pulita, in orizzontale e con buona luce: davanti di tre quarti, lato, dietro, interni e bagagliaio. Evita targhe leggibili e persone.',
      },
      {
        title: 'Caricale',
        text: 'In **Foto del veicolo** premi **Trascina o clicca per caricare** oppure trascina le foto nel riquadro. Puoi caricarne fino a 10.',
        image: { name: 'foto-1', alt: 'Riquadro Foto del veicolo con le foto caricate e la prima come copertina' },
      },
      {
        title: 'Metti per prima la foto migliore',
        text: 'La prima foto ha l’etichetta **Copertina** ed è quella mostrata nei risultati. Per cambiare l’ordine trascina una miniatura al primo posto.',
      },
      {
        title: 'Se non hai ancora le foto',
        text: 'In **Fallback illustrato** scegli forma (**Compatta**, **Berlina**, **SUV**) e tono: MoviQ mostra un’illustrazione finché non carichi le foto. Per pubblicare serve comunque almeno una foto.',
      },
    ],
    result: 'Le miniature compaiono nel riquadro **Foto del veicolo** e, dopo la pubblicazione, la prima foto è quella che vedi nella scheda dell’auto.',
    errors: [
      { problem: 'Compare «File troppo grande (max 10 MB).»', solution: 'Riduci la foto prima di caricarla: dallo smartphone basta inviarla a te stesso o scegliere una dimensione più piccola.' },
      { problem: 'Compare «Solo immagini sono permesse.»', solution: 'Hai scelto un file che non è una foto, per esempio un PDF. Scegli un file JPG o PNG.' },
      { problem: 'Ho caricato una foto sbagliata', solution: 'Premi la **×** sulla miniatura (**Rimuovi foto**) e salva di nuovo l’auto.' },
    ],
    action: { label: 'Apri i tuoi veicoli', to: '/noleggia/veicoli' },
    related: ['prima-auto', 'prezzi'],
  },

  // ─── Vetrina ───────────────────────────────────────────────────────────
  {
    slug: 'vetrina',
    category: 'vetrina',
    title: 'Personalizza la tua vetrina',
    summary: 'La vetrina è la pagina pubblica del tuo autonoleggio: logo, presentazione, contatti, sedi e orari, auto in evidenza.',
    minutes: 6,
    keywords: ['vetrina', 'pagina', 'logo', 'copertina', 'presentazione', 'orari', 'sedi', 'sede', 'contatti', 'in evidenza', 'personalizzare'],
    prerequisites: ['Hai fatto l’accesso come noleggiatore.', 'Il **logo** e una **foto di copertina** (facoltativi ma consigliati).', 'Gli **orari** di apertura di ogni sede.'],
    steps: [
      {
        title: 'Apri «La mia vetrina»',
        text: 'Nel menu premi **La mia vetrina**. In alto vedi lo stato (**Non ancora pubblicata**) e quante sezioni hai completato, per esempio **1 di 6 completati**.',
        image: { name: 'vetrina-1', alt: 'Editor La mia vetrina con lo stato e la lista delle sezioni da completare' },
      },
      {
        title: 'Logo e copertina',
        text: 'Nella sezione **1 Logo e copertina** premi **Carica** e scegli le immagini.',
      },
      {
        title: 'Presentazione',
        text: 'Scrivi una **Frase di presentazione** breve (per esempio «Auto pulite e consegna in stazione») e una **Descrizione** con ciò che ti distingue.',
        image: { name: 'vetrina-2', alt: 'Sezione Presentazione compilata' },
      },
      {
        title: 'Contatti pubblici',
        text: 'Inserisci **WhatsApp** e **Telefono**. Attiva **Mostra anche un’email** solo se vuoi ricevere richieste anche per email.',
      },
      {
        title: 'Sedi e orari',
        text: 'Premi **Aggiungi sede**, scrivi l’indirizzo e imposta gli orari. Con **Copia il lunedì sugli altri feriali** fai prima.',
        image: { name: 'vetrina-3', alt: 'Sezione Sedi e orari con una sede e gli orari della settimana' },
      },
      {
        title: 'Auto in evidenza',
        text: 'In **5 Auto in evidenza** scegli le auto da mostrare per prime.',
      },
      {
        title: 'Guarda l’anteprima e salva',
        text: 'A destra vedi l’anteprima: usa **Desktop** e **Smartphone** per controllare entrambe le versioni. Premi **Salva bozza** per conservare il lavoro.',
        image: { name: 'vetrina-4', alt: 'Anteprima della vetrina in versione smartphone' },
      },
    ],
    result: 'Lo stato in alto diventa **Modifiche non pubblicate** e il contatore delle sezioni completate sale. La vetrina non è ancora visibile ai clienti finché non la pubblichi.',
    errors: [
      { problem: 'Ho salvato ma i clienti non vedono le modifiche', solution: '**Salva bozza** conserva il lavoro solo per te. Per renderlo visibile premi **Pubblica** (vedi la guida successiva).' },
      { problem: 'Compare un avviso di modifiche fatte da un’altra parte', solution: 'La vetrina è stata salvata da un’altra finestra o da un altro dispositivo. Ricarica la pagina e ripeti l’ultima modifica.' },
    ],
    action: { label: 'Apri la mia vetrina', to: '/noleggia/vetrina' },
    related: ['pubblica-vetrina', 'profilo'],
  },
  {
    slug: 'pubblica-vetrina',
    category: 'vetrina',
    title: 'Pubblica la vetrina',
    summary: 'Scegli l’indirizzo della tua pagina, pubblicala e controlla come la vedono i clienti.',
    minutes: 2,
    keywords: ['pubblicare vetrina', 'indirizzo', 'url', 'link', 'slug', 'online', 'vedi pubblica', 'condividere'],
    prerequisites: ['Hai completato almeno presentazione e contatti della vetrina.', 'Hai salvato la bozza.'],
    steps: [
      {
        title: 'Scegli l’indirizzo',
        text: 'In **Indirizzo della vetrina** scrivi il nome da usare dopo **moviq.it/autonoleggio/**. Se accanto compare **Libero** puoi usarlo.',
        tip: 'Usa il nome della tua attività, senza spazi: per esempio «rossi-rent».',
        image: { name: 'pubblica-vetrina-1', alt: 'Campo Indirizzo della vetrina con l’indicazione Libero' },
      },
      {
        title: 'Pubblica',
        text: 'Premi **Pubblica** in alto. Lo stato diventa **Pubblicata**.',
        image: { name: 'pubblica-vetrina-2', alt: 'Stato Pubblicata con i pulsanti Pubblica e Vedi pubblica' },
      },
      {
        title: 'Controlla la pagina pubblica',
        text: 'Premi **Vedi pubblica**: si apre la vetrina come la vedono i clienti. Copia l’indirizzo e condividilo su WhatsApp, social o biglietti da visita.',
        image: { name: 'pubblica-vetrina-3', alt: 'Vetrina pubblica del noleggiatore dimostrativo' },
      },
    ],
    result: 'L’indirizzo **moviq.it/autonoleggio/** seguito dal tuo nome apre la tua vetrina con logo, presentazione, contatti e auto.',
    errors: [
      { problem: 'L’indirizzo scelto non è libero', solution: 'È già usato da un altro noleggiatore. Aggiungi la città, per esempio «rossi-rent-napoli».' },
      { problem: 'Ho modificato la vetrina dopo averla pubblicata', solution: 'Lo stato torna **Modifiche non pubblicate**. Premi di nuovo **Pubblica** per aggiornare la pagina pubblica.' },
    ],
    action: { label: 'Apri la mia vetrina', to: '/noleggia/vetrina' },
    related: ['vetrina', 'pubblicita-come-funziona'],
  },

  // ─── Pubblicità ────────────────────────────────────────────────────────
  {
    slug: 'pubblicita-come-funziona',
    category: 'pubblicita',
    title: 'Come funziona la pubblicità su MoviQ',
    summary: 'Compri visibilità per un periodo: scegli zona, durata e budget, e paghi una volta sola dopo l’approvazione.',
    minutes: 3,
    demo: ADV_DEMO,
    keywords: ['pubblicità', 'sponsorizzazione', 'sponsorizzare', 'promuovere', 'annunci', 'campagna', 'visibilità', 'costi', 'quanto costa', 'google ads'],
    prerequisites: ['Hai un account noleggiatore.', 'Per promuovere un’auto serve almeno un’auto pubblicata; per promuovere l’autonoleggio conviene aver pubblicato la vetrina.'],
    steps: [
      {
        title: 'Cosa compri',
        text: ['Una sponsorizzazione mette in evidenza le tue auto, la tua vetrina o una tua promozione a chi cerca un’auto nella **zona** che scegli, per il **periodo** che scegli.', 'Decidi tu un **budget giornaliero** e una **durata**: l’importo complessivo è fisso e si paga una volta sola.'],
        image: { name: 'pubblicita-1', alt: 'Pagina Pubblicità senza campagne con il pulsante per crearne una' },
      },
      {
        title: 'Cosa non paghi',
        text: 'Non ci sono costi aggiuntivi per clic, telefonate o messaggi WhatsApp. La tua flotta resta comunque visibile gratis nei risultati anche senza sponsorizzazioni.',
      },
      {
        title: 'Il percorso di una campagna',
        text: 'Prepari la campagna → la salvi in **Bozza** → la invii per l’approvazione (**In revisione**) → MoviQ la approva → paghi → la campagna è **Programmata** e poi **Attiva** fino alla fine del periodo.',
      },
      {
        title: 'Cosa non possiamo promettere',
        text: 'La sponsorizzazione aumenta la visibilità nella zona scelta, ma **non garantisce** una posizione precisa, un numero di visualizzazioni o di prenotazioni. I clic sui contatti indicano interesse, non prenotazioni confermate.',
      },
    ],
    result: 'Sai che cosa compri (visibilità in una zona per un periodo), quanto spendi al massimo (l’importo complessivo mostrato nel riepilogo) e quando paghi (dopo l’approvazione).',
    errors: [
      { problem: 'Non vedo la voce **Pubblicità** nel menu', solution: 'La funzione è in prova e potrebbe non essere ancora attiva per il tuo account.' },
      { problem: 'Posso collegare Google Ads?', solution: 'No. Le sponsorizzazioni MoviQ compaiono solo su MoviQ e non usano Google Ads.' },
      { problem: 'Quando mi viene addebitato l’importo?', solution: 'Solo dopo l’approvazione. Durante la prova **il pagamento online non è attivo**: vedrai «Il pagamento online sarà disponibile a breve.» e nessun importo viene addebitato.' },
    ],
    action: { label: 'Apri Pubblicità', to: '/noleggia/adv' },
    related: ['scegli-formato', 'prima-campagna'],
  },
  {
    slug: 'scegli-formato',
    category: 'pubblicita',
    title: 'Cosa promuovere: auto, più auto, autonoleggio o promozione',
    summary: 'Quattro formati per quattro obiettivi diversi. Ecco come scegliere quello giusto.',
    minutes: 3,
    demo: ADV_DEMO,
    keywords: ['formato', 'formati', 'singola auto', 'veicolo', 'più auto', 'flotta', 'autonoleggio', 'marchio', 'brand', 'promozione', 'grafica', 'banner', 'offerta'],
    prerequisites: ['Hai aperto **Pubblicità** e premuto per creare una nuova sponsorizzazione.'],
    steps: [
      {
        title: 'Una singola auto',
        text: 'Scegli **Una singola auto** quando vuoi spingere un modello preciso, per esempio l’auto più richiesta o una appena arrivata. L’annuncio porta alla pagina di quell’auto.',
        image: { name: 'formato-1', alt: 'Passo Cosa vuoi promuovere con i quattro formati' },
      },
      {
        title: 'Più auto',
        text: 'Scegli **Più auto** per mostrare una selezione della flotta, per esempio le citycar per il weekend. Servono almeno 2 auto pubblicate.',
      },
      {
        title: 'Il tuo autonoleggio',
        text: 'Scegli **Il tuo autonoleggio** per far conoscere la tua attività: l’annuncio porta alla tua vetrina. È il formato giusto se la vetrina è già pubblicata e curata.',
      },
      {
        title: 'Una promozione',
        text: 'Scegli **Una promozione** per un’offerta commerciale con una tua grafica (formato 3:2, come le foto delle auto). Nella grafica niente link o indirizzi web: l’annuncio porta solo a pagine MoviQ.',
      },
    ],
    result: 'Il formato scelto è evidenziato e in alto vedi il passo successivo, **Annuncio**. Puoi cambiare formato finché la campagna è in bozza.',
    errors: [
      { problem: 'Compare «Non hai ancora auto pubblicate»', solution: 'Per i formati con le auto serve almeno un’auto pubblicata. Intanto puoi promuovere il tuo autonoleggio o una promozione.' },
      { problem: 'Compare «Scegli almeno 2 auto.»', solution: 'Il formato **Più auto** richiede almeno due auto. Se ne hai una sola, usa **Una singola auto**.' },
    ],
    action: { label: 'Crea una sponsorizzazione', to: '/noleggia/adv/nuova' },
    related: ['pubblicita-come-funziona', 'prima-campagna'],
  },
  {
    slug: 'prima-campagna',
    category: 'pubblicita',
    title: 'Crea la tua prima campagna, passo per passo',
    summary: 'Esempio completo: una singola auto promossa a Napoli per 15 giorni, dalla bozza all’invio in revisione.',
    minutes: 7,
    demo: ADV_DEMO,
    keywords: ['campagna', 'prima campagna', 'creare campagna', 'nuova campagna', 'zona', 'raggio', 'comune', 'durata', 'budget', 'importo', 'anteprima', 'bozza', 'revisione', 'approvazione', 'invia'],
    prerequisites: ['Almeno un’auto pubblicata.', 'Sai in quale zona cercano i tuoi clienti e quanto vuoi investire al giorno.'],
    steps: [
      {
        title: 'Inizia una nuova sponsorizzazione',
        text: 'Apri **Pubblicità** dal menu e premi **Crea la prima sponsorizzazione** (o **Crea sponsorizzazione** se ne hai già).',
        image: { name: 'campagna-1', alt: 'Pagina Pubblicità con il pulsante Crea la prima sponsorizzazione' },
      },
      {
        title: 'Cosa promuovere',
        text: 'Scegli **Una singola auto** e premi **Continua**.',
      },
      {
        title: 'Prepara l’annuncio',
        text: ['Scegli l’auto in **Auto da promuovere**. Scrivi un **Titolo** breve (per esempio «Weekend in citycar») e, se vuoi, una **Descrizione breve**.', 'Scegli il **Testo del pulsante**, per esempio **Verifica disponibilità**. A destra vedi l’**Anteprima dell’annuncio**.'],
        tip: 'Niente link o numeri di telefono nel testo: i contatti sono già nella tua pagina MoviQ.',
        image: { name: 'campagna-2', alt: 'Passo Annuncio con titolo, pulsante e anteprima' },
      },
      {
        title: 'Scegli la zona',
        text: 'In **Cerca un comune** scrivi la città, per esempio **Napoli**, e scegli dall’elenco. Poi scegli il **Raggio di copertura**, per esempio 10 km.',
        image: { name: 'campagna-3', alt: 'Passo Zona con Napoli e raggio di copertura sulla mappa' },
      },
      {
        title: 'Budget e date',
        text: ['Scegli il **Budget giornaliero** e la **Durata**. Nell’esempio: 5 € al giorno per 15 giorni.', 'In **Quando iniziare** scegli **Appena approvata** oppure **Scegli le date**. Sotto vedi l’**Investimento complessivo**: nell’esempio 75 €, fisso per tutto il periodo.'],
        image: { name: 'campagna-4', alt: 'Passo Budget e date con budget giornaliero, durata e investimento complessivo' },
      },
      {
        title: 'Salva la bozza',
        text: 'In qualsiasi momento puoi premere **Salva bozza** e riprendere dopo: la trovi in **Pubblicità** sotto **Bozze**.',
      },
      {
        title: 'Controlla il riepilogo e invia',
        text: 'Nel **Riepilogo** controlla formato, annuncio, zona, periodo e importo. Premi **Invia per approvazione**.',
        image: { name: 'campagna-5', alt: 'Riepilogo della campagna con il pulsante Invia per approvazione' },
      },
    ],
    result: 'Compare **Campagna inviata per l’approvazione** e in **Pubblicità** la campagna è nel gruppo **In revisione**. Non hai pagato nulla: il pagamento arriva solo dopo l’approvazione.',
    errors: [
      { problem: 'Il pulsante **Continua** non va avanti', solution: 'Sotto il campo in rosso trovi cosa manca, per esempio «Scrivi un titolo.» o «Scegli il comune dove vuoi apparire.».' },
      { problem: 'Compare «Niente link o indirizzi web»', solution: 'Togli dal testo indirizzi web, email o link: l’annuncio porta solo alle tue pagine MoviQ.' },
      { problem: 'Compare «La data non può essere nel passato.»', solution: 'Scegli una data di inizio da domani in poi, oppure **Appena approvata**.' },
    ],
    action: { label: 'Crea una sponsorizzazione', to: '/noleggia/adv/nuova' },
    related: ['stati-campagna', 'correggere-campagna'],
  },
  {
    slug: 'correggere-campagna',
    category: 'pubblicita',
    title: 'Correggi una campagna',
    summary: 'Come modificare una bozza, correggere un annuncio non approvato o ripartire da una campagna conclusa.',
    minutes: 3,
    demo: ADV_DEMO,
    keywords: ['correggere', 'modificare', 'modifica bozza', 'non approvato', 'rifiutato', 'respinto', 'duplica', 'elimina', 'sponsorizza di nuovo'],
    prerequisites: ['Hai almeno una campagna in **Pubblicità**.'],
    steps: [
      {
        title: 'Apri la campagna',
        text: 'In **Pubblicità** premi sulla campagna per aprire il dettaglio.',
      },
      {
        title: 'Se è una bozza',
        text: 'Premi **Modifica bozza**, cambia quello che serve e premi **Salva bozza** o **Invia per approvazione**. Se non ti serve più, premi **Elimina bozza**.',
        image: { name: 'correggi-1', alt: 'Dettaglio di una bozza con Modifica bozza ed Elimina bozza' },
      },
      {
        title: 'Se l’annuncio non è stato approvato',
        text: 'Nel dettaglio compare **L’annuncio non è stato approvato** con il motivo. Premi **Correggi la bozza**, sistema il punto indicato e invia di nuovo.',
        image: { name: 'correggi-2', alt: 'Avviso L’annuncio non è stato approvato con il motivo e il pulsante Correggi la bozza' },
      },
      {
        title: 'Se la campagna è già approvata o attiva',
        text: 'Da questo momento **Questa campagna non si può più modificare**. Per cambiare qualcosa premi **Duplica**: ottieni una nuova bozza con gli stessi dati.',
      },
      {
        title: 'Se la campagna è terminata',
        text: 'Premi **Sponsorizza di nuovo** per preparare una nuova bozza uguale e scegliere un nuovo periodo.',
      },
    ],
    result: 'La campagna corretta torna **In revisione**, oppure trovi una nuova bozza in **Pubblicità** sotto **Bozze**.',
    errors: [
      { problem: 'Compare «Modifiche non salvate» uscendo dal modulo', solution: 'Premi **Continua a modificare** e poi **Salva bozza**, altrimenti le ultime modifiche si perdono.' },
      { problem: 'Non vedo il pulsante **Modifica bozza**', solution: 'La campagna non è più in bozza. Usa **Duplica** per crearne una nuova.' },
    ],
    action: { label: 'Apri Pubblicità', to: '/noleggia/adv' },
    related: ['stati-campagna', 'prima-campagna'],
  },
  {
    slug: 'stati-campagna',
    category: 'pubblicita',
    title: 'Gli stati della campagna',
    summary: 'Bozza, In revisione, Da pagare, Programmata, Attiva, In pausa, Sospesa, Terminata: cosa significano e cosa puoi fare.',
    minutes: 3,
    demo: ADV_DEMO,
    keywords: ['stato', 'stati', 'bozza', 'in revisione', 'approvata', 'da pagare', 'programmata', 'attiva', 'in pausa', 'pausa', 'sospesa', 'terminata', 'pagamento'],
    prerequisites: ['Hai almeno una campagna in **Pubblicità**.'],
    steps: [
      {
        title: 'Dove vedi lo stato',
        text: 'In **Pubblicità** le campagne sono divise in gruppi: **Approvate, da pagare**, **Attive**, **Programmate**, **In revisione**, **In pausa**, **Terminate**, **Bozze**.',
        image: { name: 'stati-1', alt: 'Pagina Pubblicità con le campagne divise per stato' },
      },
      {
        title: 'Bozza e In revisione',
        text: '**Bozza**: la stai preparando, la vedi solo tu. **In revisione**: l’hai inviata, MoviQ controlla che l’annuncio rispetti le regole.',
      },
      {
        title: 'Approvata, in attesa di pagamento',
        text: 'L’annuncio è approvato. Il passo successivo è il pagamento dell’importo complessivo. Durante la prova il pagamento online non è attivo.',
      },
      {
        title: 'Programmata e Attiva',
        text: '**Programmata**: pagata, parte il giorno indicato. **Attiva**: è in corso nella zona scelta fino alla fine del periodo.',
      },
      {
        title: 'In pausa, Sospesa, Terminata',
        text: '**In pausa**: l’hai fermata tu con **Metti in pausa**; premi **Riprendi** per continuare. **Sospesa**: fermata da MoviQ, trovi il motivo nel dettaglio. **Terminata**: il periodo acquistato è concluso.',
        tip: 'La pausa non allunga il periodo acquistato: la campagna termina comunque alla data di fine.',
      },
    ],
    result: 'Aprendo una campagna vedi lo stato in alto e, sotto, solo i pulsanti che puoi usare in quello stato.',
    errors: [
      { problem: 'La campagna è **Sospesa**', solution: 'Apri il dettaglio e leggi il motivo. Se non è chiaro scrivici dalla pagina **Contatti**.' },
      { problem: 'La campagna è approvata ma non riesco a pagare', solution: 'È normale durante la prova: vedrai «Il pagamento online sarà disponibile a breve.».' },
    ],
    action: { label: 'Apri Pubblicità', to: '/noleggia/adv' },
    related: ['correggere-campagna', 'leggere-risultati'],
  },
  {
    slug: 'leggere-risultati',
    category: 'pubblicita',
    title: 'Leggi i risultati',
    summary: 'Visualizzazioni, clic e contatti: cosa misurano e come usarli per decidere la prossima campagna.',
    minutes: 4,
    demo: ADV_DEMO + ' Nell’anteprima i numeri delle statistiche sono **dati simulati**.',
    keywords: ['risultati', 'statistiche', 'visualizzazioni', 'impression', 'clic', 'contatti', 'whatsapp', 'telefono', 'report', 'rendimento', 'costo per contatto', 'andamento'],
    prerequisites: ['Hai una campagna **Attiva** o **Terminata**. Le statistiche compaiono quando la campagna è attiva.'],
    steps: [
      {
        title: 'Apri le statistiche',
        text: 'In **Pubblicità** apri la scheda **Statistiche**, oppure apri una campagna e premi **Tutte le statistiche**.',
        image: { name: 'risultati-1', alt: 'Pagina Statistiche con visualizzazioni, clic e contatti del periodo' },
      },
      {
        title: 'Cosa significano i numeri',
        text: ['**Visualizzazioni**: quante volte l’annuncio è stato mostrato.', '**Clic**: quante volte qualcuno l’ha aperto.', '**Contatti**: quante volte qualcuno ha premuto telefono o WhatsApp dopo averlo visto.'],
      },
      {
        title: 'Un contatto non è una prenotazione',
        text: 'I clic sui contatti indicano interesse, **non certificano una prenotazione**. Le prenotazioni le trovi, come sempre, in **Prenotazioni** e **Richieste**.',
      },
      {
        title: 'Guarda l’andamento e le zone',
        text: 'Nel dettaglio della campagna trovi **Andamento della campagna**, **Dove cercavano** e **Dispositivi**. Ti aiutano a capire in quali giorni, località e orari l’annuncio è stato visto.',
        image: { name: 'risultati-2', alt: 'Grafico Andamento della campagna con visualizzazioni e clic per giorno' },
      },
      {
        title: 'Decidi il prossimo passo',
        text: 'Se una zona funziona, premi **Sponsorizza di nuovo** a fine periodo. Se i clic sono pochi, prova un titolo diverso o un’altra auto. Con **Scarica report** salvi i dati.',
      },
    ],
    result: 'Sai leggere visualizzazioni, clic e contatti della tua campagna e sai dove controllare le prenotazioni vere.',
    errors: [
      { problem: 'Vedo «Ancora nessuna statistica»', solution: 'La campagna non è ancora partita. I dati compaiono dal primo giorno in cui è **Attiva**.' },
      { problem: 'Cos’è il «Costo per contatto»?', solution: 'È solo una divisione: l’importo pagato per la campagna diviso per i contatti ricevuti. Non è un costo in più.' },
    ],
    action: { label: 'Apri le statistiche', to: '/noleggia/adv/statistiche' },
    related: ['stati-campagna', 'prima-campagna'],
  },
];

// Percorso consigliato a chi arriva per la prima volta.
export const START_HERE = ['iscrizione', 'verifica-azienda', 'prima-auto', 'vetrina'];

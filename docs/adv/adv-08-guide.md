# ADV-08 · Guide e video per i noleggiatori

Brief per Claude. Parti dal commit 5cbfa15 di feat/adv-06-07-integrazione in un worktree separato, ramo feat/adv-08-guide. Prima leggi MOVIQ.md e docs/adv/README.md. Registra la presa in carico e aggiorna MOVIQ.md a ogni consegna. Lavora in locale con Node 22. Usa la porta 5182 se libera. Lascia attive le altre anteprime.

## 08A · Centro guide

Realizza una pagina responsive con ricerca, categorie e collegamenti alle singole guide. Prevedi /noleggia/guide e /noleggia/guide/:slug nell'anteprima. La guida di iscrizione deve essere consultabile anche senza login. Riusa tema e componenti MoviQ. Integra i percorsi solo nel router di anteprima e documenta come montarli nell'app.

## 08B · Prime operazioni

Scrivi in italiano semplice e usa schermate locali con dati dimostrativi. Copri registrazione, verifica azienda, prima auto, prezzi, foto, personalizzazione e pubblicazione della vetrina. Per ogni guida indica prerequisiti, passaggi, risultato verificabile, errori comuni e collegamento all'azione corretta. Controlla ogni passaggio sull'interfaccia esistente.

## 08C · Pubblicità

Spiega come scegliere tra veicolo, flotta, grafica e marchio. Mostra un esempio completo con zona, raggio, durata, importo totale, anteprima, bozza e invio in revisione. Copri correzioni, stati della campagna e lettura dei risultati. Il noleggiatore acquista visibilità per un periodo. I clic sui contatti non certificano prenotazioni. Non promettere posizionamenti, volumi o risultati. Evita quote interne e costi riservati. Distingui le funzioni dimostrative e non presentare pagamenti o Google Ads come già operativi.

## 08D · Video

Produci due brevi video dimostrativi da registrazioni dell'anteprima locale, uno per iscrizione e prima auto e uno per la prima campagna. Durata indicativa 60–120 secondi ciascuno. Consegna video riproducibili, poster, sottotitoli italiani WebVTT e trascrizioni. Nessun dato personale, credenziale, richiesta esterna o spesa. Controlli accessibili, niente autoplay. Ottimizza il peso dei file, carica i video solo su richiesta. Se una fase non è registrabile, segnala il blocco e consegna lo storyboard separatamente senza dichiarare il video finito.

## Confini e verifica

Lavora in src/features/advGuides/, public/adv-guides/, docs/adv/adv-08* e docs/adv/screenshots/adv-08-*. In MOVIQ.md aggiungi solo le tue note. Lascia a Codex App.jsx, menu condivisi, ADV-07, database, pagamenti, Google Ads e integrazione finale. Niente scritture su Supabase. Usa dati fittizi isolati per i flussi di prova.

Verifica build, desktop e mobile, tastiera, ricerca senza risultati, link, riproduzione e sottotitoli. Controlla che l'anteprima non invii richieste esterne e che i mock restino esclusi dalla build dell'app. Consegna URL locale, istruzioni di avvio, screenshot, test effettivamente svolti, limiti e file per l'integrazione. Commit e push sul solo ramo dedicato. Nessun merge su main, deploy o avvio di ADV-09.

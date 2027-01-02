# ADV-08 · Integrazione del centro guide nell’app

Nota per Codex, che si occupa dell’integrazione finale. ADV-08 non modifica
`App.jsx`, i menu condivisi, il database né ADV-07: le istruzioni qui sotto
descrivono cosa aggiungere e dove.

## Cosa c’è

| Percorso | Contenuto |
| --- | --- |
| `src/features/advGuides/index.js` | esporta `GuideCenter`, `GuidePage`, `GUIDES_BASE`, `guidePath` |
| `src/features/advGuides/pages/` | pagina del centro guide e pagina della singola guida |
| `src/features/advGuides/components/` | ricerca, filtri, schede, figure, lettore video |
| `src/features/advGuides/content/guides.js` | testi delle guide (unica fonte) |
| `src/features/advGuides/content/videos.js` | scene e narrazione dei video (unica fonte di sottotitoli e trascrizioni) |
| `src/features/advGuides/content/*.generated.js` | dimensioni di immagini e video, scritti dagli strumenti in `tools/` |
| `src/features/advGuides/guideModel.js` | logica pura: ricerca, sinonimi, navigazione, validazione |
| `src/features/advGuides/tests/` | test `node --test` |
| `src/features/advGuides/tools/` | cattura delle schermate e registrazione dei video dall’anteprima |
| `src/features/advGuides/preview/` | anteprima locale sulla porta 5182 (non entra nella build dell’app) |
| `public/adv-guides/img/` | schermate WebP (desktop e versione `-m` per smartphone) |
| `public/adv-guides/video/` | video MP4 e WebM, poster, sottotitoli `.it.vtt`, trascrizioni `.txt` |

Le pagine non hanno dipendenze da servizi esterni né dal database: leggono solo
i file di `content/`. Le immagini e i video sono file statici sotto
`/adv-guides/` e si caricano solo quando servono (immagini `loading="lazy"`,
video solo dopo il clic su «Guarda il video»).

## Rotte da montare in `App.jsx`

Le guide devono essere leggibili **senza accesso** (almeno l’iscrizione), quindi
vanno montate **fuori** dal layout `/noleggia`, che mostra la schermata di
accesso a chi non è autenticato. Le rotte statiche vincono su `/noleggia`
perché react-router sceglie la rotta più specifica.

```jsx
const GuideCenter = lazy(() => import('./features/advGuides/index.js').then(m => ({ default: m.GuideCenter })));
const GuidePage   = lazy(() => import('./features/advGuides/index.js').then(m => ({ default: m.GuidePage })));

// Prima di <Route path="/noleggia" element={<HostLayout …/>}>
<Route path="/noleggia/guide" element={<GuideCenter T={T} isDesktop={isDesktop} />} />
<Route path="/noleggia/guide/:slug" element={<GuidePage T={T} isDesktop={isDesktop} />} />
```

Nessun conflitto con `/:seoCity`: i percorsi hanno due o tre segmenti.

Le pagine si adattano da sole a desktop e smartphone (`isDesktop`) e azzerano lo
scorrimento di `<main>` al cambio di guida (l’app scorre dentro `<main>`, non
nella finestra).

### Collegamenti delle guide alle azioni

Ogni guida termina con un pulsante verso la schermata giusta. I percorsi usati:

- `/noleggia?accedi=noleggiatore` (iscrizione: usa il deep-link già gestito da `App.jsx`)
- `/noleggia/profilo`, `/noleggia/verifica`, `/noleggia/veicoli`, `/noleggia/veicoli/nuovo`, `/noleggia/vetrina`
- `/noleggia/adv`, `/noleggia/adv/nuova`, `/noleggia/adv/statistiche`

Attenzione: in `App.jsx` oggi `adv/statistiche` è montata solo con
`localDashboard`. Finché resta così, la guida «Leggi i risultati» in produzione
porterebbe a una pagina inesistente: montare la rotta oppure cambiare
`action.to` di quella guida in `/noleggia/adv`.

## Collegamenti suggeriti nei menu (da decidere in integrazione)

- `HostSidebar`: voce **Guide** (icona `list`) sotto «Torna al sito», verso `/noleggia/guide`.
- `HostLayout`, schermata «Area noleggiatori» per chi non ha fatto l’accesso: collegamento «Come iscriversi» verso `/noleggia/guide/iscrizione`.
- `HostKYCBanner`: collegamento «Cosa serve» verso `/noleggia/guide/verifica-azienda`.
- Stato vuoto di `HostVehicles` («Nessun veicolo ancora»): collegamento verso `/noleggia/guide/prima-auto`.
- `AdvHome` senza campagne: collegamento verso `/noleggia/guide/pubblicita-come-funziona`.
- Pagina statica `/per-noleggiatori` e `/aiuto`: collegamento al centro guide.

## Verifica dopo l’integrazione

```bash
node --test src/features/advGuides/tests/*.test.mjs
npm run build
grep -rl "__demo\|advGuides/preview\|mockApi" dist/ && echo "ERRORE: anteprima nella build"
```

La build dell’app ADV-08 è stata verificata senza le rotte montate (le guide non
sono importate da `App.jsx`): nessun file dell’anteprima entra in `dist/`.

## Incongruenze trovate verificando le guide sull’interfaccia

Da valutare da chi gestisce backend e schermate condivise (ADV-08 non le modifica):

1. **Bozze delle auto prima della verifica.** La schermata «Verifica in corso» in
   `HostKYC` dice «Nel frattempo puoi caricare auto in bozza…», ma la policy RLS
   locale su `cars` richiede `host_kyc_approved` anche per l’inserimento: il
   salvataggio di una bozza fallisce finché la verifica non è approvata. Le guide
   dicono di attendere l’approvazione per le auto.
2. **Documento del legale rappresentante.** Il testo di `HostKYCBanner` cita il
   documento del legale rappresentante, che il modulo di verifica non chiede.
   Le guide elencano solo i dati realmente richiesti.
3. **Abbonamento.** `HostKYC` cita l’attivazione dell’abbonamento e
   `HostSubscription` mostra testi di prova e prezzo; le guide non ne parlano
   finché il modello non è definitivo.
4. **Voce «Pubblicità» nel menu.** In `HostSidebar` la voce compare solo se
   `VITE_SUPABASE_URL` è esattamente `http://127.0.0.1:56321`. L’anteprima ADV-08
   usa un indirizzo diverso e forza la condizione solo nel proprio server.
5. **Prezzo settimanale e mensile.** Non è specificato se sono un totale o un
   prezzo al giorno e il calcolo della prenotazione non li usa. Le guide li
   presentano come facoltativi, senza dire come vengono applicati.

// Test del centro guide ADV-08: node --test src/features/advGuides/tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CATEGORIES, GUIDES, START_HERE } from '../content/guides.js';
import { VIDEOS } from '../content/videos.js';
import { IMAGES } from '../content/images.generated.js';
import { VIDEO_FILES } from '../content/videos.generated.js';
import {
  countByCategory, formatDuration, formatMB, getGuide, guidePath, inlineParts, neighbours,
  normalize, relatedOf, searchGuides, tokens, validateGuides,
} from '../guideModel.js';

const PUBLIC_DIR = fileURLToPath(new URL('../../../../public/adv-guides/', import.meta.url));
const slugs = (list) => list.map(g => g.slug);
const allText = (g) => [g.title, g.summary, g.result, g.demo || '', ...(g.prerequisites || []),
  ...g.steps.flatMap(s => [s.title, ...[].concat(s.text || []), s.tip || '']),
  ...g.errors.flatMap(e => [e.problem, e.solution])].join(' ');

test('contenuti: struttura completa e coerente', () => {
  assert.deepEqual(validateGuides(GUIDES, CATEGORIES), []);
  assert.ok(GUIDES.length >= 12);
  for (const c of CATEGORIES) assert.ok(countByCategory(GUIDES, CATEGORIES)[c.id] > 0, `categoria vuota ${c.id}`);
  for (const s of START_HERE) assert.ok(getGuide(GUIDES, s), `START_HERE ${s}`);
});

test('contenuti: copre tutte le operazioni richieste da ADV-08', () => {
  for (const s of ['iscrizione', 'verifica-azienda', 'prima-auto', 'prezzi', 'foto', 'vetrina', 'pubblica-vetrina',
    'pubblicita-come-funziona', 'scegli-formato', 'prima-campagna', 'correggere-campagna', 'stati-campagna', 'leggere-risultati']) {
    assert.ok(getGuide(GUIDES, s), `manca la guida ${s}`);
  }
});

test('iscrizione leggibile senza accesso, le altre no', () => {
  assert.equal(getGuide(GUIDES, 'iscrizione').public, true);
  assert.deepEqual(slugs(GUIDES.filter(g => g.public)), ['iscrizione']);
});

test('azioni: collegamenti solo a pagine MoviQ interne e note', () => {
  const known = [/^\/noleggia(\?accedi=noleggiatore)?$/, /^\/noleggia\/(profilo|verifica|veicoli|veicoli\/nuovo|vetrina|adv|adv\/nuova|adv\/statistiche)$/];
  for (const g of GUIDES) assert.ok(known.some(re => re.test(g.action.to)), `${g.slug}: azione ${g.action.to}`);
});

test('pubblicità: avviso demo, nessuna promessa, nessun costo riservato', () => {
  const adv = GUIDES.filter(g => g.category === 'pubblicita');
  assert.ok(adv.length >= 5);
  for (const g of adv) {
    assert.match(g.demo || '', /pagamento online non è ancora attivo/);
    assert.match(g.demo || '', /Google Ads non fa parte/);
    const t = normalize(allText(g));
    for (const bad of ['commission', 'quota moviq', 'margine', 'percentuale', 'garantiamo', 'garantito', 'primo posto', 'prima posizione', 'piu prenotazioni', 'raddoppia']) {
      assert.ok(!t.includes(bad), `${g.slug} contiene «${bad}»`);
    }
  }
  // I contatti non sono prenotazioni: detto esplicitamente.
  assert.match(allText(getGuide(GUIDES, 'leggere-risultati')), /non certificano una prenotazione/);
  assert.match(allText(getGuide(GUIDES, 'pubblicita-come-funziona')), /non garantisce/);
});

test('prima campagna: esempio completo di zona, raggio, durata, importo, anteprima, bozza, revisione', () => {
  const t = allText(getGuide(GUIDES, 'prima-campagna'));
  for (const w of ['Cerca un comune', 'Raggio di copertura', 'Durata', 'Investimento complessivo', 'Anteprima dell’annuncio', 'Salva bozza', 'Invia per approvazione', 'In revisione']) {
    assert.ok(t.includes(w), `manca «${w}»`);
  }
  // 5 € × 15 giorni = 75 €: l'esempio è coerente.
  assert.match(t, /5 € al giorno per 15 giorni/);
  assert.match(t, /75 €/);
});

test('normalize e tokens: accenti, maiuscole, parole vuote', () => {
  assert.equal(normalize('Pubblicità  e VETRINA!'), 'pubblicita e vetrina');
  assert.deepEqual(tokens('Come faccio a caricare le foto?'), ['caricare', 'foto']);
  assert.deepEqual(tokens('  '), []);
});

test('ricerca: parole dell’interfaccia e sinonimi', () => {
  assert.equal(searchGuides(GUIDES, 'foto')[0].slug, 'foto');
  assert.equal(searchGuides(GUIDES, 'cauzione')[0].slug, 'prezzi');
  assert.equal(searchGuides(GUIDES, 'partita iva')[0].slug, 'verifica-azienda');
  assert.equal(searchGuides(GUIDES, 'kyc')[0].slug, 'verifica-azienda');
  assert.equal(searchGuides(GUIDES, 'registrazione')[0].slug, 'iscrizione');
  assert.equal(searchGuides(GUIDES, 'macchina')[0].category, 'auto');
  assert.ok(slugs(searchGuides(GUIDES, 'sponsorizzare')).includes('pubblicita-come-funziona'));
  assert.ok(slugs(searchGuides(GUIDES, 'raggio')).includes('prima-campagna'));
  assert.ok(slugs(searchGuides(GUIDES, 'Pubblicità')).every(s => getGuide(GUIDES, s)));
});

test('ricerca: inizio di parola e senza accenti', () => {
  assert.ok(slugs(searchGuides(GUIDES, 'pubbl')).length > 0);
  assert.deepEqual(slugs(searchGuides(GUIDES, 'pubblicita')), slugs(searchGuides(GUIDES, 'PUBBLICITÀ')));
});

test('ricerca: nessun risultato e filtro categoria', () => {
  assert.deepEqual(searchGuides(GUIDES, 'zxqv astronave'), []);
  assert.equal(searchGuides(GUIDES, '').length, GUIDES.length);
  assert.equal(searchGuides(GUIDES, 'di la per').length, GUIDES.length); // solo parole vuote = nessun filtro
  const inAuto = searchGuides(GUIDES, '', { category: 'auto' });
  assert.ok(inAuto.length > 0 && inAuto.every(g => g.category === 'auto'));
  assert.ok(searchGuides(GUIDES, 'foto', { category: 'pubblicita' }).every(g => g.category === 'pubblicita'));
});

test('navigazione: percorso, vicini e correlate', () => {
  assert.equal(guidePath(), '/noleggia/guide');
  assert.equal(guidePath('foto'), '/noleggia/guide/foto');
  assert.equal(neighbours(GUIDES, GUIDES[0].slug).prev, null);
  assert.equal(neighbours(GUIDES, GUIDES[0].slug).next.slug, GUIDES[1].slug);
  assert.equal(neighbours(GUIDES, GUIDES.at(-1).slug).next, null);
  assert.deepEqual(neighbours(GUIDES, 'nessuna'), { prev: null, next: null });
  const g = getGuide(GUIDES, 'prima-auto');
  const rel = relatedOf(GUIDES, g);
  assert.ok(rel.length <= 3 && !rel.includes(g));
});

test('validateGuides segnala i problemi', () => {
  const bad = [{ slug: 'A b', category: 'x', title: '', summary: 's', prerequisites: [], steps: [], result: '', errors: [], action: {}, related: ['manca'] }];
  const p = validateGuides(bad, CATEGORIES);
  for (const w of ['slug non valido', 'categoria sconosciuta', 'manca title', 'prerequisiti', 'passaggi', 'risultato', 'errori', 'azione', 'inesistente']) {
    assert.ok(p.some(x => x.includes(w)), w);
  }
});

test('inlineParts, formatDuration, formatMB', () => {
  assert.deepEqual(inlineParts('Premi **Salva** ora'), [{ text: 'Premi ' }, { text: 'Salva', strong: true }, { text: ' ora' }]);
  assert.deepEqual(inlineParts('semplice'), [{ text: 'semplice' }]);
  assert.equal(formatDuration(95.4), '1:35');
  assert.equal(formatDuration(NaN), '—');
  assert.equal(formatMB(1572864), '1,5 MB');
});

test('immagini: ogni immagine citata esiste (desktop e mobile)', () => {
  const names = GUIDES.flatMap(g => g.steps.filter(s => s.image).map(s => s.image));
  assert.ok(names.length >= 30);
  for (const img of names) {
    assert.ok(img.alt && img.alt.length > 10, `${img.name}: testo alternativo`);
    assert.ok(IMAGES[img.name], `${img.name}: non catturata`);
    assert.ok(existsSync(`${PUBLIC_DIR}img/${img.name}.webp`), `${img.name}.webp`);
    if (IMAGES[`${img.name}-m`]) assert.ok(existsSync(`${PUBLIC_DIR}img/${img.name}-m.webp`), `${img.name}-m.webp`);
  }
});

test('video: file, poster, sottotitoli e trascrizione presenti; durata 60–120 s', () => {
  assert.equal(VIDEOS.length, 2);
  for (const v of VIDEOS) {
    const f = VIDEO_FILES[v.id];
    assert.ok(f, `${v.id}: non registrato`);
    assert.ok(f.duration >= 60 && f.duration <= 120, `${v.id}: durata ${f.duration}`);
    for (const s of f.sources) assert.ok(existsSync(`${PUBLIC_DIR}video/${s.file}`), s.file);
    for (const ext of ['jpg', 'it.vtt', 'trascrizione.txt']) assert.ok(existsSync(`${PUBLIC_DIR}video/${v.id}.${ext}`), `${v.id}.${ext}`);
    for (const g of v.guides) assert.ok(getGuide(GUIDES, g), `${v.id}: guida ${g}`);
    assert.ok(v.scenes.length >= 6 && v.scenes.every(s => s.say));
  }
});

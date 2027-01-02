// SOLO ANTEPRIMA. Elenco ridotto di regioni, province e comuni con coordinate
// approssimative, per provare il passaggio "Dove vuoi apparire?" senza servizi
// esterni. In produzione l'adapter places va collegato all'elenco ISTAT dei
// comuni con coordinate (tabella aree di Codex) o a Geoapify (src/lib/geoapify.js).

import { distanceKm } from '../../../utils/geo.js';

const REGIONS = {
  abr: 'Abruzzo', bas: 'Basilicata', cal: 'Calabria', cam: 'Campania', emr: 'Emilia-Romagna',
  fvg: 'Friuli-Venezia Giulia', laz: 'Lazio', lig: 'Liguria', lom: 'Lombardia', mar: 'Marche',
  mol: 'Molise', pie: 'Piemonte', pug: 'Puglia', sar: 'Sardegna', sic: 'Sicilia', tos: 'Toscana',
  taa: 'Trentino-Alto Adige', umb: 'Umbria', vda: 'Valle d’Aosta', ven: 'Veneto',
};

// [sigla, nome, regione]
const PROVINCES = [
  ['NA', 'Napoli', 'cam'], ['SA', 'Salerno', 'cam'], ['CE', 'Caserta', 'cam'], ['AV', 'Avellino', 'cam'], ['BN', 'Benevento', 'cam'],
  ['MI', 'Milano', 'lom'], ['MB', 'Monza e della Brianza', 'lom'], ['BG', 'Bergamo', 'lom'], ['BS', 'Brescia', 'lom'], ['CO', 'Como', 'lom'], ['VA', 'Varese', 'lom'],
  ['RM', 'Roma', 'laz'], ['LT', 'Latina', 'laz'],
  ['TO', 'Torino', 'pie'], ['GE', 'Genova', 'lig'], ['VE', 'Venezia', 'ven'], ['VR', 'Verona', 'ven'],
  ['BO', 'Bologna', 'emr'], ['RN', 'Rimini', 'emr'], ['FI', 'Firenze', 'tos'], ['PI', 'Pisa', 'tos'],
  ['PG', 'Perugia', 'umb'], ['AN', 'Ancona', 'mar'], ['AQ', 'L’Aquila', 'abr'], ['PE', 'Pescara', 'abr'], ['CB', 'Campobasso', 'mol'],
  ['BA', 'Bari', 'pug'], ['LE', 'Lecce', 'pug'], ['PZ', 'Potenza', 'bas'], ['MT', 'Matera', 'bas'],
  ['CZ', 'Catanzaro', 'cal'], ['RC', 'Reggio Calabria', 'cal'], ['PA', 'Palermo', 'sic'], ['CT', 'Catania', 'sic'],
  ['CA', 'Cagliari', 'sar'], ['SS', 'Sassari', 'sar'], ['TN', 'Trento', 'taa'], ['BZ', 'Bolzano', 'taa'],
  ['AO', 'Aosta', 'vda'], ['TS', 'Trieste', 'fvg'], ['UD', 'Udine', 'fvg'],
];

// [nome, sigla, lat, lng]
const TOWNS = [
  ['Napoli', 'NA', 40.8518, 14.2681], ['Pozzuoli', 'NA', 40.8233, 14.1222], ['Casoria', 'NA', 40.9069, 14.2925],
  ['Torre del Greco', 'NA', 40.7863, 14.3679], ['Portici', 'NA', 40.8197, 14.3411], ['Ercolano', 'NA', 40.8061, 14.3525],
  ['Castellammare di Stabia', 'NA', 40.7020, 14.4870], ['Sorrento', 'NA', 40.6263, 14.3757], ['Giugliano in Campania', 'NA', 40.9280, 14.1953],
  ['Afragola', 'NA', 40.9220, 14.3090], ['Pompei', 'NA', 40.7462, 14.4989], ['Nola', 'NA', 40.9262, 14.5281],
  ['Capri', 'NA', 40.5532, 14.2222], ['Ischia', 'NA', 40.7369, 13.9486], ['Pomigliano d’Arco', 'NA', 40.9104, 14.3822], ['Marano di Napoli', 'NA', 40.8985, 14.1890],
  ['Salerno', 'SA', 40.6824, 14.7681], ['Amalfi', 'SA', 40.6340, 14.6027], ['Positano', 'SA', 40.6281, 14.4850],
  ['Battipaglia', 'SA', 40.6086, 14.9833], ['Cava de’ Tirreni', 'SA', 40.7009, 14.7059],
  ['Caserta', 'CE', 41.0742, 14.3329], ['Aversa', 'CE', 40.9730, 14.2065], ['Avellino', 'AV', 40.9146, 14.7906], ['Benevento', 'BN', 41.1298, 14.7826],
  ['Milano', 'MI', 45.4642, 9.1900], ['Sesto San Giovanni', 'MI', 45.5350, 9.2370], ['Cinisello Balsamo', 'MI', 45.5550, 9.2150],
  ['Rho', 'MI', 45.5290, 9.0400], ['Cologno Monzese', 'MI', 45.5280, 9.2780], ['San Donato Milanese', 'MI', 45.4100, 9.2680],
  ['Segrate', 'MI', 45.4900, 9.2950], ['Legnano', 'MI', 45.5950, 8.9150], ['Assago', 'MI', 45.4080, 9.1290], ['Rozzano', 'MI', 45.3800, 9.1550],
  ['Monza', 'MB', 45.5845, 9.2744], ['Lissone', 'MB', 45.6130, 9.2440], ['Desio', 'MB', 45.6180, 9.2050],
  ['Bergamo', 'BG', 45.6983, 9.6773], ['Orio al Serio', 'BG', 45.6730, 9.6930], ['Brescia', 'BS', 45.5416, 10.2118], ['Como', 'CO', 45.8081, 9.0852], ['Varese', 'VA', 45.8206, 8.8251],
  ['Roma', 'RM', 41.9028, 12.4964], ['Fiumicino', 'RM', 41.7700, 12.2360], ['Ciampino', 'RM', 41.8000, 12.6000], ['Tivoli', 'RM', 41.9630, 12.7980],
  ['Frascati', 'RM', 41.8080, 12.6800], ['Civitavecchia', 'RM', 42.0930, 11.7960], ['Pomezia', 'RM', 41.6690, 12.5020],
  ['Guidonia Montecelio', 'RM', 42.0000, 12.7260], ['Anzio', 'RM', 41.4480, 12.6280], ['Latina', 'LT', 41.4676, 12.9037],
  ['Torino', 'TO', 45.0703, 7.6869], ['Genova', 'GE', 44.4056, 8.9463], ['Venezia', 'VE', 45.4408, 12.3155], ['Verona', 'VR', 45.4384, 10.9916],
  ['Bologna', 'BO', 44.4949, 11.3426], ['Rimini', 'RN', 44.0678, 12.5695], ['Firenze', 'FI', 43.7696, 11.2558], ['Pisa', 'PI', 43.7228, 10.4017],
  ['Perugia', 'PG', 43.1107, 12.3908], ['Ancona', 'AN', 43.6158, 13.5189], ['L’Aquila', 'AQ', 42.3498, 13.3995], ['Pescara', 'PE', 42.4618, 14.2161],
  ['Campobasso', 'CB', 41.5603, 14.6627], ['Bari', 'BA', 41.1171, 16.8719], ['Lecce', 'LE', 40.3515, 18.1750], ['Potenza', 'PZ', 40.6404, 15.8056],
  ['Matera', 'MT', 40.6664, 16.6043], ['Catanzaro', 'CZ', 38.9098, 16.5877], ['Reggio Calabria', 'RC', 38.1113, 15.6473],
  ['Palermo', 'PA', 38.1157, 13.3615], ['Catania', 'CT', 37.5079, 15.0830], ['Cagliari', 'CA', 39.2238, 9.1217], ['Olbia', 'SS', 40.9236, 9.4964],
  ['Trento', 'TN', 46.0748, 11.1217], ['Bolzano', 'BZ', 46.4983, 11.3548], ['Aosta', 'AO', 45.7370, 7.3201], ['Trieste', 'TS', 45.6495, 13.7768], ['Udine', 'UD', 46.0711, 13.2346],
];

// Nomi abbreviati come nei profili (hosts.city = "Sesto S.G., MI").
const ALIASES = { 'sesto s g': 'Sesto San Giovanni', 'sesto sg': 'Sesto San Giovanni', 'sesto': 'Sesto San Giovanni' };

const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’'`]/g, ' ').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const slug = (s) => norm(s).replace(/ /g, '-');

const provinceByCode = new Map(PROVINCES.map(([code, name, region]) => [code, { code, name, region }]));
const PLACES = TOWNS.map(([name, code, lat, lng]) => {
  const p = provinceByCode.get(code);
  return { id: `it-${slug(name)}`, name, level: 'municipality', province: code, provinceName: p.name, regionId: p.region, region: REGIONS[p.region], center: [lat, lng] };
});

const delay = (v) => new Promise(r => setTimeout(() => r(v), 60));

function search(text) {
  const q = norm(text);
  if (q.length < 2) return [];
  return PLACES
    .map(p => {
      const n = norm(p.name);
      const score = n === q ? 0 : n.startsWith(q) ? 1 : n.split(' ').some(w => w.startsWith(q)) ? 2 : n.includes(q) ? 3 : 9;
      return [score, p];
    })
    .filter(([s]) => s < 9)
    .sort((a, b) => a[0] - b[0] || a[1].name.localeCompare(b[1].name, 'it'))
    .slice(0, 8)
    .map(([, p]) => p);
}

export const mockPlaces = {
  regions: () => delay(Object.entries(REGIONS).map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name, 'it'))),
  provinces: (regionId) => delay(PROVINCES.filter(p => p[2] === regionId).map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name, 'it'))),
  municipalities: (code) => delay(PLACES.filter(p => p.province === code).sort((a, b) => a.name.localeCompare(b.name, 'it'))),
  search: (text) => delay(search(text)),
  nearby: (center, radiusKm, limit = 12) => delay(PLACES
    .map(p => ({ ...p, distanceKm: distanceKm(center, p.center) }))
    .filter(p => p.distanceKm <= radiusKm)
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, limit)),
  resolve: (text) => {
    const head = norm(String(text || '').split(',')[0]);
    const alias = ALIASES[head];
    const exact = PLACES.find(p => norm(p.name) === (alias ? norm(alias) : head));
    return delay(exact || search(head)[0] || null);
  },
};

export const placeById = (id) => PLACES.find(p => p.id === id) || null;

// ADV-07: accesso sincrono ai dati di prova per i mock della dashboard.
export const PLACE_DATA = { regions: REGIONS, provinces: PROVINCES.map(([id, name, regionId]) => ({ id, name, regionId })), places: PLACES };

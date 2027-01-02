// SOLO ANTEPRIMA ADV-07. Mondo dimostrativo per la sezione "MoviQ Advertising":
// inserzionisti, auto e campagne INVENTATI (nomi di fantasia) distribuiti in
// Italia, più i noleggiatori reali del Supabase locale senza campagne.
// Le campagne di AutoLuca non sono qui: arrivano vive dal mock ADV-04, così
// moderazione e dashboard del noleggiatore restano coerenti.
// Tutto è deterministico (rng.js): stessi dati a ogni caricamento.

import { addDays, romeToday } from '../../services/campaignModel.js';
import { PLACE_DATA } from '../mockPlaces.js';
import { rng, around, pickOne } from './rng.js';

const placeByName = new Map(PLACE_DATA.places.map(p => [p.name, p]));

// [id, nome, comune, flotta, verifica, giorni dall'iscrizione, profilo d'acquisto]
// profilo: never (mai acquistato), first, repeat, lapsed30/60/90 (inattivo).
const ADVERTISERS = [
  ['vesuvio-rent', 'Vesuvio Rent', 'Napoli', 38, 'verified', 420, 'repeat'],
  ['partenope-car', 'Partenope Car', 'Napoli', 22, 'verified', 300, 'repeat'],
  ['mergellina-noleggi', 'Mergellina Noleggi', 'Napoli', 9, 'pending', 60, 'first'],
  ['flegrea-auto', 'Flegrea Auto', 'Pozzuoli', 7, 'verified', 210, 'lapsed60'],
  ['costiera-drive', 'Costiera Drive', 'Sorrento', 14, 'verified', 380, 'repeat'],
  ['salerno-noleggi', 'Salerno Noleggi', 'Salerno', 11, 'none', 35, 'never'],
  ['urbe-rent', 'Urbe Rent', 'Roma', 45, 'verified', 500, 'repeat'],
  ['tevere-car', 'Tevere Car', 'Roma', 18, 'verified', 260, 'first'],
  ['capitale-mobility', 'Capitale Mobility', 'Roma', 27, 'verified', 330, 'lapsed30'],
  ['termini-drive', 'Termini Drive', 'Roma', 6, 'pending', 20, 'never'],
  ['fco-car', 'Aeroporto Car FCO', 'Fiumicino', 31, 'verified', 450, 'repeat'],
  ['duomo-car', 'Duomo Car', 'Milano', 16, 'verified', 190, 'repeat'],
  ['lambrate-noleggi', 'Lambrate Noleggi', 'Milano', 8, 'rejected', 75, 'never'],
  ['orio-fly-car', 'Orio Fly Car', 'Orio al Serio', 24, 'verified', 280, 'lapsed90'],
  ['felsina-rent', 'Felsina Rent', 'Bologna', 19, 'verified', 240, 'repeat'],
  ['due-torri-auto', 'Due Torri Auto', 'Bologna', 5, 'verified', 120, 'first'],
  ['mole-car', 'Mole Car', 'Torino', 21, 'verified', 360, 'lapsed30'],
  ['lingotto-noleggi', 'Lingotto Noleggi', 'Torino', 4, 'none', 14, 'never'],
  ['arno-rent', 'Arno Rent', 'Firenze', 26, 'verified', 410, 'repeat'],
  ['galilei-car', 'Galilei Car', 'Pisa', 12, 'verified', 150, 'first'],
  ['laguna-drive', 'Laguna Drive', 'Venezia', 10, 'verified', 230, 'lapsed60'],
  ['arena-car', 'Arena Car', 'Verona', 13, 'pending', 45, 'never'],
  ['lanterna-noleggi', 'Lanterna Noleggi', 'Genova', 9, 'verified', 170, 'first'],
  ['levante-rent', 'Levante Rent', 'Bari', 29, 'verified', 390, 'repeat'],
  ['salento-car', 'Salento Car', 'Lecce', 17, 'verified', 310, 'lapsed90'],
  ['conca-doro-rent', 'Conca d’Oro Rent', 'Palermo', 33, 'verified', 440, 'repeat'],
  ['etna-drive', 'Etna Drive', 'Catania', 20, 'verified', 270, 'first'],
  ['poetto-car', 'Poetto Car', 'Cagliari', 15, 'verified', 200, 'lapsed30'],
  ['gallura-rent', 'Gallura Rent', 'Olbia', 23, 'verified', 350, 'repeat'],
  ['riviera-car', 'Riviera Car', 'Rimini', 12, 'verified', 160, 'first'],
  ['sassi-rent', 'Sassi Rent', 'Matera', 6, 'verified', 140, 'first'],
  ['dolomiti-car', 'Dolomiti Car', 'Trento', 8, 'none', 25, 'never'],
  ['adriatica-noleggi', 'Adriatica Noleggi', 'Pescara', 10, 'verified', 180, 'lapsed60'],
];

// Noleggiatori reali del Supabase locale (solo nome e città pubblici), senza
// campagne: compaiono come "mai acquistato". AutoLuca ha le campagne ADV-04.
const LOCAL_HOSTS = [
  ['greencar', 'GreenCar MI', 'Milano', 0, 'verified', 400, 'never'],
  ['carhub', 'CarHub Milano', 'Milano', 0, 'verified', 380, 'never'],
  ['premium', 'PremiumDrive', 'Milano', 0, 'verified', 360, 'never'],
  ['autoluca', 'AutoLuca', 'Sesto San Giovanni', 2, 'verified', 330, 'live'],
];

const CAR_POOL = [
  ['Fiat', 'Panda', 'hatch', 3500], ['Fiat', '500', 'hatch', 3900], ['Volkswagen', 'Golf', 'hatch', 5200], ['Toyota', 'Yaris', 'hatch', 4200],
  ['Renault', 'Clio', 'hatch', 3900], ['Jeep', 'Renegade', 'suv', 6400], ['Peugeot', '2008', 'suv', 5600], ['Dacia', 'Duster', 'suv', 4800],
  ['Ford', 'Transit Custom', 'van', 8900], ['BMW', 'Serie 1', 'hatch', 7400], ['Audi', 'A3', 'sedan', 7900], ['Tesla', 'Model 3', 'sedan', 11900],
];
const TONES = ['neutral', 'colored', 'dark'];

const area = (p, radiusKm) => ({ placeId: p.id, label: `${p.name} (${p.province})`, level: 'municipality', province: p.province, region: p.region, regionId: p.regionId, center: p.center, radiusKm });

export const promoSvg = (bg, fg, text) => `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 800"><rect width="1200" height="800" fill="${bg}"/><circle cx="1020" cy="160" r="220" fill="${fg}" opacity=".35"/><text x="80" y="420" font-family="Arial" font-weight="700" font-size="120" fill="${fg}">${text}</text></svg>`)}`;

function carsFor(id, fleet) {
  const r = rng(`cars:${id}`);
  return Array.from({ length: Math.min(fleet, 6) }, (_, i) => {
    const [brand, model, variant, price] = pickOne(r, CAR_POOL);
    return {
      id: `${id}-car-${i + 1}`, brand, model, year: 2020 + Math.floor(r() * 5), pricePerDay: Math.round(price / 100 + r() * 12),
      fuel: variant === 'van' ? 'Diesel' : pickOne(r, ['Benzina', 'Diesel', 'Hybrid']), transmission: r() > 0.6 ? 'Automatico' : 'Manuale',
      seats: variant === 'van' ? 9 : 5, images: [], variant, tone: pickOne(r, TONES),
    };
  });
}

export function demoAdvertisers(today = romeToday()) {
  return [...ADVERTISERS, ...LOCAL_HOSTS].map(([id, name, town, fleet, verification, age, profile]) => {
    const place = placeByName.get(town);
    return {
      id, name, city: `${place.name} (${place.province})`, placeId: place.id, province: place.province, regionId: place.regionId,
      fleet, verification, signupAt: `${addDays(today, -age)}T10:00:00.000Z`, profile,
      local: LOCAL_HOSTS.some(h => h[0] === id), synthetic: !LOCAL_HOSTS.some(h => h[0] === id),
      cars: LOCAL_HOSTS.some(h => h[0] === id) ? [] : carsFor(id, fleet),
      brand: { hostId: id, name, slug: id, city: place.name, verified: verification === 'verified', rating: Math.round((4.3 + (fleet % 7) / 10) * 10) / 10, reviewsCount: fleet * 3, logoUrl: null, coverUrl: null, tagline: null },
    };
  });
}

// Quando ricade l'ultimo acquisto per profilo (giorni fa) e quante campagne pagate.
const PLAN = {
  never: { paid: 0 },
  first: { paid: 1, lastAgo: 6 },
  repeat: { paid: 4, lastAgo: 3 },
  lapsed30: { paid: 2, lastAgo: 38 },
  lapsed60: { paid: 2, lastAgo: 66 },
  lapsed90: { paid: 3, lastAgo: 104 },
};

const DAILY = [300, 500, 500, 1000, 1000, 2000];
const DAYS = [7, 15, 15, 30];

const DISPLAY_COPY = [
  ['Aeroporto senza code', 'Ritiro al terminal in 10 minuti, auto pulite e pronte.', '#15110A', '#F5C518', 'AEROPORTO'],
  ['Weekend al mare da 29€', 'Tariffe del fine settimana su citycar e SUV.', '#1F6F8F', '#FFFFFF', 'WEEKEND'],
  ['Furgoni per traslochi', 'Transit 9 posti e cassonati con km illimitati.', '#1F8F5F', '#F5C518', 'FURGONI'],
  ['Elettriche in città', 'Ricarica inclusa nelle prime 24 ore di noleggio.', '#2F2A60', '#9FE3C5', 'ELETTRICHE'],
];

function campaign(adv, i, { status, start, days, dailyCents, format, extra = {} }, today) {
  const r = rng(`cmp:${adv.id}:${i}`);
  const place = PLACE_DATA.places.find(p => p.id === adv.placeId);
  const carIds = format === 'vehicle' ? [adv.cars[i % adv.cars.length].id] : format === 'fleet' ? adv.cars.slice(0, Math.min(4, adv.cars.length)).map(c => c.id) : [];
  const copy = DISPLAY_COPY[(i + adv.name.length) % DISPLAY_COPY.length];
  const creative = format === 'display'
    ? { title: copy[0], description: copy[1], cta: 'see_offer', imageUrl: promoSvg(copy[2], copy[3], copy[4]), destination: { type: 'fleet', carId: null } }
    : format === 'brand'
      ? { title: '', description: `${adv.name}: noleggio a ${place.name}, ritiro rapido e assistenza in italiano e inglese.`, cta: 'visit_store', imageUrl: null, destination: { type: 'store', carId: null } }
      : { title: '', description: '', cta: format === 'vehicle' ? 'check_availability' : 'see_cars', imageUrl: null, destination: format === 'vehicle' ? { type: 'vehicle', carId: carIds[0] } : { type: 'fleet', carId: null } };
  const t = (d) => addDays(today, d);
  const stamp = (d, h = 9) => `${t(d)}T${String(h).padStart(2, '0')}:00:00.000Z`;
  const paid = start != null;
  const name = { vehicle: `${adv.cars[i % adv.cars.length]?.model || 'Auto'} · ${place.name}`, fleet: `Flotta · ${place.name}`, brand: `${adv.name} · vetrina`, display: copy[0] }[format];
  return {
    id: `cmp-${adv.id}-${i + 1}`, hostId: adv.id, revision: 3 + Math.floor(r() * 3), status, name, format, carIds, creative,
    area: area(place, pickOne(r, [10, 20, 20, 30])), schedule: { startMode: 'asap', startDate: null, days }, dailyCents,
    period: paid ? { start: t(start), endExclusive: t(start + days) } : null,
    payment: { status: paid ? 'paid' : 'none' },
    createdAt: stamp((paid ? start : 0) - 5), submittedAt: stamp((paid ? start : 0) - 3, 11), updatedAt: stamp(paid ? Math.min(0, start + days) : -1, 12),
    ...extra,
  };
}

// Campagne sintetiche. Alcune sono costruite apposta per la moderazione e per
// le anomalie (testi con contatti, immagini scure, nessuna impressione…).
export function demoCampaignsFor(advertisers, today = romeToday()) {
  const out = [];
  for (const adv of advertisers) {
    if (adv.local) continue;
    const plan = PLAN[adv.profile];
    const r = rng(`plan:${adv.id}`);
    for (let i = 0; i < plan.paid; i++) {
      const days = pickOne(r, DAYS);
      const dailyCents = pickOne(r, DAILY);
      // L'ultima campagna termina/inizia attorno a lastAgo; le precedenti più indietro.
      const gap = (plan.paid - 1 - i) * (days + 10 + Math.floor(r() * 20));
      let start = -(plan.lastAgo + gap) + (adv.profile === 'repeat' || adv.profile === 'first' ? -Math.floor(days / 2) : -days);
      if (adv.profile === 'repeat' && i === plan.paid - 1 && r() > 0.5) start = 2 + Math.floor(r() * 4); // programmata
      const endExcl = start + days;
      const status = start > 0 ? 'scheduled' : endExcl <= 0 ? 'ended' : 'active';
      out.push(campaign(adv, i, { status, start, days, dailyCents, format: pickOne(r, ['vehicle', 'vehicle', 'fleet', 'brand', 'display']) }, today));
    }
  }
  const by = (id) => advertisers.find(a => a.id === id);
  const stamp = (d, h = 9) => `${addDays(today, d)}T${String(h).padStart(2, '0')}:00:00.000Z`;
  // Coda di moderazione.
  out.push(
    campaign(by('mergellina-noleggi'), 5, { status: 'review', start: null, days: 15, dailyCents: 500, format: 'display', extra: { submittedAt: stamp(0, 8), creative: { title: 'Chiama ora 081 000 0000', description: 'Prezzi più bassi di Napoli, garantito.', cta: 'see_offer', imageUrl: promoSvg('#3A3A3A', '#555555', 'OFFERTA'), destination: { type: 'fleet', carId: null } } } }, today),
    campaign(by('salerno-noleggi'), 5, { status: 'review', start: null, days: 7, dailyCents: 300, format: 'brand', extra: { submittedAt: stamp(-1, 16) } }, today),
    campaign(by('termini-drive'), 5, { status: 'review', start: null, days: 30, dailyCents: 1000, format: 'fleet', extra: { submittedAt: stamp(-1, 10) } }, today),
    campaign(by('arno-rent'), 6, { status: 'review', start: null, days: 15, dailyCents: 2000, format: 'display', extra: { submittedAt: stamp(0, 7) } }, today),
    campaign(by('levante-rent'), 6, { status: 'review', start: null, days: 15, dailyCents: 500, format: 'vehicle', extra: { submittedAt: stamp(-2, 18) } }, today),
    campaign(by('urbe-rent'), 7, { status: 'approved', start: null, days: 30, dailyCents: 1000, format: 'fleet', extra: { submittedAt: stamp(-3) } }, today),
    campaign(by('gallura-rent'), 7, { status: 'paused', start: -6, days: 30, dailyCents: 500, format: 'vehicle', extra: { updatedAt: stamp(-2) } }, today),
    campaign(by('conca-doro-rent'), 7, { status: 'suspended', start: -9, days: 15, dailyCents: 1000, format: 'display', extra: { suspension: { reason: 'Traffico sospetto. Clic ripetuti dallo stesso dispositivo in pochi minuti.', at: stamp(-1, 14) } } }, today),
    campaign(by('sassi-rent'), 7, { status: 'active', start: -4, days: 15, dailyCents: 300, format: 'brand', extra: { deliveryIssue: true } }, today),
    campaign(by('lingotto-noleggi'), 5, { status: 'draft', start: null, days: 7, dailyCents: 300, format: 'vehicle', extra: { review: { reason: 'Immagine di bassa qualità.', at: stamp(-4) } } }, today),
  );
  return out;
}

// Sessioni giornaliere per comune (organico, Google Ads, altro) e contatti
// organici: servono ai territori e alla dashboard traffico.
const WEIGHT = { 'it-milano': 10, 'it-roma': 12, 'it-napoli': 9, 'it-torino': 5, 'it-bologna': 4, 'it-firenze': 5, 'it-palermo': 4, 'it-bari': 3, 'it-venezia': 5, 'it-fiumicino': 4, 'it-catania': 3, 'it-genova': 3, 'it-cagliari': 2, 'it-olbia': 2, 'it-orio-al-serio': 0.3, 'it-positano': 3, 'it-capri': 3.5, 'it-como': 3, 'it-amalfi': 2.5 };

export function trafficFor(placeId, day, { paidShare = 0 } = {}) {
  const r = rng(`traffic:${placeId}:${day}`);
  const w = WEIGHT[placeId] || 0.6;
  const organic = around(r, 34 * w, 0.3);
  return { organic, google: paidShare > 0 ? around(r, organic * paidShare, 0.35) : 0, other: around(r, organic * 0.18, 0.5) };
}

export const placeWeight = (placeId) => WEIGHT[placeId] || 0.6;
export { PLACE_DATA };

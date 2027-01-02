// SOLO ANTEPRIMA ADV-07. Campagne dimostrative di AutoLuca: le nove di ADV-04
// più quattro campagne passate o in chiusura, per avere confronti con il
// periodo precedente, una campagna in scadenza e più veicoli in classifica.
import { demoCampaigns } from '../mockApi.js';
import { addDays, romeToday } from '../../services/campaignModel.js';

const area = (placeId, label, province, region, regionId, center, radiusKm) => ({ placeId, label, level: 'municipality', province, region, regionId, center, radiusKm });
const SESTO = area('it-sesto-san-giovanni', 'Sesto San Giovanni (MI)', 'MI', 'Lombardia', 'lom', [45.5350, 9.2370], 10);
const MILANO = area('it-milano', 'Milano (MI)', 'MI', 'Lombardia', 'lom', [45.4642, 9.1900], 20);
const MONZA = area('it-monza', 'Monza (MB)', 'MB', 'Lombardia', 'lom', [45.5845, 9.2744], 10);

export function demoHostCampaigns(hostId = 'autoluca') {
  const today = romeToday();
  const t = (d) => addDays(today, d);
  const stamp = (d) => `${t(d)}T09:00:00.000Z`;
  const period = (s, days) => ({ start: t(s), endExclusive: t(s + days) });
  const paid = (id, name, format, carIds, a, dailyCents, start, days, status, extra = {}) => ({
    id, hostId, revision: 4, name, format, carIds, status, area: a, dailyCents,
    creative: { title: '', description: '', cta: format === 'vehicle' ? 'check_availability' : 'see_cars', imageUrl: null, destination: format === 'vehicle' ? { type: 'vehicle', carId: carIds[0] } : { type: format === 'fleet' ? 'fleet' : 'store', carId: null } },
    schedule: { startMode: 'asap', startDate: null, days }, period: period(start, days), payment: { status: 'paid' },
    createdAt: stamp(start - 4), submittedAt: stamp(start - 3), updatedAt: stamp(Math.min(0, start + days)), ...extra,
  });
  return [
    ...demoCampaigns(hostId),
    paid('cmp-10', 'C3 · Milano Centrale', 'vehicle', ['c3'], MILANO, 500, -12, 15, 'active'),
    paid('cmp-11', 'Flotta · Monza estate', 'fleet', ['polo', 'c3'], MONZA, 1000, -58, 21, 'ended'),
    paid('cmp-12', 'Polo · Sesto', 'vehicle', ['polo'], SESTO, 300, -80, 30, 'ended'),
    paid('cmp-13', 'AutoLuca · Milano', 'brand', [], MILANO, 500, -44, 15, 'ended', { creative: { title: '', description: 'Auto pronte in 15 minuti a due passi dalla metro.', cta: 'visit_store', imageUrl: null, destination: { type: 'store', carId: null } } }),
  ];
}

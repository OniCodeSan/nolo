// Report scaricabile di una campagna (ADV-07A). Una riga per giorno più il
// totale. Solo dati del titolare: nessuna quota interna o dato di altri.
import { toCsv } from './csv.js';
import { fillSeries, metrics, addCounts, emptyCounts } from '../analytics/analyticsModel.js';

export const REPORT_COLUMNS = [
  { key: 'day', label: 'Giorno' },
  { key: 'impressions', label: 'Visualizzazioni', type: 'int' },
  { key: 'clicks', label: 'Clic sugli annunci', type: 'int' },
  { key: 'ctr', label: 'CTR %', type: 'percent' },
  { key: 'storeVisits', label: 'Visite alla vetrina', type: 'int' },
  { key: 'vehicleViews', label: 'Visite alla scheda', type: 'int' },
  { key: 'whatsapp', label: 'Clic WhatsApp', type: 'int' },
  { key: 'phone', label: 'Clic telefono', type: 'int' },
  { key: 'contacts', label: 'Azioni di contatto', type: 'int' },
  { key: 'spendCents', label: 'Valore erogato EUR', type: 'cents' },
  { key: 'cpaCents', label: 'Costo per contatto EUR', type: 'cents' },
];

export function campaignReportRows(report) {
  if (!report?.range) return [];
  const days = fillSeries(report.series, report.range).map(r => ({ ...r, ...metrics(r) }));
  const total = days.reduce((acc, r) => addCounts(acc, r), emptyCounts());
  return [...days, { day: 'Totale', ...total, ...metrics(total) }];
}

export function campaignReportCsv(report) {
  return toCsv(campaignReportRows(report), REPORT_COLUMNS);
}

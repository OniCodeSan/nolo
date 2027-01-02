// Regioni italiane per i filtri della sezione admin (id come adv.areas / places).
export const REGIONS = {
  abr: 'Abruzzo', bas: 'Basilicata', cal: 'Calabria', cam: 'Campania', emr: 'Emilia-Romagna',
  fvg: 'Friuli-Venezia Giulia', laz: 'Lazio', lig: 'Liguria', lom: 'Lombardia', mar: 'Marche',
  mol: 'Molise', pie: 'Piemonte', pug: 'Puglia', sar: 'Sardegna', sic: 'Sicilia', tos: 'Toscana',
  taa: 'Trentino-Alto Adige', umb: 'Umbria', vda: 'Valle d’Aosta', ven: 'Veneto',
};

export const PLACE_REGIONS = Object.entries(REGIONS).map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label, 'it'));

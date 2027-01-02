// Testi della vetrina in un namespace dedicato, per non toccare i file di lingua
// condivisi durante lo sviluppo parallelo. Le altre lingue ricadono
// sull'italiano (fallbackLng). Da spostare in src/i18n/locales/*.json quando
// Codex integra le rotte (vedi docs/adv/storefront-data-contract.md).

import i18n from '../../i18n/index.js';

export const NS = 'storefront';

const it = {
  verified: 'Verificato',
  verified_hint: 'Identità e documenti verificati da MoviQ',
  on_moviq_since: 'Su MoviQ da {{since}}',
  years_active_one: 'In attività da {{count}} anno',
  years_active_other: 'In attività da {{count}} anni',
  founded_in: 'Dal {{year}}',
  response_time: 'Risponde in {{time}}',
  whatsapp: 'WhatsApp',
  call: 'Chiama',
  share: 'Condividi',
  email: 'Email',
  link_copied: 'Link della vetrina copiato.',
  link_copy_failed: 'Non è stato possibile copiare il link.',
  share_title: '{{name}} su MoviQ',
  no_contacts: 'Contatti diretti non ancora disponibili.',
  contact_bar_label: 'Contatta {{name}}',

  about: 'Chi siamo',
  no_description: '{{name}} non ha ancora aggiunto una presentazione.',
  locations: 'Sedi',
  directions: 'Indicazioni',
  hours: 'Orari di apertura',
  open_now: 'Aperto ora · chiude alle {{time}}',
  closed_opens_today: 'Chiuso · apre alle {{time}}',
  closed_opens_day: 'Chiuso · apre {{day}} alle {{time}}',
  closed: 'Chiuso',
  today: 'oggi',
  hours_missing: 'Orari non indicati: contatta il noleggiatore.',
  reviews: 'Recensioni',
  reviews_count_one: '{{count}} recensione',
  reviews_count_other: '{{count}} recensioni',
  no_reviews: 'Ancora nessuna recensione su MoviQ.',
  demo_data: 'Dati dimostrativi',
  conditions: 'Condizioni di noleggio',
  payments: 'Metodi di pagamento',
  vat: 'P. IVA {{vat}}',

  featured: 'In evidenza',
  fleet: 'La flotta',
  fleet_count_one: '{{count}} auto',
  fleet_count_other: '{{count}} auto',
  dates_label: 'Date del noleggio',
  pickup: 'Ritiro',
  dropoff: 'Riconsegna',
  dates_hint: 'Le date passano alla scheda dell’auto e alla richiesta di prenotazione. La disponibilità la conferma il noleggiatore.',
  dates_clear: 'Togli date',
  all_categories: 'Tutte',
  price_max: 'Prezzo max',
  any_price: 'Qualsiasi',
  per_day: '/giorno',
  sort: 'Ordina',
  sort_featured: 'In evidenza',
  sort_price_asc: 'Prezzo crescente',
  sort_price_desc: 'Prezzo decrescente',
  feature_automatic: 'Automatico',
  feature_electric: 'Elettrica o ibrida',
  feature_seats7: '7+ posti',
  feature_noDeposit: 'Senza cauzione',
  results_one: '{{count}} auto trovata',
  results_other: '{{count}} auto trovate',
  no_match: 'Nessuna auto con questi filtri.',
  clear_filters: 'Togli i filtri',
  empty_fleet_title: 'Flotta in arrivo',
  empty_fleet_body: '{{name}} non ha ancora pubblicato auto su MoviQ. Puoi comunque contattarlo direttamente.',
  see_car: 'Vedi auto',
  from_price: 'da',
  seats: '{{count}} posti',

  breadcrumb: 'Percorso',
  not_found_title: 'Vetrina non trovata',
  not_found_body: 'L’indirizzo potrebbe essere cambiato o il noleggiatore non è più attivo.',
  back_search: 'Cerca un’auto',
  load_error: 'Non è stato possibile caricare la vetrina.',
  retry: 'Riprova',
  // Stessi id della tabella categories.
  categories: { citycar: 'Citycar', suv: 'SUV', elettrica: 'Elettrica', cabrio: 'Cabrio', furgone: 'Furgone', mensile: 'Lungo termine' },
  days: { mon: 'Lunedì', tue: 'Martedì', wed: 'Mercoledì', thu: 'Giovedì', fri: 'Venerdì', sat: 'Sabato', sun: 'Domenica' },
  days_short: { mon: 'lunedì', tue: 'martedì', wed: 'mercoledì', thu: 'giovedì', fri: 'venerdì', sat: 'sabato', sun: 'domenica' },
};

if (!i18n.hasResourceBundle('it', NS)) i18n.addResourceBundle('it', NS, it);

export default i18n;

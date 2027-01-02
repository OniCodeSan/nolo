// Testi pubblici degli annunci (le card compaiono nei risultati di ricerca, in
// tutte le lingue). Namespace dedicato come per la vetrina: le altre lingue
// ricadono sull'italiano finché i testi non passano in src/i18n/locales/*.json.
// Il backoffice "Pubblicità" usa testo italiano in linea, come il resto di /noleggia.

import i18n from '../../i18n/index.js';

export const NS = 'advertising';

const it = {
  sponsored: 'Sponsorizzato',
  sponsored_hint: 'Annuncio a pagamento di un noleggiatore MoviQ',
  per_day: '/giorno',
  from: 'da',
  cars_count_one: '{{count}} auto',
  cars_count_other: '{{count}} auto',
  verified: 'Verificato',
  cta: {
    learn_more: 'Scopri di più',
    see_cars: 'Vedi le auto',
    see_offer: 'Scopri l’offerta',
    visit_store: 'Visita l’autonoleggio',
    check_availability: 'Verifica disponibilità',
  },
};

if (!i18n.hasResourceBundle('it', NS)) i18n.addResourceBundle('it', NS, it);

export default i18n;

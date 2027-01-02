// Dati dimostrativi per l'anteprima locale di ADV-02. Mai importati dall'app
// principale: li registra solo src/features/storefront/preview/main.jsx.
// Immagini disegnate qui in SVG (nessun servizio esterno), numeri fittizi.

const svg = (markup) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;

const AUTOLUCA_LOGO = svg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<rect width="512" height="512" fill="#15110A"/>
<circle cx="256" cy="230" r="150" fill="#F5C518"/>
<text x="256" y="290" font-family="Arial Black,Arial,sans-serif" font-size="170" font-weight="900" fill="#15110A" text-anchor="middle">AL</text>
<text x="256" y="455" font-family="Arial,sans-serif" font-size="56" font-weight="700" fill="#FAF7F0" text-anchor="middle" letter-spacing="6">AUTOLUCA</text>
</svg>`);

const AUTOLUCA_COVER = svg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1800 600" preserveAspectRatio="xMidYMid slice">
<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FCE783"/><stop offset="1" stop-color="#F2EDDD"/></linearGradient></defs>
<rect width="1800" height="600" fill="url(#s)"/>
<circle cx="1420" cy="170" r="110" fill="#F5C518"/>
<g fill="#D4C9B1"><rect x="120" y="210" width="120" height="230"/><rect x="260" y="150" width="90" height="290"/><rect x="370" y="250" width="150" height="190"/><rect x="1080" y="230" width="110" height="210"/><rect x="1210" y="180" width="80" height="260"/><rect x="1560" y="240" width="140" height="200"/></g>
<rect y="440" width="1800" height="160" fill="#5B5246"/>
<g fill="#FAF7F0"><rect x="60" y="512" width="120" height="14" rx="7"/><rect x="320" y="512" width="120" height="14" rx="7"/><rect x="580" y="512" width="120" height="14" rx="7"/><rect x="1100" y="512" width="120" height="14" rx="7"/><rect x="1360" y="512" width="120" height="14" rx="7"/><rect x="1620" y="512" width="120" height="14" rx="7"/></g>
<g transform="translate(700 330)"><path d="M40 110 L80 40 Q95 15 130 15 L290 15 Q325 15 345 40 L395 110 Q440 115 440 150 L440 175 L0 175 L0 150 Q0 112 40 110Z" fill="#15110A"/><path d="M110 45 L140 30 L220 30 L220 100 L85 100Z M240 30 L300 30 Q320 30 335 48 L370 100 L240 100Z" fill="#FCE783" opacity=".85"/><circle cx="95" cy="178" r="42" fill="#15110A"/><circle cx="95" cy="178" r="18" fill="#F5C518"/><circle cx="345" cy="178" r="42" fill="#15110A"/><circle cx="345" cy="178" r="18" fill="#F5C518"/></g>
</svg>`);

const weekday = [{ from: '08:30', to: '13:00' }, { from: '15:00', to: '19:30' }];

export const DEMO_SETTINGS = {
  autoluca: {
    revision: 1,
    publishedAt: '2027-01-02T09:00:00.000Z',
    updatedAt: '2027-01-02T09:00:00.000Z',
    draft: null,
    published: {
      slug: 'autoluca-sesto',
      tagline: 'Auto pulite e pronte a Sesto San Giovanni, a due passi dalla metro.',
      description: 'Siamo un autonoleggio di famiglia. Noleggiamo city car e utilitarie per chi si muove a Milano e dintorni, anche per un solo giorno.\n\nConsegna gratuita alla stazione di Sesto FS e all’aeroporto di Linate con prenotazione del giorno prima.',
      foundedYear: 2016,
      logoUrl: AUTOLUCA_LOGO,
      coverUrl: AUTOLUCA_COVER,
      contacts: { whatsapp: '+39 333 000 0001', phone: '+39 02 0000 0001', email: '', showEmail: false },
      locations: [
        { label: 'Sede principale', address: 'Viale Italia 1', city: 'Sesto San Giovanni' },
        { label: 'Punto di consegna', address: 'Stazione Sesto FS', city: 'Sesto San Giovanni' },
      ],
      hours: { mon: weekday, tue: weekday, wed: weekday, thu: weekday, fri: weekday, sat: [{ from: '09:00', to: '13:00' }], sun: [] },
      featuredCarIds: ['c3'],
    },
  },
};
DEMO_SETTINGS.autoluca.draft = DEMO_SETTINGS.autoluca.published;

export const DEMO = {
  // Noleggiatore fittizio (non esiste nel database): nessuna auto, nessuna copertina.
  hosts: {
    'napoli-rent': {
      id: 'napoli-rent', name: 'Napoli Rent', city: 'Napoli', rating: 0, reviews_count: 0, since: 'dic 2026',
      response_time: null, verified: false, status: 'pending', description: null, logo_url: null,
      business_email: null, business_phone: '+39 081 000 0000', whatsapp: '+39 333 000 0002', vat_number: null, terms: null,
      payment_cards: [], payment_debit: false, payment_cash: true, payment_cash_limit_eur: 5000, payment_bank_transfer: false,
    },
  },
  cars: [],
  // Esempi mostrati con l'etichetta "Dati dimostrativi". In produzione solo recensioni reali.
  reviews: {
    autoluca: [
      { id: 'd1', author: 'Giulia', stars: 5, body: 'Auto consegnata in stazione all’orario concordato, tutto chiaro sul contratto.', date: 'dicembre 2026' },
      { id: 'd2', author: 'Marco', stars: 5, body: 'Risposta su WhatsApp in pochi minuti. Polo pulita e con il pieno.', date: 'novembre 2026' },
      { id: 'd3', author: 'Sara', stars: 4, body: 'Ottimo rapporto qualità prezzo per un weekend fuori Milano.', date: 'ottobre 2026' },
    ],
  },
};

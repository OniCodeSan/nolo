// Vetrina del noleggiatore (ADV-02). Punto d'ingresso per l'integrazione:
// vedi docs/adv/storefront-data-contract.md per rotte, menu e contratti.
import './i18n.js';

export { StorefrontPage } from './pages/StorefrontPage.jsx';
export { StorefrontEditor } from './pages/StorefrontEditor.jsx';
export { StorefrontView } from './components/StorefrontView.jsx';
export { configureStorefront, createBrowserStore, getPublicStorefront } from './services/storefrontService.js';
export { registerStorefrontSink, trackStorefront, STOREFRONT_EVENTS } from './services/tracking.js';
export { storefrontPath } from './services/storefrontModel.js';

// Pubblicità del noleggiatore (ADV-04). Punto d'ingresso per l'integrazione:
// rotte, menu e contratti in docs/adv/campaign-data-contract.md.
// I mock di preview/ NON sono esportati da qui e non entrano nella build.
import './i18n.js';

export { AdvHome } from './pages/AdvHome.jsx';
export { CampaignWizard } from './pages/CampaignWizard.jsx';
export { CampaignDetail } from './pages/CampaignDetail.jsx';

// Card per i risultati di ricerca (ADV-05).
export { SponsoredVehicleCard, SponsoredFleetCard, SponsoredBrandCard, SponsoredDisplayCard, SponsoredAd, SponsoredLabel } from './components/SponsoredCards.jsx';
export { AdPreview } from './components/AdPreview.jsx';

export { configureAdvertising, isAdvertisingAvailable, AdvError } from './services/campaignService.js';
export { buildAd, normalizeCampaign, destinationPath, FORMATS, STATUSES, STATUS_INFO, CTAS } from './services/campaignModel.js';
export { advPath, ADV_BASE } from './components/CampaignBits.jsx';

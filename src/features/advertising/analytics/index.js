// Dashboard pubblicitaria del noleggiatore (ADV-07A). Punto d'ingresso per
// l'integrazione: rotte e contratti in docs/adv/dashboard-data-contract.md.
// I mock di preview/ NON sono esportati da qui e non entrano nella build.
export { AdvStats } from './pages/AdvStats.jsx';
export { CampaignStats } from './pages/CampaignStats.jsx';
export { AdvPayments } from './pages/AdvPayments.jsx';
export { configureAnalytics, isAnalyticsAvailable } from './analyticsService.js';
export { statsPath } from './components/StatsBits.jsx';

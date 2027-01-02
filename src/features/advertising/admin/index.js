// Punto di ingresso della sezione "MoviQ Advertising" (ADV-07B/C/D).
// Integrazione (Codex):
//   import { AdvAdminRoutes, configureAdvAdmin } from './features/advertising/admin/index.js';
//   configureAdvAdmin({ api: <implementazione del contratto docs/adv/dashboard-data-contract.md> });
//   dentro <Route path="/admin" element={<AdminLayout …/>}>:  <Route path="adv/*" element={<AdvAdminRoutes T={T} />} />
//   e una voce { id: 'adv', l: 'Pubblicità', path: '/admin/adv', icon: 'sparkle' } nelle SECTIONS di AdminLayout.
export { AdvAdminRoutes } from './AdvAdminRoutes.jsx';
export { configureAdvAdmin, isAdvAdminAvailable } from './adminService.js';
export { ADV_ADMIN_BASE, SECTIONS as ADV_ADMIN_SECTIONS } from './adminModel.js';

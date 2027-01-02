// Centro guide per i noleggiatori (ADV-08). Punto d'ingresso per l'integrazione:
// istruzioni in docs/adv/adv-08-integrazione.md. Rotte pubbliche, da montare
// FUORI dal layout /noleggia (che richiede l'accesso):
//   <Route path="/noleggia/guide" element={<GuideCenter T={T} isDesktop={isDesktop} />} />
//   <Route path="/noleggia/guide/:slug" element={<GuidePage T={T} isDesktop={isDesktop} />} />
// L'anteprima (preview/) e gli strumenti (tools/) NON sono esportati da qui.
export { GuideCenter } from './pages/GuideCenter.jsx';
export { GuidePage } from './pages/GuidePage.jsx';
export { GUIDES_BASE, guidePath } from './guideModel.js';

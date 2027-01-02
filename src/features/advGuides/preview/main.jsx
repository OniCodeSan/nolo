// Entry point TEMPORANEO dell'anteprima ADV-08 (http://127.0.0.1:5182).
// Separato dall'app principale: non passa da src/App.jsx. Monta il centro guide
// (pubblico) e, per le schermate e i video, le stesse pagine del pannello
// noleggiatore del sito. Tutte le richieste passano dal gateway locale
// (preview/gateway.mjs): letture dal Supabase moviq-dev, scritture simulate.

import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, Link, useLocation, useNavigate } from 'react-router-dom';
import { T } from '../../../theme/tokens.js';
import { ConsentProvider } from '../../../state/ConsentContext.jsx';
import { ToastProvider } from '../../../state/ToastContext.jsx';
import { AuthProvider, useAuth } from '../../../state/AuthContext.jsx';
import { SearchProvider } from '../../../state/SearchContext.jsx';
import { Toaster } from '../../../components/Toaster.jsx';
import { AuthModal } from '../../../components/AuthModal.jsx';
import { SkeletonStyles } from '../../../components/Skeleton.jsx';
import { Button, H, Txt, Logo } from '../../../components/ui.jsx';
import { HostLayout } from '../../../routes/host/HostLayout.jsx';
import { HostDashboard } from '../../../routes/host/HostDashboard.jsx';
import { HostVehicles } from '../../../routes/host/HostVehicles.jsx';
import { HostVehicleForm } from '../../../routes/host/HostVehicleForm.jsx';
import { HostKYC } from '../../../routes/host/HostKYC.jsx';
import { HostProfile } from '../../../routes/host/HostProfile.jsx';
import { Vehicle } from '../../../routes/Vehicle.jsx';
import { useViewport } from '../../../hooks/useViewport.js';
import { supabase } from '../../../lib/supabase.js';
import i18n from '../../../i18n/index.js';
import { StorefrontPage, StorefrontEditor, configureStorefront } from '../../storefront/index.js';
import { databaseStore } from '../../storefront/services/databaseStore.js';
import { AdvHome, CampaignWizard, CampaignDetail, configureAdvertising } from '../../advertising/index.js';
import { AdvStats, CampaignStats, AdvPayments, configureAnalytics } from '../../advertising/analytics/index.js';
import { listMyCampaigns } from '../../advertising/services/campaignService.js';
import { createMockAdvApi } from '../../advertising/preview/mockApi.js';
import { mockPlaces } from '../../advertising/preview/mockPlaces.js';
import { createMockAnalyticsApi } from '../../advertising/preview/dashboard/mockAnalytics.js';
import { GuideCenter, GuidePage } from '../index.js';

i18n.changeLanguage('it');
document.documentElement.lang = 'it';

configureStorefront({ store: databaseStore });

async function ownCars(hostId) {
  const { data, error } = await supabase.from('cars_public').select('id').eq('host_id', hostId);
  if (error) throw error;
  return data || [];
}
// Pubblicità: API simulata di ADV-04 nel localStorage di questo browser,
// partendo senza campagne (come un noleggiatore alla prima campagna).
const { api, sim } = createMockAdvApi({ ownCars, seed: () => [] });
configureAdvertising({ api, places: mockPlaces });
configureAnalytics({ api: createMockAnalyticsApi({ getCampaigns: (hostId) => listMyCampaigns(hostId) }) });
window.__adv08 = { sim, supabase };

async function enter(as, path) {
  await supabase.auth.signOut({ scope: 'local' });
  const s = await fetch(`/__demo/session?as=${as}`).then(r => r.json());
  const { error } = await supabase.auth.setSession({ access_token: s.access_token, refresh_token: s.refresh_token });
  if (error) { alert(error.message); return; }
  window.location.assign(path);
}
async function resetAll(path = '/') {
  await fetch('/__demo/reset', { method: 'POST' });
  sim.reset('empty');
  await supabase.auth.signOut({ scope: 'local' });
  window.location.assign(path);
}
window.__adv08.enter = enter;
window.__adv08.resetAll = resetAll;

function Index() {
  const { user } = useAuth();
  const link = { fontFamily: T.fontBody, fontSize: 15, color: T.ink1 };
  return (
    <div style={{ maxWidth: 820, margin: '0 auto', padding: '32px 20px' }}>
      <H T={T} as="h1" size="h2">Anteprima ADV-08 · Guide per i noleggiatori</H>
      <Txt T={T} size={14} color={T.ink2} style={{ display: 'block', margin: '8px 0 20px', lineHeight: 1.5 }}>
        Il centro guide è pubblico. Per provare i flussi descritti nelle guide entra come noleggiatore dimostrativo:
        le letture arrivano dal Supabase locale, ogni salvataggio resta simulato in memoria nel server dell’anteprima.
      </Txt>
      <ul style={{ display: 'grid', gap: 8, padding: 0, listStyle: 'none', margin: '0 0 22px' }}>
        <li><Link to="/noleggia/guide" style={link}>Centro guide · /noleggia/guide</Link></li>
        <li><Link to="/noleggia/guide/iscrizione" style={link}>Guida all’iscrizione (senza accesso)</Link></li>
      </ul>
      <H T={T} as="h2" size="h4">Accesso dimostrativo (nessuna password)</H>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', margin: '10px 0 8px' }}>
        <Button T={T} variant="accent" size="sm" onClick={() => enter('nuovo', '/noleggia')} data-testid="enter-new">Nuovo noleggiatore</Button>
        <Button T={T} variant="outline" size="sm" onClick={() => enter('autoluca', '/noleggia')} data-testid="enter-autoluca">AutoLuca (verificato, 2 auto)</Button>
        <Button T={T} variant="ghost" size="sm" onClick={() => resetAll()}>Azzera dati simulati ed esci</Button>
      </div>
      <Txt T={T} size={13} color={T.ink2}>Sessione attuale: {user ? user.email : 'nessuna'}</Txt>
    </div>
  );
}

// Pannello dell'anteprima: simula l'esito della verifica fatta da MoviQ.
function DemoPanel() {
  const [open, setOpen] = useState(false);
  const btn = { padding: '6px 9px', fontSize: 12, borderRadius: 6, border: `1px solid ${T.line}`, background: T.surface, cursor: 'pointer', textAlign: 'left' };
  return (
    <div data-testid="demo-panel" style={{ position: 'fixed', right: 8, bottom: 8, zIndex: 300, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6, fontFamily: T.fontBody }}>
      {open && (
        <div style={{ width: 260, padding: 10, background: T.surface, border: `1px solid ${T.ink1}`, borderRadius: 10, boxShadow: T.sh.raised, display: 'grid', gap: 6 }}>
          <strong style={{ fontSize: 13 }}>Anteprima · simulazioni</strong>
          <button type="button" style={btn} data-testid="demo-approve" onClick={async () => { await fetch('/__demo/approve', { method: 'POST' }); window.location.reload(); }}>Approva la verifica (come farebbe MoviQ)</button>
          <button type="button" style={btn} onClick={() => resetAll()}>Azzera dati simulati ed esci</button>
          <Link to="/" style={{ fontSize: 12, color: T.ink1 }}>Indice dell’anteprima</Link>
        </div>
      )}
      <button type="button" onClick={() => setOpen(o => !o)} style={{ padding: '6px 11px', borderRadius: 999, border: `1px solid ${T.ink1}`, background: T.ink1, color: '#fff', cursor: 'pointer', fontSize: 12 }}>Anteprima</button>
    </div>
  );
}

// Stesso comportamento di App.jsx: ?accedi=noleggiatore apre l'accesso host.
function AuthDeepLink() {
  const { search, pathname } = useLocation();
  const { openAuthModal, isAuthed } = useAuth();
  useEffect(() => {
    const params = new URLSearchParams(search);
    const role = params.get('accedi');
    if (!role || isAuthed) return;
    if (role === 'noleggiatore' || role === 'host') openAuthModal('host');
    params.delete('accedi');
    window.history.replaceState(null, '', pathname + (params.toString() ? `?${params}` : ''));
  }, [search, isAuthed, pathname]);
  return null;
}

function TopBar({ isDesktop }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  return (
    <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 14, height: isDesktop ? 60 : 52, padding: isDesktop ? '0 28px' : '0 14px', borderBottom: `1px solid ${T.line}`, background: T.bg }}>
      <Link to="/noleggia/guide" aria-label="Guide MoviQ" style={{ textDecoration: 'none', color: T.ink1, display: 'flex' }}><Logo T={T} size={isDesktop ? 22 : 20} /></Link>
      <span style={{ flex: 1 }} />
      {user
        ? <Button T={T} variant="outline" size="sm" onClick={() => navigate('/noleggia')}>Il mio pannello</Button>
        : <Button T={T} variant="primary" size="sm" onClick={() => navigate('/noleggia?accedi=noleggiatore')}>Accedi</Button>}
    </div>
  );
}

const NotIncluded = ({ to, label }) => <Txt T={T} size={14} style={{ display: 'block', padding: 40 }}>Sezione non inclusa nell’anteprima ADV-08. <Link to={to}>{label}</Link></Txt>;

function Shell() {
  const { isDesktop } = useViewport();
  const { pathname } = useLocation();
  const guides = pathname.startsWith('/noleggia/guide');
  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', background: T.bg, color: T.ink1, fontFamily: T.fontBody }}>
      <SkeletonStyles T={T} />
      <AuthDeepLink />
      {(guides || pathname === '/') && <TopBar isDesktop={isDesktop} />}
      <main style={{ flex: 1, minHeight: 0, overflow: 'auto', display: 'flex', flexDirection: 'column' }}>
        <Routes>
          <Route path="/" element={<Index />} />
          <Route path="/noleggia/guide" element={<GuideCenter T={T} isDesktop={isDesktop} />} />
          <Route path="/noleggia/guide/:slug" element={<GuidePage T={T} isDesktop={isDesktop} />} />
          <Route path="/autonoleggio/:slug" element={<StorefrontPage T={T} />} />
          <Route path="/auto/:id" element={<Vehicle T={T} isDesktop={isDesktop} />} />
          <Route path="/noleggia" element={<HostLayout T={T} isDesktop={isDesktop} />}>
            <Route index element={<HostDashboard T={T} />} />
            <Route path="veicoli" element={<HostVehicles T={T} />} />
            <Route path="veicoli/nuovo" element={<HostVehicleForm T={T} mode="new" />} />
            <Route path="veicoli/:id" element={<HostVehicleForm T={T} mode="edit" />} />
            <Route path="verifica" element={<HostKYC T={T} />} />
            <Route path="profilo" element={<HostProfile T={T} />} />
            <Route path="vetrina" element={<StorefrontEditor T={T} />} />
            <Route path="adv" element={<AdvHome T={T} />} />
            <Route path="adv/statistiche" element={<AdvStats T={T} />} />
            <Route path="adv/pagamenti" element={<AdvPayments T={T} />} />
            <Route path="adv/nuova" element={<CampaignWizard T={T} />} />
            <Route path="adv/campagna/:id" element={<CampaignDetail T={T} />} />
            <Route path="adv/campagna/:id/statistiche" element={<CampaignStats T={T} />} />
            <Route path="adv/campagna/:id/modifica" element={<CampaignWizard T={T} />} />
            <Route path="*" element={<NotIncluded to="/noleggia" label="Torna al pannello" />} />
          </Route>
          <Route path="*" element={<NotIncluded to="/noleggia/guide" label="Vai alle guide" />} />
        </Routes>
      </main>
      <AuthModal T={T} isDesktop={isDesktop} />
      <Toaster T={T} />
      {!guides && <DemoPanel />}
    </div>
  );
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <ConsentProvider>
        <ToastProvider>
          <AuthProvider>
            <SearchProvider>
              <Shell />
            </SearchProvider>
          </AuthProvider>
        </ToastProvider>
      </ConsentProvider>
    </BrowserRouter>
  </StrictMode>,
);

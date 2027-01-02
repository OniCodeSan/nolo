// Entry point TEMPORANEO dell'anteprima ADV-07 (http://127.0.0.1:5180).
// Separato dall'app principale: non passa da src/App.jsx. Monta gli stessi
// HostLayout e AdminLayout del sito (senza modificarli). Campagne, statistiche,
// pagamenti e dati amministrativi sono SIMULATI in questo browser; profilo,
// auto, vetrina e permesso admin arrivano dal Supabase locale moviq-dev in sola lettura.

import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, Link, useNavigate, useSearchParams } from 'react-router-dom';
import { T } from '../../../../theme/tokens.js';
import { ConsentProvider } from '../../../../state/ConsentContext.jsx';
import { ToastProvider } from '../../../../state/ToastContext.jsx';
import { AuthProvider } from '../../../../state/AuthContext.jsx';
import { SearchProvider } from '../../../../state/SearchContext.jsx';
import { Toaster } from '../../../../components/Toaster.jsx';
import { AuthModal } from '../../../../components/AuthModal.jsx';
import { SkeletonStyles } from '../../../../components/Skeleton.jsx';
import { Button, H, Txt } from '../../../../components/ui.jsx';
import { HostLayout } from '../../../../routes/host/HostLayout.jsx';
import { AdminLayout } from '../../../../routes/admin/AdminLayout.jsx';
import { Vehicle } from '../../../../routes/Vehicle.jsx';
import { useViewport } from '../../../../hooks/useViewport.js';
import { supabase } from '../../../../lib/supabase.js';
import i18n from '../../../../i18n/index.js';
import { StorefrontPage, StorefrontEditor, configureStorefront } from '../../../storefront/index.js';
import { databaseStore } from '../../../storefront/services/databaseStore.js';
import { AdvHome, CampaignWizard, CampaignDetail, configureAdvertising } from '../../index.js';
import { AdvStats, CampaignStats, AdvPayments, configureAnalytics } from '../../analytics/index.js';
import { listMyCampaigns } from '../../services/campaignService.js';
import { createMockAdvApi } from '../mockApi.js';
import { mockPlaces } from '../mockPlaces.js';
import { createMockAnalyticsApi } from './mockAnalytics.js';
import { demoHostCampaigns } from './demoHost.js';

i18n.changeLanguage('it');
document.documentElement.lang = 'it';

configureStorefront({ store: databaseStore });

async function ownCars(hostId) {
  const { data, error } = await supabase.from('cars_public').select('id').eq('host_id', hostId);
  if (error) throw error;
  return data || [];
}

const SEED_KEY = 'moviq.adv.preview.seed';
const seedName = () => localStorage.getItem(SEED_KEY) || 'demo';
const { api, sim } = createMockAdvApi({ ownCars, seed: () => (seedName() === 'empty' ? [] : demoHostCampaigns('autoluca')) });
configureAdvertising({ api, places: mockPlaces });
const analytics = createMockAnalyticsApi({ getCampaigns: (hostId) => listMyCampaigns(hostId) });
configureAnalytics({ api: analytics });
window.__advMock = { api, sim, analytics };

function resetTo(seed, path = '/noleggia/adv') {
  localStorage.setItem(SEED_KEY, seed);
  sim.reset(seed);
  sessionStorage.removeItem('moviq.adv.stats.query');
  window.location.assign(path);
}

function Index() {
  const host = [
    ['/noleggia/adv', 'Pubblicità · panoramica, indicatori e suggerimenti'],
    ['/noleggia/adv/statistiche', 'Statistiche · grafici, campagne e veicoli'],
    ['/noleggia/adv/campagna/cmp-1/statistiche', 'Statistiche di una campagna attiva'],
    ['/noleggia/adv/pagamenti', 'Pagamenti'],
  ];
  return (
    <div style={{ maxWidth: 820, margin: '0 auto', padding: '32px 20px' }}>
      <H T={T} as="h1" size="h2">Anteprima ADV-07 · Dashboard pubblicitaria</H>
      <Txt T={T} size={14} color={T.ink2} style={{ display: 'block', margin: '8px 0 20px', lineHeight: 1.5 }}>
        Profilo, auto, vetrina e permesso di amministratore arrivano dal Supabase locale in sola lettura.
        Campagne, statistiche, pagamenti e dati economici sono simulati in questo browser.
      </Txt>
      <H T={T} as="h2" size="h4">Noleggiatore (host@moviq.test)</H>
      <ul style={{ display: 'grid', gap: 8, padding: 0, listStyle: 'none', margin: '10px 0 20px' }}>
        {host.map(([to, label]) => <li key={to}><Link to={to} style={{ fontFamily: T.fontBody, fontSize: 15, color: T.ink1 }}>{label}</Link></li>)}
      </ul>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <Button T={T} variant="outline" size="sm" onClick={() => resetTo('demo')}>Dati dimostrativi</Button>
        <Button T={T} variant="outline" size="sm" onClick={() => resetTo('empty')}>Nessuna campagna</Button>
      </div>
    </div>
  );
}

// Pannello "Simula MoviQ": dati di prova ed errori di rete, solo anteprima.
function Simulator() {
  const [open, setOpen] = useState(false);
  const btn = { padding: '5px 8px', fontSize: 11, borderRadius: 6, border: `1px solid ${T.line}`, background: T.surface, cursor: 'pointer' };
  return (
    <div data-testid="adv-sim" style={{ position: 'fixed', right: 8, top: 30, zIndex: 300, display: 'flex', flexDirection: 'column-reverse', alignItems: 'flex-end', fontFamily: T.fontMono, fontSize: 11 }}>
      {open && (
        <div style={{ width: 280, marginTop: 6, padding: 10, background: T.surface, border: `1px solid ${T.ink1}`, borderRadius: 10, boxShadow: T.sh.raised, display: 'grid', gap: 6 }}>
          <strong>Simula MoviQ (solo anteprima)</strong>
          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
            <button type="button" style={btn} onClick={() => resetTo('demo')}>Dati dimostrativi</button>
            <button type="button" style={btn} onClick={() => resetTo('empty')}>Nessuna campagna</button>
          </div>
          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
            <button type="button" style={btn} onClick={() => { sim.failNext('*'); alert('Le chiamate al backend falliranno finché non ripristini la rete.'); }}>Simula errore di rete</button>
            <button type="button" style={btn} onClick={() => { sim.restoreNetwork(); window.location.reload(); }}>Ripristina rete</button>
          </div>
        </div>
      )}
      <button type="button" onClick={() => setOpen(o => !o)} style={{ padding: '6px 10px', borderRadius: 999, border: `1px solid ${T.ink1}`, background: T.ink1, color: '#fff', cursor: 'pointer' }}>Simula MoviQ</button>
    </div>
  );
}

// Solo anteprima: accesso con token monouso generato dalla chiave locale
// (tests/dashboard.e2e.mjs). Nessuna password.
function TestLogin() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [msg, setMsg] = useState('Accesso in corso…');
  useEffect(() => {
    supabase.auth.signOut({ scope: 'local' }).finally(() =>
      supabase.auth.verifyOtp({ token_hash: params.get('token_hash'), type: 'magiclink' })
        .then(({ error }) => { if (error) setMsg(error.message); else navigate(params.get('next') || '/noleggia/adv', { replace: true }); }));
  }, []);
  return <Txt T={T} size={14} style={{ display: 'block', padding: 40 }}>{msg}</Txt>;
}

const NotIncluded = ({ to, label }) => <Txt T={T} size={14} style={{ display: 'block', padding: 40 }}>Sezione non inclusa nell’anteprima ADV-07. <Link to={to}>{label}</Link></Txt>;

function Shell() {
  const { isDesktop } = useViewport();
  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', background: T.bg, color: T.ink1, fontFamily: T.fontBody }}>
      <SkeletonStyles T={T} />
      <div style={{ background: '#ffe287', textAlign: 'center', font: '13px/26px Arial', flex: 'none' }}>
        MoviQ · Anteprima ADV-07 · Dati simulati · <Link to="/">Indice</Link> · <Link to="/noleggia/adv">Pubblicità</Link>
      </div>
      <main style={{ flex: 1, minHeight: 0, overflow: 'auto', display: 'flex', flexDirection: 'column' }}>
        <Routes>
          <Route path="/" element={<Index />} />
          <Route path="/accesso-test" element={<TestLogin />} />
          <Route path="/autonoleggio/:slug" element={<StorefrontPage T={T} />} />
          <Route path="/auto/:id" element={<Vehicle T={T} isDesktop={isDesktop} />} />
          <Route path="/noleggia" element={<HostLayout T={T} isDesktop={isDesktop} />}>
            <Route path="adv" element={<AdvHome T={T} />} />
            <Route path="adv/statistiche" element={<AdvStats T={T} />} />
            <Route path="adv/pagamenti" element={<AdvPayments T={T} />} />
            <Route path="adv/nuova" element={<CampaignWizard T={T} />} />
            <Route path="adv/campagna/:id" element={<CampaignDetail T={T} />} />
            <Route path="adv/campagna/:id/statistiche" element={<CampaignStats T={T} />} />
            <Route path="adv/campagna/:id/modifica" element={<CampaignWizard T={T} />} />
            <Route path="vetrina" element={<StorefrontEditor T={T} />} />
            <Route path="*" element={<NotIncluded to="/noleggia/adv" label="Vai a Pubblicità" />} />
          </Route>
          <Route path="/admin" element={<AdminLayout T={T} isDesktop={isDesktop} />}>
            <Route path="*" element={<NotIncluded to="/" label="Torna all’indice" />} />
          </Route>
          <Route path="*" element={<NotIncluded to="/" label="Torna all’indice" />} />
        </Routes>
      </main>
      <AuthModal T={T} isDesktop={isDesktop} />
      <Toaster T={T} />
      <Simulator />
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

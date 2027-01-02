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
import { StorefrontPage, StorefrontEditor, configureStorefront, getPublicStorefront } from '../../../storefront/index.js';
import { databaseStore } from '../../../storefront/services/databaseStore.js';
import { AdvHome, CampaignWizard, CampaignDetail, configureAdvertising } from '../../index.js';
import { AdvStats, CampaignStats, AdvPayments, configureAnalytics } from '../../analytics/index.js';
import { listMyCampaigns } from '../../services/campaignService.js';
import { AdvAdminRoutes, configureAdvAdmin } from '../../admin/index.js';
import { createMockAdvApi } from '../mockApi.js';
import { mockPlaces } from '../mockPlaces.js';
import { createMockAnalyticsApi } from './mockAnalytics.js';
import { demoHostCampaigns } from './demoHost.js';
import { createMockAdminApi } from './mockAdmin.js';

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
// Sezione admin: ruolo (Super Admin / amministratore) scelto nel pannello
// "Simula MoviQ"; operatore = utente della sessione Supabase locale.
const admin = createMockAdminApi({
  getOperator: async () => { const { data } = await supabase.auth.getSession(); const u = data.session?.user; return u ? { id: u.id, email: u.email } : null; },
  profileOf: async (hostId) => { const res = await getPublicStorefront(hostId); if (!res) return { brand: null, cars: [] }; const { cars, ...brand } = res.store; return { brand: { ...brand, slug: res.canonicalSlug }, cars }; },
  ensureHostSeed: () => sim.list(),
});
configureAdvAdmin({ api: admin.api });
window.__advMock = { api, sim, analytics, admin };

function resetTo(seed, path = '/noleggia/adv') {
  localStorage.setItem(SEED_KEY, seed);
  sim.reset(seed);
  admin.sim.reset();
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
  const adminLinks = [
    ['/admin/adv', 'Panoramica economica, commerciale e traffico'],
    ['/admin/adv/moderazione', 'Moderazione delle campagne in revisione'],
    ['/admin/adv/campagne', 'Tutte le campagne'],
    ['/admin/adv/inserzionisti', 'Inserzionisti'],
    ['/admin/adv/configurazione', 'Configurazione economica e simulatore (Super Admin)'],
    ['/admin/adv/territori', 'Territori (Super Admin)'],
    ['/admin/adv/google-ads', 'Google Ads, simulato (Super Admin)'],
    ['/admin/adv/contabilita', 'Contabilità (Super Admin)'],
    ['/admin/adv/anomalie', 'Anomalie'],
    ['/admin/adv/registro', 'Registro delle attività (Super Admin)'],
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
      <H T={T} as="h2" size="h4">MoviQ Advertising (admin@moviq.test · ruolo attuale: {admin.sim.role() === 'superadmin' ? 'Super Admin' : 'Amministratore'})</H>
      <ul style={{ display: 'grid', gap: 8, padding: 0, listStyle: 'none', margin: '10px 0 20px' }}>
        {adminLinks.map(([to, label]) => <li key={to}><Link to={to} style={{ fontFamily: T.fontBody, fontSize: 15, color: T.ink1 }}>{label}</Link></li>)}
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
          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', alignItems: 'center' }} data-testid="adv-sim-role">
            <span>Ruolo admin:</span>
            {[['superadmin', 'Super Admin'], ['admin', 'Amministratore']].map(([r, l]) => (
              <button key={r} type="button" aria-pressed={admin.sim.role() === r} style={{ ...btn, fontWeight: admin.sim.role() === r ? 700 : 400, background: admin.sim.role() === r ? T.accent : T.surface }} onClick={() => { admin.sim.setRole(r); window.location.reload(); }}>{l}</button>
            ))}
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
        MoviQ · Anteprima ADV-07 · Dati simulati · <Link to="/">Indice</Link> · <Link to="/noleggia/adv">Pubblicità</Link> · <Link to="/admin/adv">Admin</Link>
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
            <Route path="adv/*" element={<AdvAdminRoutes T={T} />} />
            <Route path="*" element={<NotIncluded to="/admin/adv" label="Vai a MoviQ Advertising" />} />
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

// Entry point TEMPORANEO dell'anteprima ADV-02 (http://127.0.0.1:5176).
// Separato dall'app principale: non passa da src/App.jsx. Da rimuovere quando
// Codex integra le rotte (docs/adv/storefront-data-contract.md).

import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, Link, Outlet, useNavigate, useSearchParams } from 'react-router-dom';
import { T } from '../../../theme/tokens.js';
import { ConsentProvider } from '../../../state/ConsentContext.jsx';
import { ToastProvider } from '../../../state/ToastContext.jsx';
import { AuthProvider, useAuth } from '../../../state/AuthContext.jsx';
import { SearchProvider } from '../../../state/SearchContext.jsx';
import { Toaster } from '../../../components/Toaster.jsx';
import { AuthModal } from '../../../components/AuthModal.jsx';
import { SkeletonStyles } from '../../../components/Skeleton.jsx';
import { Button, H, Txt } from '../../../components/ui.jsx';
import { Vehicle } from '../../../routes/Vehicle.jsx';
import { useViewport } from '../../../hooks/useViewport.js';
import { supabase } from '../../../lib/supabase.js';
import { getMyHost } from '../../../services/cars.js';
import i18n from '../../../i18n/index.js';
import { langFromPath } from '../../../i18n/langs.js';
import { StorefrontPage, StorefrontEditor, configureStorefront, createBrowserStore, registerStorefrontSink } from '../index.js';
import { DEMO, DEMO_SETTINGS } from '../services/demoData.js';

// Come src/main.jsx: la lingua segue l'URL, non il browser.
const LANG = langFromPath(window.location.pathname);
i18n.changeLanguage(LANG);
document.documentElement.lang = LANG;

const store = createBrowserStore(window.localStorage, DEMO_SETTINGS);
configureStorefront({ store, demo: DEMO });

// Registro eventi ADV visibile in pagina (e in window.__storefrontEvents per i test).
window.__storefrontEvents = [];
const listeners = new Set();
registerStorefrontSink((e) => {
  window.__storefrontEvents.push(e);
  listeners.forEach(fn => fn([...window.__storefrontEvents]));
});

function EventLog() {
  const [events, setEvents] = useState([]);
  const [open, setOpen] = useState(false);
  useEffect(() => { listeners.add(setEvents); return () => listeners.delete(setEvents); }, []);
  return (
    <div style={{ position: 'fixed', right: 8, top: 30, zIndex: 90, fontFamily: T.fontMono, fontSize: 11 }}>
      <button type="button" onClick={() => setOpen(o => !o)} style={{ padding: '6px 10px', borderRadius: 999, border: `1px solid ${T.ink1}`, background: T.ink1, color: '#fff', cursor: 'pointer' }}>
        Eventi ADV · {events.length}
      </button>
      {open && (
        <ol data-testid="sf-event-log" style={{ margin: '6px 0 0', padding: 10, width: 300, maxHeight: 260, overflow: 'auto', background: T.surface, border: `1px solid ${T.line}`, borderRadius: 10, boxShadow: T.sh.raised, listStyle: 'decimal inside' }}>
          {events.slice().reverse().map(e => (
            <li key={e.eventId} style={{ marginBottom: 4 }}>{e.kind}{e.carId ? ` · ${e.carId}` : ''} · {e.source}{e.campaignId ? ` · ${e.campaignId}` : ''}</li>
          ))}
          {!events.length && <li style={{ listStyle: 'none', color: T.ink3 }}>Nessun evento</li>}
        </ol>
      )}
    </div>
  );
}

function Index() {
  const links = [
    ['/autonoleggio/autoluca-sesto', 'AutoLuca · vetrina personalizzata, flotta di 2 auto, recensioni dimostrative'],
    ['/autonoleggio/greencar', 'GreenCar MI · solo dati del profilo, senza copertina'],
    ['/autonoleggio/napoli-rent', 'Napoli Rent · noleggiatore dimostrativo senza auto'],
    ['/autonoleggio/autoluca-sesto?cmp=demo-cmp-1&dlv=demo-dlv-1&utm_source=moviq&utm_medium=sponsored', 'AutoLuca · arrivo da una campagna (parametri ADV)'],
    ['/autonoleggio/non-esiste', 'Vetrina inesistente'],
    ['/noleggia/vetrina', 'Backoffice · La mia vetrina (accesso come noleggiatore AutoLuca)'],
  ];
  return (
    <div style={{ maxWidth: 760, margin: '0 auto', padding: '32px 20px' }}>
      <H T={T} as="h1" size="h2">Anteprima ADV-02 · Vetrina</H>
      <Txt T={T} size={14} color={T.ink2} style={{ display: 'block', margin: '8px 0 20px', lineHeight: 1.5 }}>
        Supabase locale moviq-dev in sola lettura. Le impostazioni della vetrina sono simulate in questo browser.
      </Txt>
      <ul style={{ display: 'grid', gap: 10, padding: 0, listStyle: 'none' }}>
        {links.map(([to, label]) => (
          <li key={to}><Link to={to} style={{ fontFamily: T.fontBody, fontSize: 15, color: T.ink1 }}>{label}</Link></li>
        ))}
      </ul>
      <Button T={T} variant="outline" size="sm" style={{ marginTop: 20 }} onClick={() => { store.reset(); window.location.reload(); }}>
        Ripristina i dati dimostrativi
      </Button>
    </div>
  );
}

// Stesso contratto di HostLayout: <Outlet context={{ host, setHost, isDesktop }} />.
function HostShell() {
  const { user, loading, openAuthModal, isHost } = useAuth();
  const { isDesktop } = useViewport();
  const [host, setHost] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => {
    if (!user) { setHost(null); return; }
    getMyHost(user.id).then(setHost).catch(e => setError(e.message));
  }, [user?.id]);
  if (loading) return null;
  if (!user || !isHost) {
    return (
      <div style={{ padding: 40, display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'flex-start' }}>
        <Txt T={T} size={14}>Accedi come noleggiatore per modificare la vetrina.</Txt>
        <Button T={T} variant="primary" onClick={() => openAuthModal('host')}>Accedi come noleggiatore</Button>
      </div>
    );
  }
  if (error) return <Txt T={T} size={14} color={T.alert} style={{ display: 'block', padding: 40 }}>{error}</Txt>;
  if (!host) return <Txt T={T} size={14} color={T.ink3} style={{ display: 'block', padding: 40 }}>Carico il profilo…</Txt>;
  return <Outlet context={{ host, setHost, isDesktop }} />;
}

// Solo anteprima: accesso con un token monouso generato dalla chiave locale
// (src/features/storefront/tests/preview.e2e.mjs). Nessuna password.
function TestLogin() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [msg, setMsg] = useState('Accesso in corso…');
  useEffect(() => {
    supabase.auth.verifyOtp({ token_hash: params.get('token_hash'), type: 'magiclink' })
      .then(({ error }) => { if (error) setMsg(error.message); else navigate(params.get('next') || '/noleggia/vetrina', { replace: true }); });
  }, []);
  return <Txt T={T} size={14} style={{ display: 'block', padding: 40 }}>{msg}</Txt>;
}

function Shell() {
  const { isDesktop } = useViewport();
  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', background: T.bg, color: T.ink1, fontFamily: T.fontBody, maxWidth: isDesktop ? '100%' : 560, margin: '0 auto', width: '100%' }}>
      <SkeletonStyles T={T} />
      <div style={{ background: '#ffe287', textAlign: 'center', font: '13px/26px Arial', flex: 'none' }}>
        MoviQ · Anteprima ADV-02 · Dati locali · <Link to="/">Indice</Link> · <Link to="/noleggia/vetrina">La mia vetrina</Link>
      </div>
      <main style={{ flex: 1, minHeight: 0, overflow: 'auto', display: 'flex', flexDirection: 'column' }}>
        <Routes>
          <Route path="/" element={<Index />} />
          <Route path="/autonoleggio/:slug" element={<StorefrontPage T={T} />} />
          <Route path="/auto/:id" element={<Vehicle T={T} isDesktop={isDesktop} />} />
          <Route path="/accesso-test" element={<TestLogin />} />
          <Route path="/noleggia" element={<HostShell />}>
            <Route path="vetrina" element={<StorefrontEditor T={T} />} />
          </Route>
          <Route path="*" element={<Txt T={T} size={14} style={{ display: 'block', padding: 40 }}>Pagina non inclusa nell’anteprima ADV-02. <Link to="/">Torna all’indice</Link></Txt>} />
        </Routes>
      </main>
      <AuthModal T={T} isDesktop={isDesktop} />
      <Toaster T={T} />
      <EventLog />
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

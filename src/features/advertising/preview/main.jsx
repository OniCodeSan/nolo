// Entry point TEMPORANEO dell'anteprima ADV-04 (http://127.0.0.1:5178).
// Separato dall'app principale: non passa da src/App.jsx. Usa lo stesso
// HostLayout del backoffice (senza modificarlo). Le campagne sono simulate in
// localStorage (mockApi.js); profilo, auto e vetrina arrivano dal Supabase
// locale moviq-dev in sola lettura.

import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, Link, useNavigate, useSearchParams } from 'react-router-dom';
import { T } from '../../../theme/tokens.js';
import { ConsentProvider } from '../../../state/ConsentContext.jsx';
import { ToastProvider } from '../../../state/ToastContext.jsx';
import { AuthProvider } from '../../../state/AuthContext.jsx';
import { SearchProvider } from '../../../state/SearchContext.jsx';
import { Toaster } from '../../../components/Toaster.jsx';
import { AuthModal } from '../../../components/AuthModal.jsx';
import { SkeletonStyles } from '../../../components/Skeleton.jsx';
import { Button, H, Txt } from '../../../components/ui.jsx';
import { HostLayout } from '../../../routes/host/HostLayout.jsx';
import { Vehicle } from '../../../routes/Vehicle.jsx';
import { useViewport } from '../../../hooks/useViewport.js';
import { supabase } from '../../../lib/supabase.js';
import i18n from '../../../i18n/index.js';
import { StorefrontPage, configureStorefront } from '../../storefront/index.js';
import { databaseStore } from '../../storefront/services/databaseStore.js';
import { AdvHome, CampaignWizard, CampaignDetail, configureAdvertising, STATUS_INFO } from '../index.js';
import { createMockAdvApi, demoCampaigns } from './mockApi.js';
import { mockPlaces } from './mockPlaces.js';

i18n.changeLanguage('it');
document.documentElement.lang = 'it';

// Vetrina: stesso adapter Supabase dell'integrazione di Codex (lettura).
configureStorefront({ store: databaseStore });

async function ownCars(hostId) {
  const { data, error } = await supabase.from('cars_public').select('id').eq('host_id', hostId);
  if (error) throw error;
  return data || [];
}

const { api, sim } = createMockAdvApi({ ownCars, seed: () => demoCampaigns('autoluca') });
configureAdvertising({ api, places: mockPlaces });
window.__advMock = { api, sim };

function Index() {
  const reset = (seed) => { sim.reset(seed); window.location.assign('/noleggia/adv'); };
  const links = [
    ['/noleggia/adv', 'Pubblicità · elenco e riepilogo'],
    ['/noleggia/adv/nuova', 'Crea sponsorizzazione (5 passaggi)'],
    ['/noleggia/adv/campagna/cmp-4', 'Campagna approvata, in attesa di pagamento'],
    ['/noleggia/adv/campagna/cmp-8', 'Bozza non approvata, con motivo'],
  ];
  return (
    <div style={{ maxWidth: 760, margin: '0 auto', padding: '32px 20px' }}>
      <H T={T} as="h1" size="h2">Anteprima ADV-04 · Campagne</H>
      <Txt T={T} size={14} color={T.ink2} style={{ display: 'block', margin: '8px 0 20px', lineHeight: 1.5 }}>
        Accesso come noleggiatore AutoLuca del Supabase locale. Auto e vetrina sono dati locali reali in sola lettura;
        campagne, luoghi, moderazione e statistiche sono simulati in questo browser.
      </Txt>
      <ul style={{ display: 'grid', gap: 10, padding: 0, listStyle: 'none' }}>
        {links.map(([to, label]) => <li key={to}><Link to={to} style={{ fontFamily: T.fontBody, fontSize: 15, color: T.ink1 }}>{label}</Link></li>)}
      </ul>
      <div style={{ display: 'flex', gap: 10, marginTop: 20, flexWrap: 'wrap' }}>
        <Button T={T} variant="outline" size="sm" onClick={() => reset('demo')}>Dati dimostrativi (9 campagne, tutti gli stati)</Button>
        <Button T={T} variant="outline" size="sm" onClick={() => reset('empty')}>Nessuna campagna</Button>
      </div>
    </div>
  );
}

// Pannello "Simula MoviQ": moderazione, pagamento e calendario, solo anteprima.
function Simulator() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [id, setId] = useState('');
  const [reason, setReason] = useState('La grafica non è leggibile su smartphone.');
  const refresh = () => { const l = sim.list(); setItems(l); if (!l.find(x => x.id === id)) setId(l[0]?.id || ''); };
  useEffect(() => { if (open) refresh(); }, [open]);
  const act = (a) => { if (sim.transition(id, a, reason)) window.location.reload(); else alert('Passaggio non consentito da questo stato.'); };
  const btn = { padding: '5px 8px', fontSize: 11, borderRadius: 6, border: `1px solid ${T.line}`, background: T.surface, cursor: 'pointer' };
  return (
    <div data-testid="adv-sim" style={{ position: 'fixed', right: 8, top: 30, zIndex: 300, display: 'flex', flexDirection: 'column-reverse', alignItems: 'flex-end', fontFamily: T.fontMono, fontSize: 11 }}>
      {open && (
        <div style={{ width: 300, marginTop: 6, padding: 10, background: T.surface, border: `1px solid ${T.ink1}`, borderRadius: 10, boxShadow: T.sh.raised, display: 'grid', gap: 6 }}>
          <strong>Simula MoviQ (solo anteprima)</strong>
          <select aria-label="Campagna da simulare" value={id} onChange={(e) => setId(e.target.value)}>
            {items.map(c => <option key={c.id} value={c.id}>{c.id} · {STATUS_INFO[c.status].label} · {c.name || '—'}</option>)}
          </select>
          <input aria-label="Motivo" value={reason} onChange={(e) => setReason(e.target.value)} />
          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
            {[['approve', 'Approva'], ['reject', 'Rifiuta'], ['pay', 'Simula pagamento'], ['activate', 'Avvia'], ['suspend', 'Sospendi'], ['end', 'Termina']].map(([a, l]) => (
              <button key={a} type="button" style={btn} onClick={() => act(a)}>{l}</button>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 4 }}>
            <button type="button" style={btn} onClick={() => { sim.failNext('*'); alert('Le chiamate al backend falliranno finché non ripristini la rete.'); }}>Simula errore di rete</button>
            <button type="button" style={btn} onClick={() => sim.restoreNetwork()}>Ripristina rete</button>
          </div>
        </div>
      )}
      <button type="button" onClick={() => setOpen(o => !o)} style={{ padding: '6px 10px', borderRadius: 999, border: `1px solid ${T.ink1}`, background: T.ink1, color: '#fff', cursor: 'pointer' }}>
        Simula MoviQ
      </button>
    </div>
  );
}

// Solo anteprima: accesso con token monouso generato dalla chiave locale
// (tests/preview.e2e.mjs). Nessuna password.
function TestLogin() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [msg, setMsg] = useState('Accesso in corso…');
  useEffect(() => {
    supabase.auth.verifyOtp({ token_hash: params.get('token_hash'), type: 'magiclink' })
      .then(({ error }) => { if (error) setMsg(error.message); else navigate(params.get('next') || '/noleggia/adv', { replace: true }); });
  }, []);
  return <Txt T={T} size={14} style={{ display: 'block', padding: 40 }}>{msg}</Txt>;
}

function Shell() {
  const { isDesktop } = useViewport();
  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', background: T.bg, color: T.ink1, fontFamily: T.fontBody }}>
      <SkeletonStyles T={T} />
      <div style={{ background: '#ffe287', textAlign: 'center', font: '13px/26px Arial', flex: 'none' }}>
        MoviQ · Anteprima ADV-04 · Campagne simulate · <Link to="/">Indice</Link> · <Link to="/noleggia/adv">Pubblicità</Link>
      </div>
      <main style={{ flex: 1, minHeight: 0, overflow: 'auto', display: 'flex', flexDirection: 'column' }}>
        <Routes>
          <Route path="/" element={<Index />} />
          <Route path="/accesso-test" element={<TestLogin />} />
          <Route path="/autonoleggio/:slug" element={<StorefrontPage T={T} />} />
          <Route path="/auto/:id" element={<Vehicle T={T} isDesktop={isDesktop} />} />
          <Route path="/noleggia" element={<HostLayout T={T} isDesktop={isDesktop} />}>
            <Route path="adv" element={<AdvHome T={T} />} />
            <Route path="adv/nuova" element={<CampaignWizard T={T} />} />
            <Route path="adv/campagna/:id" element={<CampaignDetail T={T} />} />
            <Route path="adv/campagna/:id/modifica" element={<CampaignWizard T={T} />} />
            <Route path="*" element={<Txt T={T} size={14} style={{ display: 'block', padding: 40 }}>Sezione del backoffice non inclusa nell’anteprima ADV-04. <Link to="/noleggia/adv">Vai a Pubblicità</Link></Txt>} />
          </Route>
          <Route path="*" element={<Txt T={T} size={14} style={{ display: 'block', padding: 40 }}>Pagina non inclusa nell’anteprima ADV-04. <Link to="/">Torna all’indice</Link></Txt>} />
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

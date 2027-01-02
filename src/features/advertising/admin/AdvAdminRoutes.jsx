import { Link, Route, Routes } from 'react-router-dom';
import { Txt } from '../../../components/ui.jsx';
import { AdvAdminLayout, Gate, useAdvAdmin } from './AdvAdminLayout.jsx';
import { AdminPage } from './components/AdminBits.jsx';
import { AdminAdvDashboard } from './pages/AdminAdvDashboard.jsx';
import { AdminAdvModeration } from './pages/AdminAdvModeration.jsx';
import { AdminAdvCampaigns, AdminAdvCampaign } from './pages/AdminAdvCampaigns.jsx';
import { AdminAdvAdvertisers } from './pages/AdminAdvAdvertisers.jsx';
import { AdminAdvConfig } from './pages/AdminAdvConfig.jsx';
import { AdminAdvTerritories } from './pages/AdminAdvTerritories.jsx';
import { AdminAdvGoogleAds } from './pages/AdminAdvGoogleAds.jsx';

// Rotte della sezione "MoviQ Advertising". Da montare dentro /admin:
//   <Route path="adv/*" element={<AdvAdminRoutes T={T} />} />
// AdminLayout resta invariato e verifica già profiles.is_admin.

function NotFound() {
  const { T, isDesktop } = useAdvAdmin();
  return (
    <AdminPage T={T} isDesktop={isDesktop} title="Pagina non trovata">
      <Txt T={T} size={14}><Link to="/admin/adv">Torna alla panoramica</Link></Txt>
    </AdminPage>
  );
}

function Pending({ title }) {
  const { T, isDesktop } = useAdvAdmin();
  return <AdminPage T={T} isDesktop={isDesktop} title={title}><Txt T={T} size={14} color={T.ink2}>Sezione in preparazione.</Txt></AdminPage>;
}

export function AdvAdminRoutes({ T }) {
  return (
    <Routes>
      <Route element={<AdvAdminLayout T={T} />}>
        <Route index element={<Gate section="dashboard"><AdminAdvDashboard /></Gate>} />
        <Route path="moderazione" element={<Gate section="moderation"><AdminAdvModeration /></Gate>} />
        <Route path="campagne" element={<Gate section="campaigns"><AdminAdvCampaigns /></Gate>} />
        <Route path="campagne/:id" element={<Gate section="campaigns"><AdminAdvCampaign /></Gate>} />
        <Route path="inserzionisti" element={<Gate section="advertisers"><AdminAdvAdvertisers /></Gate>} />
        <Route path="territori" element={<Gate section="territories"><AdminAdvTerritories /></Gate>} />
        <Route path="google-ads" element={<Gate section="google"><AdminAdvGoogleAds /></Gate>} />
        <Route path="contabilita" element={<Gate section="accounting"><Pending title="Contabilità" /></Gate>} />
        <Route path="configurazione" element={<Gate section="config"><AdminAdvConfig /></Gate>} />
        <Route path="anomalie" element={<Gate section="anomalies"><Pending title="Anomalie" /></Gate>} />
        <Route path="registro" element={<Gate section="audit"><Pending title="Registro" /></Gate>} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}

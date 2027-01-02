import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button, H, Txt } from '../../../components/ui.jsx';
import { SkelLine } from '../../../components/Skeleton.jsx';
import { useAsync } from '../../../hooks/useAsync.js';
import { useViewport } from '../../../hooks/useViewport.js';
import { useSeo } from '../../../lib/seo.js';
import { events as analyticsEvents, track as analyticsTrack } from '../../../lib/analytics.js';
import { getPublicStorefront, storefrontConfig } from '../services/storefrontService.js';
import { seoMeta, storefrontJsonLd, breadcrumbItems, storefrontPath, SITE_URL } from '../services/storefrontModel.js';
import { campaignContext, registerStorefrontSink, trackStorefront } from '../services/tracking.js';
import { StorefrontView } from '../components/StorefrontView.jsx';
import { NS } from '../i18n.js';

// Analytics di prodotto esistenti (rispettano il consenso, no-op senza chiavi).
// WhatsApp e telefono usano gli stessi eventi della scheda veicolo, con
// source=storefront: un clic, un evento.
let analyticsSinkInstalled = false;
function installAnalyticsSink() {
  if (analyticsSinkInstalled) return;
  analyticsSinkInstalled = true;
  registerStorefrontSink((e) => {
    const props = { host_id: e.hostId, car_id: e.carId || undefined, source: 'storefront', campaign_id: e.campaignId || undefined, traffic_source: e.source };
    if (e.kind === 'whatsapp_click') analyticsEvents.leadWhatsappClick(props);
    else if (e.kind === 'phone_click') analyticsEvents.leadCallClick(props);
    else analyticsTrack(e.kind === 'storefront_view' ? 'storefront_view' : `storefront_${e.kind}`, props);
  });
}

function graphJsonLd(store) {
  const strip = ({ '@context': _c, ...rest }) => rest;
  const crumbs = breadcrumbItems(store);
  return {
    '@context': 'https://schema.org',
    '@graph': [
      strip(storefrontJsonLd(store)),
      {
        '@type': 'BreadcrumbList',
        itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: `${SITE_URL}${c.path}` })),
      },
    ],
  };
}

function StorefrontSkeleton({ T, isDesktop }) {
  return (
    <div aria-busy="true" style={{ maxWidth: 1180, margin: '0 auto', padding: isDesktop ? '20px 32px' : 0, width: '100%', boxSizing: 'border-box' }}>
      <div className="moviq-skel" style={{ height: isDesktop ? 300 : 168, borderRadius: isDesktop ? T.r.xl : 0 }} />
      <div style={{ padding: isDesktop ? '24px 0' : 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <SkelLine T={T} w="50%" h={28} />
        <SkelLine T={T} w="30%" h={14} />
        <div style={{ display: 'grid', gridTemplateColumns: isDesktop ? 'repeat(3, 1fr)' : '1fr', gap: 16, marginTop: 20 }}>
          {[0, 1, 2].map(i => <div key={i} className="moviq-skel" style={{ height: 240, borderRadius: T.r.lg }} />)}
        </div>
      </div>
    </div>
  );
}

function Message({ T, title, body, action }) {
  return (
    <div style={{ padding: '64px 24px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
      <H T={T} as="h1" size="h3">{title}</H>
      <Txt T={T} size={14} color={T.ink2} style={{ maxWidth: 420, lineHeight: 1.5 }}>{body}</Txt>
      {action}
    </div>
  );
}

export function StorefrontPage({ T }) {
  const { t } = useTranslation(NS);
  const { slug } = useParams();
  const { search } = useLocation();
  const navigate = useNavigate();
  const { isDesktop } = useViewport();
  const [attempt, setAttempt] = useState(0);
  const q = useAsync(() => getPublicStorefront(slug), [slug, attempt]);
  const data = q.data;
  const store = data?.store || null;

  // Indirizzo personalizzato: /autonoleggio/<id> porta allo slug scelto.
  useEffect(() => {
    if (data && data.canonicalSlug !== slug) navigate(storefrontPath(data.canonicalSlug) + search, { replace: true });
  }, [data, slug]);

  const meta = useMemo(() => (store ? seoMeta(store) : null), [store]);
  useSeo(store ? {
    title: meta.title,
    description: meta.description,
    image: store.coverUrl || store.logoUrl || undefined,
    path: storefrontPath(data.canonicalSlug),
    jsonLd: graphJsonLd(store),
  } : {
    title: q.loading ? undefined : t('not_found_title'),
    path: storefrontPath(slug),
    noindex: !q.loading,
  });

  const campaign = useMemo(() => (store ? campaignContext(store.hostId) : {}), [store?.hostId]);
  const track = useCallback((kind, extra = {}) => {
    if (!store) return;
    trackStorefront(kind, { hostId: store.hostId, campaign, ...extra });
  }, [store?.hostId, campaign]);

  const viewed = useRef(null);
  useEffect(() => {
    if (!store || viewed.current === store.hostId || data.canonicalSlug !== slug) return;
    viewed.current = store.hostId;
    installAnalyticsSink();
    track('storefront_view');
  }, [store?.hostId, slug]);

  if (q.loading) return <StorefrontSkeleton T={T} isDesktop={isDesktop} />;
  if (q.error) {
    return <Message T={T} title={t('load_error')} body={q.error.message}
      action={<Button T={T} variant="primary" onClick={() => setAttempt(n => n + 1)}>{t('retry')}</Button>} />;
  }
  if (!store) {
    return <Message T={T} title={t('not_found_title')} body={t('not_found_body')}
      action={<Button T={T} variant="accent" onClick={() => navigate('/cerca')}>{t('back_search')}</Button>} />;
  }
  return <StorefrontView T={T} store={store} reviews={data.reviews} demoReviews={!!storefrontConfig().demo?.reviews?.[store.hostId]} isDesktop={isDesktop} track={track} />;
}

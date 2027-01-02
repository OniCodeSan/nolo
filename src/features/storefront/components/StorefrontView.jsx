import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../../components/icons.jsx';
import { Txt } from '../../../components/ui.jsx';
import { breadcrumbItems } from '../services/storefrontModel.js';
import { StorefrontHero } from './StorefrontHero.jsx';
import { VehicleCatalog } from './VehicleCatalog.jsx';
import { ContactBar, ContactButtons } from './ContactActions.jsx';
import { AboutSection, LocationsSection, HoursSection, ReviewsSection, PoliciesSection, Section } from './InfoSections.jsx';
import { NS } from '../i18n.js';

function Breadcrumbs({ T, store }) {
  const { t } = useTranslation(NS);
  const items = breadcrumbItems(store);
  return (
    <nav aria-label={t('breadcrumb')}>
      <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
        {items.map((it, i) => (
          <li key={it.path} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            {i < items.length - 1
              ? <Link to={it.path} style={{ fontFamily: T.fontBody, fontSize: 12, color: T.ink2, textDecoration: 'none' }}>{it.name}</Link>
              : <Txt T={T} size={12} color={T.ink1} weight={600} aria-current="page">{it.name}</Txt>}
            {i < items.length - 1 && <Icon name="chevron" size={12} color={T.ink3} T={T} />}
          </li>
        ))}
      </ol>
    </nav>
  );
}

// track(kind, extra) arriva dalla pagina: in anteprima è un no-op.
export function StorefrontView({ T, store, reviews = [], demoReviews = false, isDesktop, track, showContactBar = true }) {
  const { t } = useTranslation(NS);
  const pad = isDesktop ? 32 : 18;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100%', background: T.bg }}>
      <div style={{ width: '100%', maxWidth: 1180, margin: '0 auto', padding: isDesktop ? '20px 32px 56px' : '0 0 32px', boxSizing: 'border-box' }}>
        {isDesktop && <div style={{ marginBottom: 14 }}><Breadcrumbs T={T} store={store} /></div>}
        <StorefrontHero T={T} store={store} isDesktop={isDesktop} track={track} />

        {!isDesktop && (
          <div style={{ padding: '16px 18px 0' }}>
            <Breadcrumbs T={T} store={store} />
          </div>
        )}

        <div style={{ padding: `${isDesktop ? 32 : 22}px ${isDesktop ? 0 : pad}px 0`, display: 'flex', flexDirection: 'column', gap: isDesktop ? 36 : 28 }}>
          <VehicleCatalog T={T} store={store} isDesktop={isDesktop} track={track} />

          <div style={{ display: 'grid', gridTemplateColumns: isDesktop ? 'minmax(0, 1.4fr) minmax(0, 1fr)' : '1fr', gap: 16, alignItems: 'start' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <AboutSection T={T} store={store} />
              <ReviewsSection T={T} store={store} reviews={reviews} demo={demoReviews} />
              <PoliciesSection T={T} store={store} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {isDesktop && (
                <Section T={T} id="sf-contacts" title={t('contact_bar_label', { name: store.name })}>
                  <ContactButtons T={T} store={store} track={track} layout="column" showShare={false} />
                </Section>
              )}
              <LocationsSection T={T} store={store} />
              <HoursSection T={T} store={store} />
            </div>
          </div>

          <footer style={{ borderTop: `1px solid ${T.line}`, paddingTop: 16, display: 'flex', flexWrap: 'wrap', gap: '4px 14px' }}>
            <Txt T={T} size={12} color={T.ink3}>{store.name}</Txt>
            {store.vatNumber && <Txt T={T} size={12} color={T.ink3}>{t('vat', { vat: store.vatNumber })}</Txt>}
            <Txt T={T} size={12} color={T.ink3}>Vetrina su MoviQ</Txt>
          </footer>
        </div>
      </div>
      {!isDesktop && showContactBar && <ContactBar T={T} store={store} track={track} />}
    </div>
  );
}

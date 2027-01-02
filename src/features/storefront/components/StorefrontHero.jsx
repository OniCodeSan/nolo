import { useTranslation } from 'react-i18next';
import { Icon } from '../../../components/icons.jsx';
import { Badge, H, Txt, Rating } from '../../../components/ui.jsx';
import { ContactButtons } from './ContactActions.jsx';
import { NS } from '../i18n.js';

function initials(name) {
  return String(name || 'M').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
}

// Senza copertina: fondo con i colori MoviQ, mai un'immagine di repertorio.
function CoverFallback({ T }) {
  return (
    <div aria-hidden="true" style={{
      position: 'absolute', inset: 0,
      background: `radial-gradient(circle at 20% 30%, ${T.accent}55 0 18%, transparent 19%),
        radial-gradient(circle at 85% 70%, ${T.accentSoft} 0 24%, transparent 25%),
        linear-gradient(135deg, ${T.accentSoft} 0%, ${T.surfaceAlt} 55%, ${T.bg} 100%)`,
    }} />
  );
}

export function StoreLogo({ T, store, size = 96 }) {
  const box = {
    width: size, height: size, flex: 'none', borderRadius: Math.round(size * 0.22),
    background: T.surface, border: `3px solid ${T.surface}`, boxShadow: T.sh.raised,
    overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center',
  };
  if (store.logoUrl) {
    return <div style={box}><img src={store.logoUrl} alt={`Logo ${store.name}`} width={size} height={size} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} /></div>;
  }
  return (
    <div style={{ ...box, background: T.ink1 }} aria-hidden="true">
      <span style={{ fontFamily: T.fontDisplay, fontWeight: 700, fontSize: size * 0.36, color: T.accent, letterSpacing: '-0.02em' }}>{initials(store.name)}</span>
    </div>
  );
}

export function StorefrontHero({ T, store, isDesktop, track }) {
  const { t } = useTranslation(NS);
  const meta = [];
  if (store.locations[0]?.city || store.city) meta.push({ icon: 'pin', text: store.locations.length > 1 ? `${store.locations[0].city || store.city} +${store.locations.length - 1}` : (store.locations[0]?.city || store.city) });
  if (store.yearsActive != null && store.yearsActive >= 1) meta.push({ icon: 'calendar', text: t('years_active', { count: store.yearsActive }) });
  else if (store.foundedYear) meta.push({ icon: 'calendar', text: t('founded_in', { year: store.foundedYear }) });
  else if (store.since) meta.push({ icon: 'calendar', text: t('on_moviq_since', { since: store.since }) });
  if (store.responseTime) meta.push({ icon: 'bolt', text: t('response_time', { time: store.responseTime }) });

  const coverH = isDesktop ? 300 : 168;
  const logoSize = isDesktop ? 112 : 84;

  return (
    <header style={{ position: 'relative' }}>
      <div style={{
        position: 'relative', height: coverH, overflow: 'hidden',
        borderRadius: isDesktop ? T.r.xl : 0, background: T.surfaceAlt,
      }}>
        {store.coverUrl
          ? <img src={store.coverUrl} alt="" fetchpriority="high" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
          : <CoverFallback T={T} />}
      </div>

      {/* Solo il logo sale sulla copertina: testo e pulsanti restano sotto. */}
      <div style={{
        position: 'relative', display: 'flex', flexDirection: isDesktop ? 'row' : 'column', alignItems: 'flex-start',
        gap: isDesktop ? 24 : 12, padding: isDesktop ? '0 32px' : '0 18px',
        marginTop: -Math.round(logoSize / 2),
      }}>
        <StoreLogo T={T} store={store} size={logoSize} />
        <div style={{ flex: 1, minWidth: 0, paddingTop: isDesktop ? Math.round(logoSize / 2) + 14 : 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
            {store.verified && (
              <span title={t('verified_hint')}><Badge T={T} tone="success" icon="check">{t('verified')}</Badge></span>
            )}
            {store.rating
              ? <Rating T={T} value={store.rating} count={store.reviewsCount} size={13} />
              : null}
          </div>
          <H T={T} as="h1" size={isDesktop ? 'h1' : 'h2'} style={{ lineHeight: 1.05, overflowWrap: 'anywhere' }}>{store.name}</H>
          {store.tagline && (
            <Txt T={T} size={isDesktop ? 17 : 15} color={T.ink2} style={{ display: 'block', marginTop: 8, lineHeight: 1.45 }}>{store.tagline}</Txt>
          )}
          {meta.length > 0 && (
            <ul style={{ listStyle: 'none', margin: '10px 0 0', padding: 0, display: 'flex', flexWrap: 'wrap', gap: '6px 16px' }}>
              {meta.map(m => (
                <li key={m.icon} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Icon name={m.icon} size={14} color={T.ink3} T={T} />
                  <Txt T={T} size={13} color={T.ink2}>{m.text}</Txt>
                </li>
              ))}
            </ul>
          )}
        </div>
        {isDesktop && (
          <div style={{ flex: 'none', paddingTop: Math.round(logoSize / 2) + 14 }}>
            <ContactButtons T={T} store={store} track={track} />
          </div>
        )}
      </div>
    </header>
  );
}

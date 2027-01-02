import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Icon, CarRender } from '../../../components/icons.jsx';
import { Badge, Chip, Price, Rating, Txt } from '../../../components/ui.jsx';
import { cldUrl, cldSrcSet } from '../../../lib/cloudinary.js';
import { StoreLogo } from '../../storefront/components/StorefrontHero.jsx';
import { NS } from '../i18n.js';

// Card degli annunci sponsorizzati, riutilizzabili da Codex nei risultati di
// ricerca (ADV-05). Ricalcano le card di src/routes/Listing.jsx:
//   layout="grid" → VehicleCardDesktop (griglia desktop)
//   layout="list" → VehicleListCardMobile (lista mobile)
// ad = publicCreative (buildAd in services/campaignModel.js). Nessun dato economico.
// Le card non registrano eventi: chi le inserisce passa onOpen(ad, carId?) e
// decide cosa tracciare. interactive={false} (anteprime) = nessun link attivo.

function CarImage({ T, car, w = 600 }) {
  const img = car?.images?.[0];
  if (img) {
    return (
      <img src={cldUrl(img.public_id, { w }) || img.url}
        srcSet={img.public_id ? cldSrcSet(img.public_id, [300, 600, 900]) : undefined}
        sizes="(max-width: 768px) 50vw, 33vw" alt={`${car.brand} ${car.model}`} loading="lazy"
        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
    );
  }
  return <CarRender T={T} variant={car?.variant} tone={car?.tone} />;
}

export function SponsoredLabel({ T, style }) {
  const { t } = useTranslation(NS);
  return (
    <span title={t('sponsored_hint')} style={{
      display: 'inline-flex', alignItems: 'center', gap: 4, padding: '2px 7px',
      background: T.surface, color: T.ink2, border: `1px solid ${T.line}`, borderRadius: T.r.pill,
      fontFamily: T.fontBody, fontSize: 10, fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase',
      ...style,
    }}>{t('sponsored')}</span>
  );
}

// Link interno oppure contenitore inerte (anteprima).
function AdLink({ interactive, href, onClick, style, children, label }) {
  const base = { display: 'block', textDecoration: 'none', color: 'inherit', ...style };
  if (interactive && href) return <Link to={href} onClick={onClick} aria-label={label} style={{ ...base, cursor: 'pointer' }}>{children}</Link>;
  return <div aria-label={label} style={base}>{children}</div>;
}

const cardBox = (T, extra) => ({
  background: T.surface, border: `1px solid ${T.line}`, borderRadius: T.r.lg,
  overflow: 'hidden', boxShadow: T.sh.soft, ...extra,
});

function CtaLine({ T, ad }) {
  const { t } = useTranslation(NS);
  if (!ad.cta) return null;
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontFamily: T.fontBody, fontSize: 13, fontWeight: 700, color: T.ink1 }}>
      {t(`cta.${ad.cta.id}`, { defaultValue: ad.cta.label })}
      <Icon name="arrowRight" size={14} T={T} />
    </span>
  );
}

const carTitle = (car) => `${car.brand} ${car.model}${car.year ? ` · ${car.year}` : ''}`;

// ─── Singola auto ────────────────────────────────────────────────────────

export function SponsoredVehicleCard({ T, ad, layout = 'grid', interactive = true, onOpen }) {
  const { t } = useTranslation(NS);
  const car = ad.cars?.[0];
  if (!car) return null;
  const hostName = ad.host?.name || '';
  const open = () => onOpen?.(ad, car.id);
  const label = `${t('sponsored')}: ${carTitle(car)}, ${hostName}`;
  if (layout === 'list') {
    return (
      <AdLink interactive={interactive} href={ad.href} onClick={open} label={label}
        style={cardBox(T, { padding: 10, display: 'flex', gap: 10, overflow: 'visible' })}>
        <div style={{ display: 'flex', gap: 10 }}>
          <div style={{ width: 110, flex: 'none', position: 'relative', borderRadius: T.r.md, overflow: 'hidden', border: `1px solid ${T.line}`, aspectRatio: '1.4 / 1' }}>
            <CarImage T={T} car={car} w={300} />
          </div>
          <div style={{ flex: 1, minWidth: 0, padding: '2px 0', display: 'flex', flexDirection: 'column', gap: 3 }}>
            <SponsoredLabel T={T} style={{ alignSelf: 'flex-start' }} />
            <Txt T={T} size={14} weight={600} style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{carTitle(car)}</Txt>
            <Txt T={T} size={11} color={T.ink2}>{hostName}</Txt>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 6 }}>
              {car.pricePerDay != null && <Price T={T} value={car.pricePerDay} unit={t('per_day')} size="md" weight={700} />}
              <CtaLine T={T} ad={ad} />
            </div>
          </div>
        </div>
      </AdLink>
    );
  }
  return (
    <AdLink interactive={interactive} href={ad.href} onClick={open} label={label} style={cardBox(T)}>
      <div style={{ position: 'relative', aspectRatio: '1.5 / 1' }}>
        <CarImage T={T} car={car} />
        <SponsoredLabel T={T} style={{ position: 'absolute', top: 8, left: 8 }} />
      </div>
      <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
          <div style={{ minWidth: 0 }}>
            <Txt T={T} size={14} weight={600} style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{carTitle(car)}</Txt>
            <Txt T={T} size={12} color={T.ink2}>{hostName}</Txt>
          </div>
          <Rating T={T} value={ad.host?.rating || 0} size={12} />
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {car.fuel && <Chip T={T} size="sm">{car.fuel}</Chip>}
          {car.transmission && <Chip T={T} size="sm">{car.transmission}</Chip>}
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 2 }}>
          {car.pricePerDay != null && <Price T={T} value={car.pricePerDay} unit={t('per_day')} size="md" weight={700} />}
          <CtaLine T={T} ad={ad} />
        </div>
      </div>
    </AdLink>
  );
}

// ─── Più auto (carosello) ────────────────────────────────────────────────

function HostLine({ T, ad, size = 32 }) {
  if (!ad.host) return null;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
      <StoreLogo T={T} store={{ name: ad.host.name, logoUrl: ad.host.logoUrl }} size={size} />
      <div style={{ minWidth: 0, flex: 1 }}>
        <Txt T={T} size={14} weight={700} style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{ad.host.name}</Txt>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <Rating T={T} value={ad.host.rating || 0} size={11} />
          {ad.host.city && <Txt T={T} size={11} color={T.ink3}>· {ad.host.city}</Txt>}
        </div>
      </div>
    </div>
  );
}

export function SponsoredFleetCard({ T, ad, layout = 'grid', interactive = true, onOpen }) {
  const { t } = useTranslation(NS);
  const cars = ad.cars || [];
  if (!cars.length) return null;
  const itemW = layout === 'list' ? 150 : 168;
  return (
    <div role="group" aria-label={`${t('sponsored')}: ${ad.host?.name || ''}, ${t('cars_count', { count: cars.length })}`} style={cardBox(T, { padding: 14, display: 'flex', flexDirection: 'column', gap: 12 })}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
        <HostLine T={T} ad={ad} />
        <SponsoredLabel T={T} />
      </div>
      <div data-testid="adv-carousel" style={{ display: 'flex', gap: 10, overflowX: 'auto', scrollSnapType: 'x mandatory', paddingBottom: 4 }}>
        {cars.map(car => (
          <AdLink key={car.id} interactive={interactive} href={`/auto/${encodeURIComponent(car.id)}`} onClick={() => onOpen?.(ad, car.id)} label={carTitle(car)}
            style={{ flex: 'none', width: itemW, scrollSnapAlign: 'start', border: `1px solid ${T.line}`, borderRadius: T.r.md, overflow: 'hidden', background: T.surface }}>
            <div style={{ aspectRatio: '1.5 / 1', background: T.surfaceAlt }}><CarImage T={T} car={car} w={360} /></div>
            <div style={{ padding: '8px 10px' }}>
              <Txt T={T} size={12} weight={600} style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{car.brand} {car.model}</Txt>
              {car.pricePerDay != null && <Price T={T} value={car.pricePerDay} unit={t('per_day')} size="sm" weight={700} />}
            </div>
          </AdLink>
        ))}
      </div>
      <AdLink interactive={interactive} href={ad.href} onClick={() => onOpen?.(ad, null)} style={{ alignSelf: 'flex-start' }}>
        <CtaLine T={T} ad={ad} />
      </AdLink>
    </div>
  );
}

// ─── Autonoleggio ────────────────────────────────────────────────────────

function CoverArea({ T, url, height }) {
  return (
    <div style={{ position: 'relative', height, background: T.surfaceAlt, overflow: 'hidden' }}>
      {url
        ? <img src={url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
        : <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: `radial-gradient(circle at 20% 30%, ${T.accent}55 0 18%, transparent 19%), radial-gradient(circle at 85% 70%, ${T.accentSoft} 0 24%, transparent 25%), linear-gradient(135deg, ${T.accentSoft} 0%, ${T.surfaceAlt} 55%, ${T.bg} 100%)` }} />}
    </div>
  );
}

export function SponsoredBrandCard({ T, ad, layout = 'grid', interactive = true, onOpen }) {
  const { t } = useTranslation(NS);
  if (!ad.host) return null;
  const list = layout === 'list';
  return (
    <AdLink interactive={interactive} href={ad.href} onClick={() => onOpen?.(ad, null)} label={`${t('sponsored')}: ${ad.host.name}`} style={cardBox(T)}>
      <div style={{ position: 'relative' }}>
        <CoverArea T={T} url={ad.host.coverUrl} height={list ? 96 : 120} />
        <SponsoredLabel T={T} style={{ position: 'absolute', top: 8, left: 8 }} />
        <div style={{ position: 'absolute', left: 14, bottom: -24 }}>
          <StoreLogo T={T} store={{ name: ad.host.name, logoUrl: ad.host.logoUrl }} size={52} />
        </div>
      </div>
      <div style={{ padding: '32px 14px 14px', display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <Txt T={T} size={15} weight={700}>{ad.host.name}</Txt>
          {ad.host.verified && <Badge T={T} tone="success" icon="check">{t('verified')}</Badge>}
        </div>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <Rating T={T} value={ad.host.rating || 0} size={12} />
          {ad.host.city && <Txt T={T} size={12} color={T.ink3}>· {ad.host.city}</Txt>}
        </div>
        {ad.description && <Txt T={T} size={13} color={T.ink2} style={{ lineHeight: 1.45 }}>{ad.description}</Txt>}
        <div style={{ marginTop: 4 }}><CtaLine T={T} ad={ad} /></div>
      </div>
    </AdLink>
  );
}

// ─── Promozione con grafica ──────────────────────────────────────────────

export function SponsoredDisplayCard({ T, ad, layout = 'grid', interactive = true, onOpen }) {
  const list = layout === 'list';
  return (
    <AdLink interactive={interactive} href={ad.href} onClick={() => onOpen?.(ad, null)} label={ad.title || undefined} style={cardBox(T)}>
      <div style={{ position: 'relative', aspectRatio: '1.5 / 1', background: T.surfaceAlt }}>
        {ad.imageUrl
          ? <img src={ad.imageUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
          : <div aria-hidden="true" style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name="sparkle" size={36} color={T.ink3} T={T} /></div>}
        <SponsoredLabel T={T} style={{ position: 'absolute', top: 8, left: 8 }} />
      </div>
      <div style={{ padding: list ? 12 : 14, display: 'flex', flexDirection: 'column', gap: 5 }}>
        {ad.host?.name && <Txt T={T} size={11} weight={600} color={T.ink3} style={{ textTransform: 'uppercase', letterSpacing: '0.06em' }}>{ad.host.name}</Txt>}
        <Txt T={T} size={15} weight={700} style={{ lineHeight: 1.3 }}>{ad.title || ' '}</Txt>
        {ad.description && <Txt T={T} size={13} color={T.ink2} style={{ lineHeight: 1.45 }}>{ad.description}</Txt>}
        <div style={{ marginTop: 4 }}><CtaLine T={T} ad={ad} /></div>
      </div>
    </AdLink>
  );
}

const BY_FORMAT = { vehicle: SponsoredVehicleCard, fleet: SponsoredFleetCard, brand: SponsoredBrandCard, display: SponsoredDisplayCard };

export function SponsoredAd(props) {
  const Card = BY_FORMAT[props.ad?.format];
  return Card ? <Card {...props} /> : null;
}

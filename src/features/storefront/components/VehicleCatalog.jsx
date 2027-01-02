import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Icon, CarRender } from '../../../components/icons.jsx';
import { Badge, Button, Chip, H, Price, Txt } from '../../../components/ui.jsx';
import { cldUrl, cldSrcSet } from '../../../lib/cloudinary.js';
import { useSearch } from '../../../state/SearchContext.jsx';
import { formatDates } from '../../../utils/dates.js';
import { catalogFacets, filterCars, activeFilterCount, DEFAULT_CATALOG_FILTERS } from '../services/storefrontModel.js';
import { ContactButtons } from './ContactActions.jsx';
import { NS } from '../i18n.js';

function CarImage({ T, car, w }) {
  const img = car.images?.[0];
  if (img) {
    return (
      <img
        src={cldUrl(img.public_id, { w }) || img.url}
        srcSet={img.public_id ? cldSrcSet(img.public_id, [300, 600, 900]) : undefined}
        sizes="(max-width: 768px) 90vw, 30vw"
        alt={`${car.brand} ${car.model}`}
        loading="lazy"
        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
      />
    );
  }
  return <CarRender T={T} variant={car.variant} tone={car.tone} />;
}

// featured = card grande della sezione in evidenza; starred = solo il badge.
export function StorefrontCarCard({ T, car, featured, starred, onOpen, linkState }) {
  const { t } = useTranslation(NS);
  const title = `${car.brand} ${car.model}${car.year ? ` · ${car.year}` : ''}`;
  return (
    <Link to={`/auto/${car.id}`} state={linkState} onClick={() => onOpen(car)} aria-label={`${title}, ${car.pricePerDay ?? '—'}€ ${t('per_day')}`}
      style={{
        display: 'flex', flexDirection: 'column', textDecoration: 'none', color: 'inherit',
        background: T.surface, border: `1px solid ${featured ? T.accent : T.line}`,
        borderRadius: T.r.lg, overflow: 'hidden', boxShadow: featured ? T.sh.raised : T.sh.soft,
      }}>
      <div style={{ position: 'relative', aspectRatio: featured ? '2 / 1' : '1.5 / 1', background: T.surfaceAlt }}>
        <CarImage T={T} car={car} w={featured ? 900 : 600} />
        <span style={{ position: 'absolute', top: 10, left: 10, display: 'flex', gap: 6 }}>
          {(featured || starred) && <Badge T={T} tone="accent" icon="sparkle">{t('featured')}</Badge>}
          {car.category && <Badge T={T} tone="neutral">{t(`categories.${car.category}`, { defaultValue: car.category })}</Badge>}
        </span>
      </div>
      <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
        <H T={T} as="h3" size="h5" style={{ fontSize: 15, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{title}</H>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {car.fuel && <Chip T={T} size="sm">{car.fuel}</Chip>}
          {car.transmission && <Chip T={T} size="sm">{car.transmission}</Chip>}
          {car.seats && <Chip T={T} size="sm">{t('seats', { count: car.seats })}</Chip>}
        </div>
        <div style={{ marginTop: 'auto', display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
          {car.pricePerDay != null
            ? <Price T={T} value={car.pricePerDay} unit={t('per_day')} size="md" weight={700} />
            : <span />}
          <Txt T={T} size={13} weight={600} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            {t('see_car')} <Icon name="arrowRight" size={14} T={T} />
          </Txt>
        </div>
      </div>
    </Link>
  );
}

// Input data nativi ⇄ formato di SearchContext ({ d, m (0-11), y }).
const toInput = (x) => (x?.y ? `${x.y}-${String(x.m + 1).padStart(2, '0')}-${String(x.d).padStart(2, '0')}` : '');
const fromInput = (s) => {
  const [y, m, d] = String(s || '').split('-').map(Number);
  return y && m && d ? { d, m: m - 1, y } : null;
};
const todayInput = () => { const n = new Date(); return toInput({ d: n.getDate(), m: n.getMonth(), y: n.getFullYear() }); };

function DatesBar({ T }) {
  const { t } = useTranslation(NS);
  const { search, updateSearch } = useSearch();
  const from = toInput(search.from);
  const to = toInput(search.to);
  const min = todayInput();
  const field = { display: 'flex', flexDirection: 'column', gap: 4, flex: '1 1 140px', minWidth: 0 };
  const input = {
    fontFamily: T.fontBody, fontSize: 14, color: T.ink1, padding: '10px 12px', minHeight: 44, boxSizing: 'border-box',
    border: `1px solid ${T.line}`, borderRadius: T.r.sm, background: T.surface, width: '100%',
  };
  const label = { fontFamily: T.fontBody, fontSize: 11, fontWeight: 600, color: T.ink2, textTransform: 'uppercase', letterSpacing: '0.06em' };
  return (
    <fieldset style={{ border: `1px solid ${T.line}`, borderRadius: T.r.lg, background: T.surface, padding: 14, margin: 0 }}>
      <legend style={{ ...label, padding: '0 6px' }}>{t('dates_label')}</legend>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <label style={field}>
          <span style={label}>{t('pickup')}</span>
          <input type="date" value={from} min={min} style={input}
            onChange={e => {
              const f = fromInput(e.target.value);
              const keepTo = f && search.to && toInput(search.to) > e.target.value;
              updateSearch({ from: f, to: keepTo ? search.to : null });
            }} />
        </label>
        <label style={field}>
          <span style={label}>{t('dropoff')}</span>
          <input type="date" value={to} min={from || min} disabled={!from} style={{ ...input, opacity: from ? 1 : 0.6 }}
            onChange={e => updateSearch({ to: fromInput(e.target.value) })} />
        </label>
        {(from || to) && (
          <Button T={T} variant="ghost" size="sm" icon="x" onClick={() => updateSearch({ from: null, to: null })}>{t('dates_clear')}</Button>
        )}
      </div>
      <Txt T={T} size={12} color={T.ink3} style={{ display: 'block', marginTop: 8, lineHeight: 1.45 }}>
        {from && to ? `${formatDates(search.from, search.to)} · ` : ''}{t('dates_hint')}
      </Txt>
    </fieldset>
  );
}

function ToggleChip({ T, active, onClick, children }) {
  return (
    <button type="button" aria-pressed={active} onClick={onClick} style={{
      padding: '8px 14px', minHeight: 36, borderRadius: T.r.pill, cursor: 'pointer',
      fontFamily: T.fontBody, fontSize: 13, fontWeight: 600,
      background: active ? T.ink1 : T.surface, color: active ? '#fff' : T.ink1,
      border: `1px solid ${active ? T.ink1 : T.line}`,
    }}>{children}</button>
  );
}

function priceSteps(min, max) {
  if (min == null || max == null || max <= min) return [];
  const out = [];
  for (const step of [30, 40, 50, 60, 80, 100, 150, 200, 300]) if (step > min && step < max) out.push(step);
  return out.slice(-4);
}

export function VehicleCatalog({ T, store, isDesktop, track }) {
  const { t } = useTranslation(NS);
  const [filters, setFilters] = useState(DEFAULT_CATALOG_FILTERS);
  const facets = useMemo(() => catalogFacets(store.cars), [store.cars]);
  const featuredIds = store.featured.map(c => c.id);
  const list = useMemo(() => filterCars(store.cars, filters, featuredIds), [store.cars, filters, featuredIds.join(',')]);
  const steps = priceSteps(facets.priceMin, facets.priceMax);
  const onOpen = (car) => track('vehicle_click', { carId: car.id });
  const gridCols = isDesktop ? 'repeat(auto-fill, minmax(260px, 1fr))' : '1fr';
  const selectStyle = {
    fontFamily: T.fontBody, fontSize: 13, fontWeight: 600, color: T.ink1, padding: '8px 12px', minHeight: 36,
    border: `1px solid ${T.line}`, borderRadius: T.r.pill, background: T.surface, cursor: 'pointer',
  };
  const count = activeFilterCount(filters);
  // Se tutte le auto sono in evidenza la sezione ripeterebbe la flotta: basta il badge.
  const showFeatured = store.featured.length > 0 && store.cars.length > store.featured.length;

  if (!store.cars.length) {
    return (
      <section aria-labelledby="sf-fleet" style={{ padding: isDesktop ? 32 : 22, background: T.surface, border: `1px solid ${T.line}`, borderRadius: T.r.lg, display: 'flex', flexDirection: isDesktop ? 'row' : 'column', gap: 20, alignItems: 'center' }}>
        <div style={{ width: isDesktop ? 220 : 160, aspectRatio: '1.5 / 1', flex: 'none', opacity: 0.8 }} aria-hidden="true"><CarRender T={T} variant="hatch" /></div>
        <div style={{ flex: 1 }}>
          <div id="sf-fleet"><H T={T} as="h2" size="h3">{t('empty_fleet_title')}</H></div>
          <Txt T={T} size={14} color={T.ink2} style={{ display: 'block', margin: '8px 0 16px', lineHeight: 1.5 }}>{t('empty_fleet_body', { name: store.name })}</Txt>
          <ContactButtons T={T} store={store} track={track} showShare={false} />
        </div>
      </section>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
      {showFeatured && (
        <section aria-labelledby="sf-featured">
          <div id="sf-featured"><H T={T} as="h2" size="h3" style={{ marginBottom: 14 }}>{t('featured')}</H></div>
          <div style={{ display: 'grid', gridTemplateColumns: isDesktop ? "repeat(2, minmax(0, 1fr))" : "1fr", gap: 16 }}>
            {store.featured.slice(0, isDesktop ? 2 : 4).map(car => <StorefrontCarCard key={car.id} T={T} car={car} featured onOpen={onOpen} />)}
          </div>
          {isDesktop && store.featured.length > 2 && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 16, marginTop: 16 }}>
              {store.featured.slice(2).map(car => <StorefrontCarCard key={car.id} T={T} car={car} featured onOpen={onOpen} />)}
            </div>
          )}
        </section>
      )}

      <section aria-labelledby="sf-fleet" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
          <div id="sf-fleet"><H T={T} as="h2" size="h3">{t('fleet')}</H></div>
          <Txt T={T} size={13} color={T.ink3}>{t('fleet_count', { count: store.cars.length })}</Txt>
        </div>

        <DatesBar T={T} />

        <div role="group" aria-label="Filtri" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          {facets.categories.length > 1 && (
            <>
              <ToggleChip T={T} active={!filters.category} onClick={() => setFilters(f => ({ ...f, category: null }))}>{t('all_categories')}</ToggleChip>
              {facets.categories.map(c => (
                <ToggleChip key={c} T={T} active={filters.category === c} onClick={() => setFilters(f => ({ ...f, category: f.category === c ? null : c }))}>
                  {t(`categories.${c}`, { defaultValue: c })}
                </ToggleChip>
              ))}
            </>
          )}
          {facets.features.map(k => (
            <ToggleChip key={k} T={T} active={filters.features.includes(k)} onClick={() => setFilters(f => ({
              ...f, features: f.features.includes(k) ? f.features.filter(x => x !== k) : [...f.features, k],
            }))}>{t(`feature_${k}`)}</ToggleChip>
          ))}
          {steps.length > 0 && (
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Txt T={T} size={12} color={T.ink2}>{t('price_max')}</Txt>
              <select value={filters.priceMax ?? ''} style={selectStyle}
                onChange={e => setFilters(f => ({ ...f, priceMax: e.target.value ? Number(e.target.value) : null }))}>
                <option value="">{t('any_price')}</option>
                {steps.map(s => <option key={s} value={s}>{`≤ ${s}€${t('per_day')}`}</option>)}
              </select>
            </label>
          )}
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginLeft: isDesktop ? 'auto' : 0 }}>
            <Txt T={T} size={12} color={T.ink2}>{t('sort')}</Txt>
            <select value={filters.sort} style={selectStyle} onChange={e => setFilters(f => ({ ...f, sort: e.target.value }))}>
              <option value="featured">{t('sort_featured')}</option>
              <option value="price_asc">{t('sort_price_asc')}</option>
              <option value="price_desc">{t('sort_price_desc')}</option>
            </select>
          </label>
        </div>

        <Txt T={T} size={12} color={T.ink3} aria-live="polite">{t('results', { count: list.length })}</Txt>

        {list.length === 0 ? (
          <div style={{ padding: 28, textAlign: 'center', background: T.surface, border: `1px dashed ${T.lineStrong}`, borderRadius: T.r.lg }}>
            <Txt T={T} size={14} color={T.ink2} style={{ display: 'block', marginBottom: 12 }}>{t('no_match')}</Txt>
            <Button T={T} variant="outline" size="sm" icon="x" onClick={() => setFilters(DEFAULT_CATALOG_FILTERS)}>{t('clear_filters')}</Button>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: gridCols, gap: 16 }} data-testid="sf-grid">
            {list.map(car => <StorefrontCarCard key={car.id} T={T} car={car} featured={false} starred={!showFeatured && featuredIds.includes(car.id)} onOpen={onOpen} />)}
          </div>
        )}
        {count > 0 && list.length > 0 && (
          <div><Button T={T} variant="ghost" size="sm" icon="x" onClick={() => setFilters(DEFAULT_CATALOG_FILTERS)}>{t('clear_filters')}</Button></div>
        )}
      </section>
    </div>
  );
}

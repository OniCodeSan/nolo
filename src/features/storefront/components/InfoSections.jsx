import { useTranslation } from 'react-i18next';
import { Icon } from '../../../components/icons.jsx';
import { Badge, H, Txt, Rating } from '../../../components/ui.jsx';
import { PaymentMethods, HostTerms } from '../../../components/HostPolicies.jsx';
import { DAYS, hasHours, localNow, openState } from '../services/storefrontModel.js';
import { NS } from '../i18n.js';

export function Section({ T, id, title, children, aside, style }) {
  return (
    <section aria-labelledby={id} style={{ background: T.surface, border: `1px solid ${T.line}`, borderRadius: T.r.lg, padding: 20, ...style }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10, marginBottom: 12, flexWrap: 'wrap' }}>
        <div id={id}><H T={T} as="h2" size="h4">{title}</H></div>
        {aside}
      </div>
      {children}
    </section>
  );
}

export function AboutSection({ T, store }) {
  const { t } = useTranslation(NS);
  return (
    <Section T={T} id="sf-about" title={t('about')}>
      {store.description
        ? <Txt T={T} size={15} color={T.ink1} style={{ display: 'block', whiteSpace: 'pre-line', lineHeight: 1.65 }}>{store.description}</Txt>
        : <Txt T={T} size={14} color={T.ink3}>{t('no_description', { name: store.name })}</Txt>}
    </Section>
  );
}

function mapsUrl(l) {
  const q = [l.address, l.city, 'Italia'].filter(Boolean).join(', ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}

export function LocationsSection({ T, store }) {
  const { t } = useTranslation(NS);
  if (!store.locations.length) return null;
  return (
    <Section T={T} id="sf-locations" title={t('locations')}>
      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
        {store.locations.map((l, i) => (
          <li key={i} style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
            <span style={{ width: 36, height: 36, flex: 'none', borderRadius: '50%', background: T.accentSoft, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="pin" size={17} color={T.ink1} T={T} />
            </span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <Txt T={T} size={14} weight={600} style={{ display: 'block' }}>{l.label}</Txt>
              <address style={{ fontStyle: 'normal' }}>
                <Txt T={T} size={13} color={T.ink2}>{[l.address, l.city].filter(Boolean).join(', ')}</Txt>
              </address>
            </div>
            <a href={mapsUrl(l)} target="_blank" rel="noopener noreferrer" style={{ fontFamily: T.fontBody, fontSize: 13, fontWeight: 600, color: T.ink1, whiteSpace: 'nowrap', padding: '8px 0' }}>
              {t('directions')}
            </a>
          </li>
        ))}
      </ul>
    </Section>
  );
}

export function HoursSection({ T, store }) {
  const { t } = useTranslation(NS);
  const state = openState(store.hours);
  const today = localNow().day;
  let status = null;
  if (state?.open) status = <Badge T={T} tone="success">{t('open_now', { time: state.closesAt })}</Badge>;
  else if (state?.today) status = <Badge T={T} tone="neutral">{t('closed_opens_today', { time: state.opensAt })}</Badge>;
  else if (state) status = <Badge T={T} tone="neutral">{t('closed_opens_day', { day: t(`days_short.${state.opensDay}`), time: state.opensAt })}</Badge>;
  return (
    <Section T={T} id="sf-hours" title={t('hours')} aside={status}>
      {!hasHours(store.hours) ? (
        <Txt T={T} size={13} color={T.ink3}>{t('hours_missing')}</Txt>
      ) : (
        <table style={{ width: '100%', borderCollapse: 'collapse', fontFamily: T.fontBody, fontSize: 13 }}>
          <tbody>
            {DAYS.map(d => {
              const slots = store.hours[d] || [];
              const isToday = d === today;
              return (
                <tr key={d} style={{ background: isToday ? T.accentSoft + '66' : 'transparent' }}>
                  <th scope="row" style={{ textAlign: 'left', fontWeight: isToday ? 700 : 500, color: T.ink1, padding: '7px 8px' }}>
                    {t(`days.${d}`)}{isToday ? ` · ${t('today')}` : ''}
                  </th>
                  <td style={{ textAlign: 'right', color: slots.length ? T.ink1 : T.ink3, padding: '7px 8px', fontVariantNumeric: 'tabular-nums' }}>
                    {slots.length ? slots.map(s => `${s.from}–${s.to}`).join(' · ') : t('closed')}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </Section>
  );
}

// Valutazione e conteggio reali dal profilo. L'elenco arriva dall'adapter: in
// anteprima sono esempi, segnalati come tali; in produzione solo recensioni vere.
export function ReviewsSection({ T, store, reviews = [], demo = false }) {
  const { t } = useTranslation(NS);
  return (
    <Section T={T} id="sf-reviews" title={t('reviews')}
      aside={store.rating ? <Rating T={T} value={store.rating} count={store.reviewsCount} size={14} /> : null}>
      {store.rating && (
        <Txt T={T} size={13} color={T.ink2} style={{ display: 'block', marginBottom: reviews.length ? 14 : 0 }}>
          {t('reviews_count', { count: store.reviewsCount })}
        </Txt>
      )}
      {!store.rating && !reviews.length && <Txt T={T} size={13} color={T.ink3}>{t('no_reviews')}</Txt>}
      {reviews.length > 0 && (
        <>
          {demo && <Badge T={T} tone="alert" style={{ marginBottom: 10 }}>{t('demo_data')}</Badge>}
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 12 }}>
            {reviews.slice(0, 6).map((r, i) => (
              <li key={r.id || i} style={{ padding: 14, background: T.bg, borderRadius: T.r.md, border: `1px solid ${T.line}` }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginBottom: 6 }}>
                  <Txt T={T} size={13} weight={600}>{r.author}</Txt>
                  <Rating T={T} value={r.stars} size={12} />
                </div>
                <Txt T={T} size={13} color={T.ink1} style={{ display: 'block', lineHeight: 1.55 }}>{r.body}</Txt>
                {r.date && <Txt T={T} size={11} color={T.ink3} style={{ display: 'block', marginTop: 6 }}>{r.date}</Txt>}
              </li>
            ))}
          </ul>
        </>
      )}
    </Section>
  );
}

export function PoliciesSection({ T, store }) {
  const { t } = useTranslation(NS);
  const host = store.policies;
  return (
    <Section T={T} id="sf-policies" title={t('conditions')}>
      <HostTerms T={T} host={host} />
      <div style={{ marginTop: 16 }}>
        <Txt T={T} size={12} weight={600} color={T.ink2} style={{ display: 'block', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8 }}>{t('payments')}</Txt>
        <PaymentMethods T={T} host={host} compact />
      </div>
    </Section>
  );
}

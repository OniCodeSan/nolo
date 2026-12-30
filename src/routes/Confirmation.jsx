import { useEffect, useRef, useState } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useSearch } from '../state/SearchContext.jsx';
import { useAuth } from '../state/AuthContext.jsx';
import { Icon, CarRender } from '../components/icons.jsx';
import { Button, H, Txt } from '../components/ui.jsx';
import { formatDates } from '../utils/dates.js';
import { createBooking, findSentBooking } from '../services/bookings.js';
import { hasSupabase } from '../lib/supabase.js';
import { events as analyticsEvents } from '../lib/analytics.js';
import { HostPoliciesBlock } from '../components/HostPolicies.jsx';

function SummaryRow({ T, icon, label, value }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <Icon name={icon} size={14} color={T.ink2} T={T} />
      <Txt T={T} size={12} color={T.ink2} style={{ width: 70 }}>{label}</Txt>
      <Txt T={T} size={13} weight={500} style={{ flex: 1 }}>{value}</Txt>
    </div>
  );
}

function NextStep({ T, icon, l, sub, action }) {
  return (
    <div onClick={action} style={{
      padding: 12, background: T.surface, border: `1px solid ${T.line}`, borderRadius: T.r.md,
      display: 'flex', alignItems: 'center', gap: 12, cursor: 'pointer',
    }}>
      <span style={{ width: 36, height: 36, borderRadius: '50%', background: T.surfaceAlt, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={16} color={T.ink1} T={T} />
      </span>
      <div style={{ flex: 1 }}>
        <Txt T={T} size={13} weight={600} style={{ display: 'block' }}>{l}</Txt>
        <Txt T={T} size={11} color={T.ink2}>{sub}</Txt>
      </div>
      <Icon name="chevron" size={16} color={T.ink2} T={T} />
    </div>
  );
}

export function Confirmation({ T, isDesktop }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { booking, setBooking } = useSearch();
  const { user, isAuthed, loading: authLoading, openAuthModal } = useAuth();
  const [animateIn, setAnimateIn] = useState(false);
  // 'syncing' | 'synced' | 'error' (errore del server o di rete)
  const [syncState, setSyncState] = useState(booking?.sentId ? 'synced' : 'syncing');
  const [errorMsg, setErrorMsg] = useState(null);
  const sendingRef = useRef(false);

  useEffect(() => {
    const t = setTimeout(() => setAnimateIn(true), 50);
    return () => clearTimeout(t);
  }, []);

  const send = async () => {
    // sentId resta salvato con la prenotazione: ricaricare la pagina non reinvia.
    if (sendingRef.current || booking.sentId) return;
    sendingRef.current = true;
    setSyncState('syncing');
    setErrorMsg(null);
    try {
      let row = booking.sendStartedAt
        ? await findSentBooking(user.id, booking, booking.sendStartedAt)
        : null;
      const sendStartedAt = booking.sendStartedAt || Date.now();
      if (!row) {
        setBooking({ ...booking, sendStartedAt });
        row = await createBooking(user.id, booking);
        analyticsEvents.bookingCompleted({
          car_id: booking.car?.id,
          host_id: booking.host?.id,
          days: booking.days,
          total: booking.total,
        });
      }
      setBooking({ ...booking, sendStartedAt, sentId: row?.id || true });
      setSyncState('synced');
    } catch (err) {
      // In prod solo il messaggio: niente payload nei breadcrumb console.
      if (import.meta.env.DEV) console.error('[MoviQ] createBooking failed', err);
      else console.error('[MoviQ] createBooking failed:', err?.message || 'unknown');
      // P0001 = motivo spiegato dalla RPC (es. "Non puoi prenotare in una data passata.").
      setErrorMsg(err?.code === 'P0001' ? err.message : null);
      setSyncState('error');
    } finally {
      sendingRef.current = false;
    }
  };

  useEffect(() => {
    if (!booking || !isAuthed || !user || !hasSupabase) return;
    send();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  if (!booking) return <Navigate to="/" replace />;

  const { car, host } = booking;
  const dateLabel = formatDates(booking.from, booking.to) || t('confirmation.no_dates');

  // Stato mostrato: "Richiesta inviata!" solo se il server l'ha registrata davvero
  // (senza Supabase, in modalità demo, la pagina resta quella di successo).
  const view = !hasSupabase || syncState === 'synced' ? 'sent'
    : authLoading ? 'sending'
      : !isAuthed ? 'signin'
        : syncState === 'error' ? 'error' : 'sending';
  const heading = {
    sent: { icon: 'check', title: t('confirmation.title'), sub: t('confirmation.subtitle', { host: host.n }) },
    sending: { icon: 'calendar', title: t('confirmation.sending_title'), sub: t('common.loading') },
    signin: { icon: 'user', title: t('confirmation.signin_title'), sub: t('confirmation.sign_in_to_save') },
    error: { icon: 'x', title: t('confirmation.error_title'), sub: errorMsg || t('confirmation.sync_error') },
  }[view];

  const goHome = () => {
    setBooking(null);
    navigate('/');
  };

  const wrapPad = isDesktop ? '60px 40px 80px' : '40px 24px 80px';
  const heroBg = T.accent;

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0, background: T.bg }}>
      <div style={{ flex: 1, overflow: 'auto' }}>
        <div style={{
          background: heroBg, padding: wrapPad, position: 'relative', overflow: 'hidden',
        }}>
          <div style={{ maxWidth: isDesktop ? 720 : '100%', margin: '0 auto' }}>
          <div style={{
            width: 72, height: 72, borderRadius: '50%', background: T.ink1,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            transform: animateIn ? 'scale(1)' : 'scale(0.2)',
            opacity: animateIn ? 1 : 0,
            transition: 'all 500ms cubic-bezier(0.2, 0.8, 0.2, 1)',
          }}>
            <Icon name={heading.icon} size={36} color={T.accent} T={T} stroke={3} />
          </div>
          <H T={T} size="h1" style={{
            color: T.ink1, marginTop: 24, lineHeight: 1,
            opacity: animateIn ? 1 : 0, transform: animateIn ? 'translateY(0)' : 'translateY(10px)',
            transition: 'all 400ms 200ms cubic-bezier(0.2, 0.8, 0.2, 1)',
          }}>
            {heading.title}
          </H>
          <Txt T={T} size={15} color={T.ink1} style={{
            display: 'block', marginTop: 10,
            transition: 'opacity 400ms 300ms',
            opacity: animateIn ? 0.78 : 0,
          }}>
            {heading.sub}
          </Txt>
          </div>
        </div>

        <div style={{
          padding: isDesktop ? '0 40px 24px' : '0 18px 24px',
          marginTop: -50,
          opacity: animateIn ? 1 : 0, transform: animateIn ? 'translateY(0)' : 'translateY(20px)',
          transition: 'all 400ms 400ms cubic-bezier(0.2, 0.8, 0.2, 1)',
          maxWidth: isDesktop ? 720 : '100%', margin: isDesktop ? '-50px auto 0' : undefined,
          width: '100%', boxSizing: 'border-box',
        }}>
          <div style={{
            background: T.surface, border: `1px solid ${T.line}`, borderRadius: T.r.lg,
            padding: 18, boxShadow: T.sh.deep,
          }}>
            <Txt T={T} size={11} weight={600} color={T.ink2} style={{ textTransform: 'uppercase', letterSpacing: '0.08em', display: 'block' }}>{t('confirmation.summary')}</Txt>
            <div style={{ marginTop: 12, display: 'flex', gap: 12, alignItems: 'center' }}>
              <div style={{ width: 80, height: 56, borderRadius: T.r.md, overflow: 'hidden' }}>
                <CarRender T={T} variant={car.variant} tone={car.tone} />
              </div>
              <div style={{ flex: 1 }}>
                <Txt T={T} size={14} weight={600} style={{ display: 'block' }}>{car.brand} {car.model} · {car.year}</Txt>
                <Txt T={T} size={11} color={T.ink2}>{host.n}</Txt>
              </div>
            </div>
            <div style={{ height: 1, background: T.line, margin: '14px 0' }} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <SummaryRow T={T} icon="calendar" label={t('confirmation.dates')} value={booking.days ? `${dateLabel} · ${t('bookings.days', { count: booking.days })}` : dateLabel} />
              <SummaryRow T={T} icon="pin" label={t('home.pickup')} value={car.pickupLocation || car.city || '—'} />
              <SummaryRow T={T} icon="euro" label={t('confirmation.total')} value={`${booking.total}€ ${t('confirmation.at_pickup')}`} />
            </div>
          </div>

          {view === 'sent' && <div style={{ marginTop: 14, padding: 14, background: T.accentSoft, borderRadius: T.r.md, display: 'flex', alignItems: 'flex-start', gap: 10 }}>
            <Icon name="bell" size={16} color={T.accentDeep} T={T} />
            <div style={{ flex: 1 }}>
              <Txt T={T} size={13} weight={600}>{t('confirmation.push_title')}</Txt>
              <Txt T={T} size={11} color={T.ink2} style={{ display: 'block', marginTop: 2, lineHeight: 1.5 }}>
                {t('confirmation.push_body', { host: host.n, time: host.responseTime })}
              </Txt>
            </div>
          </div>}

          <HostPoliciesBlock T={T} host={host} title={t('confirmation.terms_of', { host: host.n })} />

          {view === 'sent' && <>
          <H T={T} size="h5" style={{ marginTop: 22, marginBottom: 10 }}>{t('confirmation.what_next')}</H>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <NextStep T={T} icon="chat" l={t('confirmation.message_host', { host: host.n })} sub={t('confirmation.message_host_sub')}
              action={() => navigate('/profilo/messaggi')} />
            <NextStep T={T} icon="heart" l={t('confirmation.save_similar')} sub={t('confirmation.save_similar_sub')}
              action={() => navigate('/cerca')} />
            <NextStep T={T} icon="user" l={t('confirmation.complete_profile')} sub={t('confirmation.complete_profile_sub')}
              action={() => navigate('/profilo/dati')} />
          </div>
          </>}
        </div>
      </div>

      <div style={{
        flex: 'none',
        background: T.bg, borderTop: `1px solid ${T.line}`,
        padding: isDesktop ? '14px 40px 20px' : '12px 18px max(20px, env(safe-area-inset-bottom))',
      }}>
        <div style={{ maxWidth: isDesktop ? 720 : '100%', margin: '0 auto', display: 'flex', gap: 10 }}>
          <Button T={T} variant="outline" onClick={goHome}>{t('nav.home')}</Button>
          {view === 'error' && (
            <>
              <Button T={T} variant="outline" onClick={() => navigate(`/prenota/${car.id}`)}>{t('confirmation.edit_request')}</Button>
              <Button T={T} variant="accent" full onClick={send}>{t('common.retry')}</Button>
            </>
          )}
          {view === 'signin' && (
            <Button T={T} variant="accent" full onClick={() => openAuthModal()}>{t('confirmation.signin_title')}</Button>
          )}
          {view === 'sent' && (
            <Button T={T} variant="accent" iconRight="arrowRight" full onClick={() => navigate('/prenotazioni')}>
              {t('confirmation.go_to_bookings')}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

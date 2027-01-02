import { useTranslation } from 'react-i18next';
import { Icon } from '../../../components/icons.jsx';
import { Txt } from '../../../components/ui.jsx';
import { useToast } from '../../../state/ToastContext.jsx';
import { contactLinks, storefrontPath } from '../services/storefrontModel.js';
import { NS } from '../i18n.js';

// Stesso aspetto dei contatti diretti della scheda veicolo (Vehicle.jsx):
// WhatsApp verde, telefono bianco con bordo. track = (kind, extra) => void.

const WA_GREEN = '#25D366';

export function shareStorefront({ store, t, toast, track }) {
  const url = `${window.location.origin}${storefrontPath(store.slug)}`;
  const title = t('share_title', { name: store.name });
  track('share');
  if (navigator.share) {
    navigator.share({ title, url }).catch(() => {});
  } else if (navigator.clipboard) {
    navigator.clipboard.writeText(url).then(
      () => toast.success(t('link_copied')),
      () => toast.error(t('link_copy_failed')),
    );
  }
}

const linkBtn = (T) => ({
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8,
  fontFamily: T.fontBody, fontWeight: 600, fontSize: 15, padding: '12px 18px',
  borderRadius: T.r.pill, textDecoration: 'none', cursor: 'pointer', whiteSpace: 'nowrap',
  minHeight: 44, boxSizing: 'border-box',
});

// Pulsanti in riga (testata desktop) o in colonna (card contatti).
export function ContactButtons({ T, store, track, layout = 'row', showShare = true }) {
  const { t } = useTranslation(NS);
  const toast = useToast();
  const { waUrl, telUrl, mailUrl } = contactLinks(store);
  const base = linkBtn(T);
  const full = layout === 'column' ? { width: '100%' } : {};
  return (
    <div style={{ display: 'flex', flexDirection: layout === 'column' ? 'column' : 'row', flexWrap: 'wrap', gap: 10 }}>
      {waUrl && (
        <a href={waUrl} target="_blank" rel="noopener noreferrer" onClick={() => track('whatsapp_click')}
          style={{ ...base, ...full, background: WA_GREEN, color: '#fff' }}>
          <Icon name="chat" size={18} color="#fff" T={T} /> {t('whatsapp')}
        </a>
      )}
      {telUrl && (
        <a href={telUrl} onClick={() => track('phone_click')}
          style={{ ...base, ...full, background: T.surface, color: T.ink1, border: `1px solid ${T.lineStrong}` }}>
          <Icon name="phone" size={17} color={T.ink1} T={T} /> {t('call')}
        </a>
      )}
      {mailUrl && layout === 'column' && (
        <a href={mailUrl} style={{ ...base, ...full, background: 'transparent', color: T.ink1, border: `1px solid ${T.line}` }}>
          {t('email')}
        </a>
      )}
      {showShare && (
        <button type="button" onClick={() => shareStorefront({ store, t, toast, track })}
          style={{ ...base, ...full, background: 'transparent', color: T.ink1, border: `1px solid ${T.line}` }}>
          <Icon name="share" size={16} color={T.ink1} T={T} /> {t('share')}
        </button>
      )}
      {!waUrl && !telUrl && (
        <Txt T={T} size={13} color={T.ink3} style={{ alignSelf: 'center' }}>{t('no_contacts')}</Txt>
      )}
    </div>
  );
}

// Barra di contatto persistente su mobile (in fondo all'area che scorre).
export function ContactBar({ T, store, track }) {
  const { t } = useTranslation(NS);
  const toast = useToast();
  const { waUrl, telUrl } = contactLinks(store);
  if (!waUrl && !telUrl) return null;
  const base = linkBtn(T);
  return (
    <div role="region" aria-label={t('contact_bar_label', { name: store.name })} style={{
      position: 'sticky', bottom: 0, zIndex: 20, marginTop: 'auto',
      display: 'flex', gap: 8, alignItems: 'center',
      padding: '10px 14px calc(10px + env(safe-area-inset-bottom))',
      background: T.surface, borderTop: `1px solid ${T.line}`, boxShadow: '0 -6px 20px rgba(20,15,5,0.06)',
    }}>
      <button type="button" aria-label={t('share')} onClick={() => shareStorefront({ store, t, toast, track })}
        style={{ width: 44, height: 44, flex: 'none', borderRadius: '50%', border: `1px solid ${T.line}`, background: T.surface, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
        <Icon name="share" size={17} color={T.ink1} T={T} />
      </button>
      {telUrl && (
        <a href={telUrl} onClick={() => track('phone_click')}
          style={{ ...base, flex: 1, padding: '12px 10px', background: T.surface, color: T.ink1, border: `1px solid ${T.lineStrong}` }}>
          <Icon name="phone" size={17} color={T.ink1} T={T} /> {t('call')}
        </a>
      )}
      {waUrl && (
        <a href={waUrl} target="_blank" rel="noopener noreferrer" onClick={() => track('whatsapp_click')}
          style={{ ...base, flex: 1.4, padding: '12px 10px', background: WA_GREEN, color: '#fff' }}>
          <Icon name="chat" size={18} color="#fff" T={T} /> {t('whatsapp')}
        </a>
      )}
    </div>
  );
}

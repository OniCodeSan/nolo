import { H, TabPills, Txt } from '../../../components/ui.jsx';
import { SponsoredAd } from './SponsoredCards.jsx';

// Anteprima dell'annuncio dentro una finta pagina di risultati. Le card sono
// inerti (interactive=false) e nessuna funzione di tracciamento viene chiamata:
// l'anteprima non genera visualizzazioni né clic.

function Placeholder({ T, layout }) {
  const bar = (w, h = 10) => <span style={{ display: 'block', width: w, height: h, borderRadius: 6, background: T.surfaceAlt }} />;
  if (layout === 'list') {
    return (
      <div aria-hidden="true" style={{ display: 'flex', gap: 10, padding: 10, background: T.surface, border: `1px solid ${T.line}`, borderRadius: T.r.lg, opacity: 0.55 }}>
        <span style={{ width: 110, aspectRatio: '1.4 / 1', borderRadius: T.r.md, background: T.surfaceAlt, flex: 'none' }} />
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 6 }}>{bar('70%')}{bar('40%')}{bar('30%', 14)}</div>
      </div>
    );
  }
  return (
    <div aria-hidden="true" style={{ background: T.surface, border: `1px solid ${T.line}`, borderRadius: T.r.lg, overflow: 'hidden', opacity: 0.55 }}>
      <span style={{ display: 'block', aspectRatio: '1.5 / 1', background: T.surfaceAlt }} />
      <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>{bar('75%')}{bar('45%')}{bar('35%', 14)}</div>
    </div>
  );
}

export function AdPreview({ T, ad, device, onDevice, placeLabel, compact }) {
  const mobile = device === 'mobile';
  const heading = placeLabel ? `Auto a noleggio a ${placeLabel.split(',')[0]}` : 'Risultati della ricerca';
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {onDevice && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <TabPills T={T} tabs={[{ id: 'desktop', l: 'Desktop' }, { id: 'mobile', l: 'Smartphone' }]} value={device} onChange={onDevice} />
          {!compact && <Txt T={T} size={11} color={T.ink3}>Anteprima · nessun dato registrato</Txt>}
        </div>
      )}
      <div data-testid="adv-preview" data-device={device} style={{ display: 'flex', justifyContent: 'center' }}>
        <div style={{
          width: '100%', maxWidth: mobile ? 340 : 560, boxSizing: 'border-box',
          background: '#FAF7F0', border: `1px solid ${T.line}`, borderRadius: mobile ? 28 : T.r.lg,
          padding: mobile ? '18px 12px' : 16, boxShadow: mobile ? `0 0 0 6px ${T.ink1}` : T.sh.soft,
        }}>
          <H T={T} size="h4" style={{ display: 'block', marginBottom: 10, fontSize: mobile ? 15 : 16 }}>{heading}</H>
          {!ad ? (
            <Txt T={T} size={13} color={T.ink3} style={{ display: 'block', padding: '30px 8px', textAlign: 'center' }}>Scegli cosa promuovere per vedere l’anteprima.</Txt>
          ) : mobile ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <SponsoredAd T={T} ad={ad} layout={ad.format === 'vehicle' ? 'list' : 'grid'} interactive={false} />
              <Placeholder T={T} layout="list" />
              <Placeholder T={T} layout="list" />
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: ad.format === 'fleet' ? '1fr' : 'minmax(0, 1.1fr) minmax(0, 1fr)', gap: 12 }}>
              <SponsoredAd T={T} ad={ad} layout="grid" interactive={false} />
              {ad.format === 'fleet'
                ? <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}><Placeholder T={T} /><Placeholder T={T} /></div>
                : <Placeholder T={T} />}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

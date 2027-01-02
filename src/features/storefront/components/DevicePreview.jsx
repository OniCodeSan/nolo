import { useEffect, useRef, useState } from 'react';
import { TabPills, Txt } from '../../../components/ui.jsx';
import { StorefrontView } from './StorefrontView.jsx';

const DESKTOP_W = 1200;
const noTrack = () => {};

// La vetrina com'è, in una cornice. I link non portano fuori dall'editor e
// nessun evento ADV parte dall'anteprima.
export function DevicePreview({ T, store, reviews, demoReviews, device, onDevice, height = 680 }) {
  const boxRef = useRef(null);
  const [boxW, setBoxW] = useState(600);
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setBoxW(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const stopLinks = (e) => { if (e.target.closest('a')) e.preventDefault(); };
  const zoom = Math.min(1, boxW / DESKTOP_W);

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 10, flexWrap: 'wrap' }}>
        <TabPills T={T} tabs={[{ id: 'desktop', l: 'Desktop' }, { id: 'mobile', l: 'Smartphone' }]} value={device} onChange={onDevice} />
        <Txt T={T} size={11} color={T.ink3}>Anteprima della bozza · i link sono disattivati</Txt>
      </div>
      <div ref={boxRef} data-testid="sf-preview" data-device={device} style={{ display: 'flex', justifyContent: 'center' }}>
        {device === 'desktop' ? (
          <div onClickCapture={stopLinks} style={{ width: '100%', height, overflow: 'auto', borderRadius: 12, border: `1px solid ${T.lineStrong}`, background: T.bg, boxShadow: T.sh.raised }}>
            <div style={{ width: DESKTOP_W, zoom }}>
              <StorefrontView T={T} store={store} reviews={reviews} demoReviews={demoReviews} isDesktop track={noTrack} />
            </div>
          </div>
        ) : (
          <div style={{ padding: 10, borderRadius: 38, background: T.ink1, boxShadow: T.sh.deep }}>
            <div onClickCapture={stopLinks} style={{ width: 375, maxWidth: 'calc(100vw - 80px)', height: Math.min(height, 740), overflow: 'auto', borderRadius: 28, background: T.bg, display: 'flex', flexDirection: 'column' }}>
              <StorefrontView T={T} store={store} reviews={reviews} demoReviews={demoReviews} isDesktop={false} track={noTrack} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

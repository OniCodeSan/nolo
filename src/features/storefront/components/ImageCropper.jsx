import { useEffect, useRef, useState } from 'react';
import { Button, H, Txt } from '../../../components/ui.jsx';

// Ritaglio con canvas, senza librerie: trascina per spostare, cursore o rotella
// per lo zoom, frecce da tastiera per i ritocchi. Esporta un File pronto per
// l'upload. guide = rapporto dell'area visibile su mobile (solo copertina).

export const CROP_PRESETS = {
  logo: { aspect: 1, width: 512, height: 512, type: 'image/png', title: 'Ritaglia il logo', hint: 'Il logo appare in un riquadro quadrato con gli angoli arrotondati.' },
  cover: { aspect: 3, width: 1800, height: 600, type: 'image/jpeg', title: 'Ritaglia la copertina', hint: 'Su smartphone si vede la parte dentro la cornice tratteggiata.', guide: 390 / 168 },
};

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

// preset facoltativo: formato di ritaglio esterno (es. grafica ADV-04).
export function ImageCropper({ T, file, kind, preset: customPreset, onCancel, onConfirm }) {
  const preset = customPreset || CROP_PRESETS[kind];
  const frameRef = useRef(null);
  const [img, setImg] = useState(null);
  const [error, setError] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [frameW, setFrameW] = useState(480);
  const [busy, setBusy] = useState(false);
  const drag = useRef(null);

  useEffect(() => {
    // L'URL si revoca solo a caricamento concluso: con StrictMode l'effetto
    // gira due volte e revocarlo subito farebbe fallire il primo caricamento.
    let live = true;
    const url = URL.createObjectURL(file);
    const image = new Image();
    const settle = (ok) => {
      if (!live) return URL.revokeObjectURL(url);
      if (ok) { setError(null); setImg(image); } else setError('Immagine non leggibile. Prova con un file JPG o PNG.');
    };
    image.onload = () => settle(true);
    image.onerror = () => settle(false);
    image.src = url;
    return () => { live = false; if (image.complete) URL.revokeObjectURL(url); };
  }, [file]);

  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setFrameW(Math.round(entry.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [img]);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onCancel(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);

  const frameH = Math.round(frameW / preset.aspect);
  const base = img ? Math.max(frameW / img.naturalWidth, frameH / img.naturalHeight) : 1;
  const scale = base * zoom;
  const dispW = img ? img.naturalWidth * scale : 0;
  const dispH = img ? img.naturalHeight * scale : 0;
  const maxX = Math.max(0, (dispW - frameW) / 2);
  const maxY = Math.max(0, (dispH - frameH) / 2);
  const ox = clamp(offset.x, -maxX, maxX);
  const oy = clamp(offset.y, -maxY, maxY);
  const small = img && (img.naturalWidth < preset.width / 2 || img.naturalHeight < preset.height / 2);

  const move = (dx, dy) => setOffset(o => ({ x: clamp(o.x + dx, -maxX, maxX), y: clamp(o.y + dy, -maxY, maxY) }));

  const confirm = async () => {
    if (!img) return;
    setBusy(true);
    const left = frameW / 2 + ox - dispW / 2;
    const top = frameH / 2 + oy - dispH / 2;
    const canvas = document.createElement('canvas');
    canvas.width = preset.width;
    canvas.height = preset.height;
    const ctx = canvas.getContext('2d');
    if (preset.type === 'image/jpeg') { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height); }
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, -left / scale, -top / scale, frameW / scale, frameH / scale, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      setBusy(false);
      if (!blob) { setError('Ritaglio non riuscito.'); return; }
      const ext = preset.type === 'image/png' ? 'png' : 'jpg';
      onConfirm(new File([blob], `${kind}.${ext}`, { type: preset.type }));
    }, preset.type, 0.86);
  };

  const guideW = preset.guide ? Math.min(frameW, frameH * preset.guide) : null;

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="sf-crop-title" style={{
      position: 'fixed', inset: 0, zIndex: 100, background: 'rgba(21,17,10,0.55)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16,
    }}>
      <div style={{ width: '100%', maxWidth: 640, background: T.surface, borderRadius: T.r.lg, boxShadow: T.sh.deep, padding: 20, boxSizing: 'border-box', maxHeight: '100%', overflow: 'auto' }}>
        <div id="sf-crop-title"><H T={T} as="h2" size="h4">{preset.title}</H></div>
        <Txt T={T} size={13} color={T.ink2} style={{ display: 'block', margin: '4px 0 14px' }}>{preset.hint}</Txt>
        {error ? (
          <Txt T={T} size={13} color={T.alert} style={{ display: 'block', padding: '24px 0' }}>{error}</Txt>
        ) : (
          <>
            <div
              ref={frameRef}
              tabIndex={0}
              role="application"
              aria-label="Area di ritaglio. Trascina o usa le frecce per spostare l'immagine, + e - per lo zoom."
              onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY }; }}
              onPointerMove={(e) => {
                if (!drag.current) return;
                move(e.clientX - drag.current.x, e.clientY - drag.current.y);
                drag.current = { x: e.clientX, y: e.clientY };
              }}
              onPointerUp={() => { drag.current = null; }}
              onWheel={(e) => setZoom(z => clamp(z - e.deltaY * 0.0015, 1, 4))}
              onKeyDown={(e) => {
                const step = e.shiftKey ? 30 : 8;
                if (e.key === 'ArrowLeft') move(step, 0);
                else if (e.key === 'ArrowRight') move(-step, 0);
                else if (e.key === 'ArrowUp') move(0, step);
                else if (e.key === 'ArrowDown') move(0, -step);
                else if (e.key === '+' || e.key === '=') setZoom(z => clamp(z + 0.1, 1, 4));
                else if (e.key === '-') setZoom(z => clamp(z - 0.1, 1, 4));
                else return;
                e.preventDefault();
              }}
              style={{
                position: 'relative', width: '100%', height: frameH || 200, overflow: 'hidden',
                borderRadius: kind === 'logo' ? T.r.xl : T.r.md, background: T.surfaceAlt,
                cursor: 'grab', touchAction: 'none', outlineOffset: 3,
              }}>
              {img && (
                <img src={img.src} alt="" draggable={false} style={{
                  position: 'absolute', left: frameW / 2 + ox - dispW / 2, top: frameH / 2 + oy - dispH / 2,
                  width: dispW, height: dispH, maxWidth: 'none', userSelect: 'none', pointerEvents: 'none',
                }} />
              )}
              {guideW && (
                <div aria-hidden="true" style={{
                  position: 'absolute', top: 0, bottom: 0, left: (frameW - guideW) / 2, width: guideW,
                  border: '2px dashed rgba(255,255,255,0.9)', boxShadow: '0 0 0 9999px rgba(21,17,10,0.25)', pointerEvents: 'none',
                }} />
              )}
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 14 }}>
              <Txt T={T} size={12} weight={600} color={T.ink2}>Zoom</Txt>
              <input type="range" min="1" max="4" step="0.01" value={zoom} onChange={(e) => setZoom(Number(e.target.value))} style={{ flex: 1, accentColor: T.ink1 }} />
            </label>
            {small && <Txt T={T} size={12} color={T.coral} style={{ display: 'block', marginTop: 8 }}>L’immagine è piccola: potrebbe apparire sgranata. Consigliati almeno {preset.width}×{preset.height} px.</Txt>}
          </>
        )}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
          <Button T={T} variant="ghost" onClick={onCancel}>Annulla</Button>
          <Button T={T} variant="accent" icon="check" onClick={confirm} disabled={!img || busy || !!error}>{busy ? 'Preparo…' : 'Usa immagine'}</Button>
        </div>
      </div>
    </div>
  );
}

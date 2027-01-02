import { useEffect, useId, useRef, useState } from 'react';
import { H, Txt } from '../../../components/ui.jsx';
import { Icon } from '../../../components/icons.jsx';
import { formatDuration, formatMB } from '../guideModel.js';
import { VIDEO_FILES } from '../content/videos.generated.js';

// Video tutorial caricato solo su richiesta: finché non si preme "Guarda il
// video" la pagina scarica soltanto il poster. Niente autoplay: la
// riproduzione parte solo dopo il clic su "Guarda il video" (gesto esplicito), con
// controlli nativi, sottotitoli italiani attivi e trascrizione testuale.
export function VideoPlayer({ T, video, isDesktop }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const titleId = useId();
  const files = VIDEO_FILES[video.id];
  useEffect(() => {
    if (!open || !ref.current) return;
    ref.current.focus();
    ref.current.play?.().catch(() => { /* il browser può chiedere un altro clic */ });
  }, [open]);
  if (!files) return null;
  const poster = `/adv-guides/video/${video.id}.jpg`;
  return (
    <section aria-labelledby={titleId} data-testid="guide-video" data-video={video.id} style={{ margin: '0 0 22px', borderRadius: T.r.lg, overflow: 'hidden', background: T.ink1, boxShadow: T.sh.raised }}>
      <div style={{ position: 'relative', aspectRatio: `${files.width} / ${files.height}`, background: '#000' }}>
        {open ? (
          <video
            ref={ref} controls preload="metadata" playsInline poster={poster} data-testid="guide-video-element"
            aria-label={`Video: ${video.title}`}
            style={{ display: 'block', width: '100%', height: '100%' }}
          >
            {files.sources.map(s => <source key={s.src} src={s.src} type={s.type} />)}
            <track kind="captions" srcLang="it" label="Italiano" src={`/adv-guides/video/${video.id}.it.vtt`} default />
            Il tuo browser non riproduce il video. <a href={files.sources[0].src}>Scarica il video</a>.
          </video>
        ) : (
          <button type="button" onClick={() => setOpen(true)} data-testid="guide-video-play" aria-describedby={titleId} style={{
            position: 'absolute', inset: 0, width: '100%', height: '100%', padding: 0, border: 'none', cursor: 'pointer',
            background: `#000 url(${poster}) center / cover no-repeat`,
          }}>
            <span style={{
              position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%, -50%)', display: 'inline-flex', alignItems: 'center', gap: 10,
              padding: isDesktop ? '14px 22px' : '12px 18px', borderRadius: 999, background: T.accent, color: T.ink1, boxShadow: T.sh.deep,
              fontFamily: T.fontBody, fontSize: isDesktop ? 17 : 15, fontWeight: 700, whiteSpace: 'nowrap',
            }}>
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l13-7.5z" fill={T.ink1} /></svg>
              Guarda il video
            </span>
            <span style={{ position: 'absolute', right: 10, bottom: 10, padding: '4px 10px', borderRadius: 999, background: 'rgba(0,0,0,0.72)', color: '#fff', fontFamily: T.fontBody, fontSize: 13 }}>
              {formatDuration(files.duration)} · {formatMB(files.bytes)}
            </span>
          </button>
        )}
      </div>
      <div style={{ padding: '14px 16px', background: T.surface, borderTop: `1px solid ${T.line}` }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <H T={T} as="h2" size="h4" style={{ fontSize: 17 }}><span id={titleId}>{video.title}</span></H>
          <Txt T={T} size={12} color={T.ink2}>{formatDuration(files.duration)} · sottotitoli in italiano · con voce</Txt>
        </div>
        <Txt T={T} size={14} color={T.ink2} style={{ display: 'block', marginTop: 4, lineHeight: 1.45 }}>{video.description}</Txt>
        <details style={{ marginTop: 10 }} data-testid="guide-transcript">
          <summary style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6, fontFamily: T.fontBody, fontSize: 14, fontWeight: 600, color: T.ink1, padding: '6px 0' }}>
            Leggi la trascrizione <span className="advg-chev" aria-hidden="true" style={{ display: 'inline-flex' }}><Icon name="chevronDown" size={16} T={T} /></span>
          </summary>
          <ol style={{ margin: '8px 0 0', paddingLeft: 20, display: 'grid', gap: 6 }}>
            {video.scenes.map((s, i) => <li key={i}><Txt T={T} size={14} color={T.ink1} style={{ lineHeight: 1.5 }}>{s.say}</Txt></li>)}
          </ol>
          <Txt T={T} size={13} color={T.ink2} style={{ display: 'block', marginTop: 10 }}>
            File: <a href={`/adv-guides/video/${video.id}.it.vtt`} download>sottotitoli (WebVTT)</a> · <a href={`/adv-guides/video/${video.id}.trascrizione.txt`} download>trascrizione (testo)</a>
          </Txt>
        </details>
      </div>
    </section>
  );
}

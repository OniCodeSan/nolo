import { Fragment, useId, useLayoutEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { H, Txt } from '../../../components/ui.jsx';
import { Icon } from '../../../components/icons.jsx';
import { guidePath, inlineParts, stepCount } from '../guideModel.js';
import { IMAGES } from '../content/images.generated.js';

// Testo con **grassetto** per i nomi di pulsanti e campi dell'interfaccia.
export function Rich({ text }) {
  return inlineParts(String(text)).map((p, i) => (p.strong ? <strong key={i}>{p.text}</strong> : <Fragment key={i}>{p.text}</Fragment>));
}

export const srOnly = { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap', margin: -1, padding: 0, border: 0 };

export const focusRing = (T) => `
  .advg a:focus-visible, .advg button:focus-visible, .advg summary:focus-visible, .advg input:focus-visible {
    outline: 3px solid ${T.ink1}; outline-offset: 2px; border-radius: 10px;
  }
  .advg details > summary { list-style: none; }
  .advg details > summary::-webkit-details-marker { display: none; }
  .advg details[open] > summary .advg-chev { transform: rotate(180deg); }
  @media (prefers-reduced-motion: no-preference) { .advg-card { transition: box-shadow .15s ease, transform .15s ease; } .advg-card:hover { transform: translateY(-1px); } }
`;

// Nell'app si scorre dentro <main>, non nella finestra: cambiando guida si
// riparte dall'inizio (salvo #ancora, gestita dalla pagina).
function scrollParent(el) {
  for (let n = el?.parentElement; n; n = n.parentElement) {
    const o = getComputedStyle(n).overflowY;
    if ((o === 'auto' || o === 'scroll') && n.scrollHeight > n.clientHeight) return n;
  }
  return document.scrollingElement;
}

export function Page({ T, isDesktop, children, testId }) {
  const ref = useRef(null);
  const { pathname, hash } = useLocation();
  useLayoutEffect(() => {
    if (hash) return;
    const sp = scrollParent(ref.current);
    if (sp) sp.scrollTop = 0;
  }, [pathname]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div ref={ref} className="advg" data-testid={testId} style={{ background: T.bg, flex: 1, minWidth: 0 }}>
      <style>{focusRing(T)}</style>
      <div style={{ maxWidth: 1040, margin: '0 auto', padding: isDesktop ? '28px 32px 64px' : '18px 16px 48px', boxSizing: 'border-box' }}>
        {children}
      </div>
    </div>
  );
}

export function Breadcrumb({ T, items }) {
  return (
    <nav aria-label="Percorso" style={{ marginBottom: 14 }}>
      <ol style={{ display: 'flex', flexWrap: 'wrap', gap: 6, listStyle: 'none', margin: 0, padding: 0, fontFamily: T.fontBody, fontSize: 13, color: T.ink2 }}>
        {items.map((it, i) => (
          <li key={i} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {i > 0 && <span aria-hidden="true" style={{ color: T.ink3 }}>›</span>}
            {it.to ? <Link to={it.to} style={{ color: T.ink2 }}>{it.label}</Link> : <span aria-current="page" style={{ color: T.ink1, fontWeight: 600 }}>{it.label}</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function SearchBox({ T, value, onChange, resultText, autoFocus }) {
  const id = useId();
  return (
    <form role="search" onSubmit={(e) => e.preventDefault()}>
      <label htmlFor={id} style={srOnly}>Cerca nelle guide</label>
      <div style={{ position: 'relative' }}>
      <span aria-hidden="true" style={{ position: 'absolute', left: 16, top: '50%', transform: 'translateY(-50%)', display: 'flex' }}>
        <Icon name="search" size={20} color={T.ink2} T={T} />
      </span>
      <input
        id={id} type="search" value={value} autoFocus={autoFocus} autoComplete="off" enterKeyHint="search"
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Escape' && value) { e.preventDefault(); onChange(''); } }}
        placeholder="Cerca: foto, prezzi, verifica, campagna…"
        aria-describedby={`${id}-count`}
        data-testid="guide-search"
        style={{
          width: '100%', boxSizing: 'border-box', height: 54, padding: '0 48px 0 46px', borderRadius: 999,
          border: `1.5px solid ${T.lineStrong}`, background: T.surface, color: T.ink1,
          fontFamily: T.fontBody, fontSize: 16, boxShadow: T.sh.soft,
        }}
      />
      {value && (
        <button type="button" onClick={() => onChange('')} aria-label="Cancella la ricerca" style={{
          position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)', width: 38, height: 38, borderRadius: 999,
          border: 'none', background: T.surfaceAlt, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}><Icon name="x" size={16} color={T.ink1} T={T} /></button>
      )}
      </div>
      <Txt T={T} size={13} color={T.ink2} id={`${id}-count`} aria-live="polite" data-testid="guide-count" style={{ display: 'block', marginTop: 8, minHeight: 19, paddingLeft: 4 }}>{resultText}</Txt>
    </form>
  );
}

export function CategoryFilter({ T, categories, counts, value, onChange }) {
  const all = [{ id: '', label: 'Tutte', icon: 'grid' }, ...categories];
  return (
    <div role="group" aria-label="Categorie" data-testid="guide-categories" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
      {all.map(c => {
        const on = value === c.id;
        return (
          <button key={c.id || 'all'} type="button" aria-pressed={on} onClick={() => onChange(c.id)} style={{
            display: 'inline-flex', alignItems: 'center', gap: 7, minHeight: 40, padding: '0 14px', borderRadius: 999, cursor: 'pointer',
            fontFamily: T.fontBody, fontSize: 14, fontWeight: on ? 700 : 500,
            background: on ? T.ink1 : T.surface, color: on ? '#fff' : T.ink1, border: `1px solid ${on ? T.ink1 : T.line}`,
          }}>
            <Icon name={c.icon} size={16} color={on ? '#fff' : T.ink2} T={T} />
            {c.label}
            {c.id && counts?.[c.id] != null && <span style={{ opacity: 0.7, fontWeight: 500 }}>{counts[c.id]}</span>}
          </button>
        );
      })}
    </div>
  );
}

export function GuideCard({ T, guide, category, hasVideo }) {
  return (
    <Link to={guidePath(guide.slug)} className="advg-card" data-guide={guide.slug} style={{
      display: 'flex', flexDirection: 'column', gap: 8, padding: 16, borderRadius: T.r.lg, textDecoration: 'none', color: T.ink1,
      background: T.surface, border: `1px solid ${T.line}`, boxShadow: T.sh.soft, minHeight: 132, boxSizing: 'border-box',
    }}>
      <span style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <Txt T={T} size={12} weight={600} color={T.ink2} style={{ textTransform: 'uppercase', letterSpacing: '0.06em' }}>{category?.label}</Txt>
        {guide.public && <Tag T={T} tone="green">Senza accesso</Tag>}
        {hasVideo && <Tag T={T} tone="accent" icon="eye">Video</Tag>}
      </span>
      <H T={T} as="h3" size="h4" style={{ fontSize: 17, lineHeight: 1.25 }}>{guide.title}</H>
      <Txt T={T} size={14} color={T.ink2} style={{ lineHeight: 1.45 }}>{guide.summary}</Txt>
      <Txt T={T} size={12} color={T.ink3} style={{ marginTop: 'auto' }}>{guide.minutes} min · {stepCount(guide)} passaggi</Txt>
    </Link>
  );
}

export function Tag({ T, tone = 'neutral', icon, children }) {
  const c = { neutral: [T.surfaceAlt, T.ink1], green: [T.greenSoft, '#14573A'], accent: [T.accentSoft, T.ink1], coral: [T.coralSoft, '#8A2A14'], blue: [T.blueSoft, '#22428A'] }[tone];
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '3px 9px', borderRadius: 999, background: c[0], color: c[1], fontFamily: T.fontBody, fontSize: 12, fontWeight: 600, lineHeight: 1.3 }}>
      {icon && <Icon name={icon} size={12} color={c[1]} T={T} />}{children}
    </span>
  );
}

export function Callout({ T, tone = 'info', title, children, testId }) {
  const c = { info: [T.blueSoft, '#22428A', 'bell'], demo: [T.accentSoft, T.ink1, 'sparkle'], warn: [T.coralSoft, '#8A2A14', 'bell'], ok: [T.greenSoft, '#14573A', 'check'] }[tone];
  return (
    <div data-testid={testId} role="note" style={{ display: 'flex', gap: 12, padding: '14px 16px', borderRadius: T.r.md, background: c[0], color: c[1], margin: '0 0 18px' }}>
      <span aria-hidden="true" style={{ flex: 'none', marginTop: 2 }}><Icon name={c[2]} size={18} color={c[1]} T={T} /></span>
      <div style={{ minWidth: 0 }}>
        {title && <Txt T={T} size={15} weight={700} color={c[1]} style={{ display: 'block', marginBottom: 3 }}>{title}</Txt>}
        <Txt T={T} size={14} color={c[1]} style={{ display: 'block', lineHeight: 1.5 }}>{typeof children === 'string' ? <Rich text={children} /> : children}</Txt>
      </div>
    </div>
  );
}

// Schermata della guida: versione smartphone sotto i 700 px.
export function Figure({ T, image, n }) {
  const d = IMAGES[image.name];
  const m = IMAGES[`${image.name}-m`];
  if (!d) return null;
  const src = `/adv-guides/img/${image.name}.webp`;
  return (
    <figure style={{ margin: '14px 0 0' }}>
      <a href={src} target="_blank" rel="noopener" aria-label={`Apri l’immagine del passaggio ${n} a grandezza piena (nuova scheda)`} style={{ display: 'block', borderRadius: T.r.md, overflow: 'hidden', border: `1px solid ${T.line}`, background: T.surface, maxWidth: image.narrow ? 420 : '100%' }}>
        <picture>
          {m && <source media="(max-width: 700px)" srcSet={`/adv-guides/img/${image.name}-m.webp`} width={m.w} height={m.h} />}
          <img src={src} alt={image.alt} width={d.w} height={d.h} loading="lazy" decoding="async" style={{ display: 'block', width: '100%', height: 'auto' }} />
        </picture>
      </a>
      {image.caption && <figcaption style={{ fontFamily: T.fontBody, fontSize: 13, color: T.ink2, marginTop: 6, lineHeight: 1.4 }}>{image.caption}</figcaption>}
    </figure>
  );
}

export function SectionTitle({ T, id, icon, children }) {
  return (
    <H T={T} as="h2" size="h3" style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '30px 0 12px', fontSize: 21 }}>
      {icon && <span aria-hidden="true" style={{ display: 'inline-flex', width: 32, height: 32, borderRadius: 999, background: T.accentSoft, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={16} color={T.ink1} T={T} /></span>}
      <span id={id}>{children}</span>
    </H>
  );
}

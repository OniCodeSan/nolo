import { useEffect, useRef } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { H, Txt } from '../../../components/ui.jsx';
import { Icon } from '../../../components/icons.jsx';
import { CATEGORIES, GUIDES } from '../content/guides.js';
import { VIDEOS } from '../content/videos.js';
import { getGuide, guidePath, neighbours, relatedOf, stepCount } from '../guideModel.js';
import { Breadcrumb, Callout, Figure, Page, Rich, SectionTitle, Tag } from '../components/GuideBits.jsx';
import { VideoPlayer } from '../components/VideoPlayer.jsx';

// Singola guida: /noleggia/guide/:slug. Struttura fissa per tutte le guide:
// prima di iniziare → (video) → passaggi → come verificare → problemi
// frequenti → pulsante per l'azione → guida successiva.
export function GuidePage({ T, isDesktop }) {
  const { slug } = useParams();
  const { hash, key } = useLocation();
  const g = getGuide(GUIDES, slug);
  const h1 = useRef(null);
  // Navigando tra le guide il focus va sul titolo (tastiera e lettori di schermo).
  useEffect(() => { if (key !== 'default' && !hash) h1.current?.focus({ preventScroll: true }); }, [slug]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { document.title = g ? `${g.title} · Guide MoviQ` : 'Guida non trovata · MoviQ'; }, [g]);
  useEffect(() => {
    if (!g || !hash) return;
    const el = document.getElementById(hash.slice(1));
    el?.scrollIntoView({ block: 'start' });
  }, [g, hash]);

  if (!g) {
    return (
      <Page T={T} isDesktop={isDesktop} testId="guide-missing">
        <H T={T} as="h1" size="h2">Guida non trovata</H>
        <Txt T={T} size={15} color={T.ink2} style={{ display: 'block', margin: '8px 0 16px' }}>L’indirizzo potrebbe essere cambiato.</Txt>
        <Link to={guidePath()} style={{ color: T.ink1, fontWeight: 600, fontFamily: T.fontBody }}>Vai a tutte le guide</Link>
      </Page>
    );
  }

  const cat = CATEGORIES.find(c => c.id === g.category);
  const video = VIDEOS.find(v => v.guides.includes(g.slug));
  const { next } = neighbours(GUIDES, g.slug);
  const related = relatedOf(GUIDES, g);
  const action = g.action;
  const actionIsExternal = /^https?:/.test(action.to);

  return (
    <Page T={T} isDesktop={isDesktop} testId="guide-page">
      <Breadcrumb T={T} items={[{ label: 'Guide', to: guidePath() }, { label: cat.label, to: `${guidePath()}?categoria=${cat.id}` }, { label: g.title }]} />
      <article data-guide={g.slug} style={{ maxWidth: 760 }}>
        <header style={{ marginBottom: 18 }}>
          <H T={T} as="h1" size={isDesktop ? 'h1' : 'h2'} style={{ lineHeight: 1.12, outline: 'none' }}><span ref={h1} tabIndex={-1} style={{ outline: 'none' }}>{g.title}</span></H>
          <Txt T={T} size={isDesktop ? 18 : 16} color={T.ink2} style={{ display: 'block', margin: '8px 0 10px', lineHeight: 1.5 }}>{g.summary}</Txt>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Tag T={T}>{g.minutes} min</Tag>
            <Tag T={T}>{stepCount(g)} passaggi</Tag>
            {g.public && <Tag T={T} tone="green">Leggibile senza accesso</Tag>}
            {g.demo && <Tag T={T} tone="accent" icon="sparkle">Funzione in prova</Tag>}
          </div>
        </header>

        {g.demo && <Callout T={T} tone="demo" title="Cosa è già attivo e cosa no" testId="guide-demo">{g.demo}</Callout>}
        {g.notice && <Callout T={T} tone="info" title={g.notice.title}>{g.notice.text}</Callout>}

        <section aria-labelledby="prima" data-testid="guide-prereq" style={{ padding: '16px 18px', borderRadius: T.r.lg, background: T.surface, border: `1px solid ${T.line}` }}>
          <H T={T} as="h2" size="h4" style={{ fontSize: 17, marginBottom: 8 }}><span id="prima">Prima di iniziare</span></H>
          <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'grid', gap: 8 }}>
            {g.prerequisites.map((p, i) => (
              <li key={i} style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                <span aria-hidden="true" style={{ flex: 'none', marginTop: 2 }}><Icon name="check" size={16} color={T.green} T={T} /></span>
                <Txt T={T} size={15} style={{ lineHeight: 1.5 }}><Rich text={p} /></Txt>
              </li>
            ))}
          </ul>
        </section>

        {video && (
          <div id="video" style={{ marginTop: 22, scrollMarginTop: 16 }}>
            <VideoPlayer T={T} video={video} isDesktop={isDesktop} />
          </div>
        )}

        <SectionTitle T={T} id="passaggi" icon="list">Passaggi</SectionTitle>
        <ol data-testid="guide-steps" style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 14 }}>
          {g.steps.map((s, i) => (
            <li key={i} data-step={i + 1} style={{ padding: isDesktop ? '18px 20px' : '16px 14px', borderRadius: T.r.lg, background: T.surface, border: `1px solid ${T.line}` }}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                <span aria-hidden="true" style={{ flex: 'none', width: 32, height: 32, borderRadius: 999, background: T.accent, color: T.ink1, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: T.fontDisplay, fontWeight: 700, fontSize: 16 }}>{i + 1}</span>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <H T={T} as="h3" size="h4" style={{ fontSize: 17, lineHeight: 1.3, marginTop: 4 }}><span style={srOnlyInline}>Passaggio {i + 1}: </span>{s.title}</H>
                  {[].concat(s.text || []).map((p, j) => <Txt key={j} T={T} size={15} style={{ display: 'block', marginTop: 6, lineHeight: 1.55 }}><Rich text={p} /></Txt>)}
                  {s.tip && (
                    <Txt T={T} size={14} color={T.ink2} style={{ display: 'flex', gap: 8, marginTop: 8, lineHeight: 1.5, padding: '8px 10px', borderRadius: 10, background: T.bg }}>
                      <span aria-hidden="true">💡</span><span><strong>Consiglio:</strong> <Rich text={s.tip} /></span>
                    </Txt>
                  )}
                </div>
              </div>
              {s.image && <Figure T={T} image={s.image} n={i + 1} />}
            </li>
          ))}
        </ol>

        <SectionTitle T={T} id="risultato" icon="check">Come capire che è andato tutto bene</SectionTitle>
        <div data-testid="guide-result" style={{ padding: '14px 18px', borderRadius: T.r.lg, background: T.greenSoft, color: '#14573A' }}>
          <Txt T={T} size={15} color="#14573A" style={{ display: 'block', lineHeight: 1.55 }}><Rich text={g.result} /></Txt>
        </div>

        <SectionTitle T={T} id="problemi" icon="bell">Problemi frequenti</SectionTitle>
        <div data-testid="guide-errors" style={{ display: 'grid', gap: 8 }}>
          {g.errors.map((e, i) => (
            <details key={i} style={{ borderRadius: T.r.md, background: T.surface, border: `1px solid ${T.line}` }}>
              <summary style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: '13px 16px', minHeight: 24, fontFamily: T.fontBody, fontSize: 15, fontWeight: 600, color: T.ink1 }}>
                <span><Rich text={e.problem} /></span>
                <span className="advg-chev" aria-hidden="true" style={{ display: 'inline-flex', flex: 'none' }}><Icon name="chevronDown" size={18} T={T} /></span>
              </summary>
              <Txt T={T} size={15} color={T.ink1} style={{ display: 'block', padding: '0 16px 14px', lineHeight: 1.55 }}><Rich text={e.solution} /></Txt>
            </details>
          ))}
        </div>

        <div data-testid="guide-action" style={{ marginTop: 26, padding: isDesktop ? '20px 22px' : '18px 16px', borderRadius: T.r.lg, background: T.ink1, color: '#fff', display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
          <Txt T={T} size={16} weight={600} color="#fff" style={{ flex: 1, minWidth: 200, lineHeight: 1.4 }}>{action.lead || 'Pronto? Vai direttamente alla schermata giusta.'}</Txt>
          {actionIsExternal
            ? <a href={action.to} style={actionStyle(T)}>{action.label}</a>
            : <Link to={action.to} style={actionStyle(T)} data-testid="guide-action-link">{action.label} <Icon name="arrowRight" size={16} color={T.ink1} T={T} /></Link>}
        </div>

        {next && (
          <Link to={guidePath(next.slug)} data-testid="guide-next" className="advg-card" style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 14, padding: '14px 16px', borderRadius: T.r.lg, border: `1px solid ${T.line}`, background: T.surface, textDecoration: 'none', color: T.ink1 }}>
            <span style={{ flex: 1, minWidth: 0 }}>
              <Txt T={T} size={12} weight={600} color={T.ink2} style={{ display: 'block', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Guida successiva</Txt>
              <Txt T={T} size={16} weight={700} style={{ display: 'block', marginTop: 2 }}>{next.title}</Txt>
            </span>
            <Icon name="chevron" size={20} T={T} />
          </Link>
        )}

        {related.length > 0 && (
          <nav aria-labelledby="correlate" style={{ marginTop: 22 }}>
            <H T={T} as="h2" size="h4" style={{ fontSize: 16, marginBottom: 8 }}><span id="correlate">Guide collegate</span></H>
            <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'grid', gap: 6 }}>
              {related.map(r => <li key={r.slug}><Link to={guidePath(r.slug)} style={{ fontFamily: T.fontBody, fontSize: 15, color: T.ink1 }}>{r.title}</Link></li>)}
            </ul>
          </nav>
        )}
        <Txt T={T} size={13} color={T.ink3} style={{ display: 'block', marginTop: 24 }}>Schermate dell’interfaccia MoviQ con dati dimostrativi. Nomi, indirizzi e numeri sono inventati.</Txt>
      </article>
    </Page>
  );
}

const srOnlyInline = { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' };
const actionStyle = (T) => ({ display: 'inline-flex', alignItems: 'center', gap: 8, minHeight: 46, padding: '0 20px', borderRadius: 999, background: T.accent, color: T.ink1, textDecoration: 'none', fontFamily: T.fontBody, fontWeight: 700, fontSize: 15 });

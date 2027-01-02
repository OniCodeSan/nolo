import { useEffect, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { H, Txt } from '../../../components/ui.jsx';
import { Icon } from '../../../components/icons.jsx';
import { CATEGORIES, GUIDES, START_HERE } from '../content/guides.js';
import { VIDEOS } from '../content/videos.js';
import { VIDEO_FILES } from '../content/videos.generated.js';
import { countByCategory, formatDuration, getGuide, guidePath, searchGuides } from '../guideModel.js';
import { CategoryFilter, GuideCard, Page, SearchBox, Tag } from '../components/GuideBits.jsx';

// Centro guide per i noleggiatori: /noleggia/guide. Pubblico (nessun accesso
// richiesto). Ricerca e categoria restano nell'indirizzo (?q=…&categoria=…),
// così "indietro" e i link condivisi riportano alla stessa vista.
export function GuideCenter({ T, isDesktop }) {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const category = CATEGORIES.some(c => c.id === params.get('categoria')) ? params.get('categoria') : '';
  const update = (patch) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) { if (v) next.set(k, v); else next.delete(k); }
    setParams(next, { replace: true });
  };
  useEffect(() => { document.title = 'Guide per noleggiatori · MoviQ'; }, []);

  const results = useMemo(() => searchGuides(GUIDES, q, { category }), [q, category]);
  const counts = useMemo(() => countByCategory(GUIDES, CATEGORIES), []);
  const searching = q.trim().length > 0;
  const catOf = (g) => CATEGORIES.find(c => c.id === g.category);
  const videoGuides = new Set(VIDEOS.flatMap(v => v.guides));
  const resultText = searching
    ? (results.length === 0 ? `Nessuna guida per «${q.trim()}»` : results.length === 1 ? '1 guida trovata' : `${results.length} guide trovate`)
    : `${results.length} guide${category ? ` in ${catOf({ category })?.label}` : ''}`;
  const grid = { display: 'grid', gridTemplateColumns: isDesktop ? 'repeat(3, minmax(0, 1fr))' : '1fr', gap: 12 };

  return (
    <Page T={T} isDesktop={isDesktop} testId="guide-center">
      <header style={{ padding: isDesktop ? '26px 30px' : '20px 18px', borderRadius: T.r.xl, background: T.accentSoft, marginBottom: 18 }}>
        <Txt T={T} size={13} weight={700} color={T.ink1} style={{ textTransform: 'uppercase', letterSpacing: '0.08em' }}>Aiuto per noleggiatori</Txt>
        <H T={T} as="h1" size={isDesktop ? 'h1' : 'h2'} style={{ margin: '6px 0 6px', lineHeight: 1.1 }}>Guide passo per passo</H>
        <Txt T={T} size={isDesktop ? 17 : 15} color={T.ink1} style={{ display: 'block', lineHeight: 1.5, maxWidth: 640, marginBottom: 16 }}>
          Dall’iscrizione alla prima auto, fino alla pubblicità. Ogni guida mostra le schermate reali e ti porta al pulsante giusto.
        </Txt>
        <SearchBox T={T} value={q} onChange={(v) => update({ q: v })} resultText={resultText} />
      </header>

      <CategoryFilter T={T} categories={CATEGORIES} counts={counts} value={category} onChange={(c) => update({ categoria: c })} />

      {searching || category ? (
        <section aria-label="Risultati" style={{ marginTop: 18 }}>
          {results.length ? (
            <div style={grid} data-testid="guide-results">
              {results.map(g => <GuideCard key={g.slug} T={T} guide={g} category={catOf(g)} hasVideo={videoGuides.has(g.slug)} />)}
            </div>
          ) : (
            <div data-testid="guide-empty" style={{ padding: isDesktop ? 28 : 20, borderRadius: T.r.lg, background: T.surface, border: `1px dashed ${T.lineStrong}` }}>
              <H T={T} as="h2" size="h3" style={{ fontSize: 20 }}>Nessuna guida trovata</H>
              <Txt T={T} size={15} color={T.ink2} style={{ display: 'block', margin: '6px 0 14px', lineHeight: 1.5 }}>
                Prova con una parola più semplice, per esempio «foto», «prezzi», «verifica» o «campagna»{category ? ', oppure cerca in tutte le categorie' : ''}.
              </Txt>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {['foto', 'prezzi', 'verifica', 'campagna'].map(w => (
                  <button key={w} type="button" onClick={() => update({ q: w, categoria: '' })} style={{ minHeight: 40, padding: '0 14px', borderRadius: 999, border: `1px solid ${T.line}`, background: T.bg, cursor: 'pointer', fontFamily: T.fontBody, fontSize: 14 }}>{w}</button>
                ))}
                <button type="button" onClick={() => update({ q: '', categoria: '' })} style={{ minHeight: 40, padding: '0 14px', borderRadius: 999, border: 'none', background: T.ink1, color: '#fff', cursor: 'pointer', fontFamily: T.fontBody, fontSize: 14, fontWeight: 600 }}>Mostra tutte le guide</button>
              </div>
              <Txt T={T} size={14} color={T.ink2} style={{ display: 'block', marginTop: 14 }}>
                Non trovi la risposta? <Link to="/contatti" style={{ color: T.ink1, fontWeight: 600 }}>Scrivici</Link>.
              </Txt>
            </div>
          )}
        </section>
      ) : (
        <>
          <section aria-labelledby="start-title" style={{ marginTop: 22 }}>
            <H T={T} as="h2" size="h3" style={{ fontSize: 21, marginBottom: 10 }}><span id="start-title">Da dove iniziare</span></H>
            <ol data-testid="guide-start" style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gridTemplateColumns: isDesktop ? `repeat(${START_HERE.length}, minmax(0, 1fr))` : '1fr', gap: 10 }}>
              {START_HERE.map((slug, i) => {
                const g = getGuide(GUIDES, slug);
                return (
                  <li key={slug}>
                    <Link to={guidePath(slug)} className="advg-card" style={{ display: 'flex', gap: 12, alignItems: 'center', padding: '14px 14px', borderRadius: T.r.lg, background: T.surface, border: `1px solid ${T.line}`, textDecoration: 'none', color: T.ink1, height: '100%', boxSizing: 'border-box' }}>
                      <span aria-hidden="true" style={{ flex: 'none', width: 34, height: 34, borderRadius: 999, background: T.ink1, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: T.fontDisplay, fontWeight: 700, fontSize: 16 }}>{i + 1}</span>
                      <span style={{ minWidth: 0 }}>
                        <Txt T={T} size={15} weight={700} style={{ display: 'block', lineHeight: 1.3 }}>{g.title}</Txt>
                        <Txt T={T} size={12} color={T.ink3}>{g.minutes} min</Txt>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ol>
          </section>

          {VIDEOS.length > 0 && <section aria-labelledby="video-title" style={{ marginTop: 26 }}>
            <H T={T} as="h2" size="h3" style={{ fontSize: 21, marginBottom: 10 }}><span id="video-title">Video dimostrativi</span></H>
            <div style={{ display: 'grid', gridTemplateColumns: isDesktop ? 'repeat(2, minmax(0, 1fr))' : '1fr', gap: 12 }} data-testid="guide-videos">
              {VIDEOS.map(v => {
                const f = VIDEO_FILES[v.id];
                return (
                  <Link key={v.id} to={`${guidePath(v.guides[0])}#video`} className="advg-card" data-video-card={v.id} style={{ display: 'grid', gridTemplateColumns: '132px 1fr', gap: 14, alignItems: 'center', padding: 10, borderRadius: T.r.lg, background: T.surface, border: `1px solid ${T.line}`, textDecoration: 'none', color: T.ink1 }}>
                    <span style={{ position: 'relative', display: 'block', aspectRatio: '16 / 9', borderRadius: 10, overflow: 'hidden', background: `${T.ink1} url(/adv-guides/video/${v.id}.jpg) center / cover` }}>
                      <span aria-hidden="true" style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <span style={{ width: 38, height: 38, borderRadius: 999, background: T.accent, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><svg width="14" height="14" viewBox="0 0 24 24"><path d="M7 4.5v15l13-7.5z" fill={T.ink1} /></svg></span>
                      </span>
                    </span>
                    <span style={{ minWidth: 0 }}>
                      <Txt T={T} size={15} weight={700} style={{ display: 'block', lineHeight: 1.3 }}>{v.title}</Txt>
                      <Txt T={T} size={13} color={T.ink2} style={{ display: 'block', marginTop: 3 }}>{f ? formatDuration(f.duration) : ''} · sottotitoli</Txt>
                    </span>
                  </Link>
                );
              })}
            </div>
          </section>}

          {CATEGORIES.map(c => {
            const list = GUIDES.filter(g => g.category === c.id);
            return (
              <section key={c.id} aria-labelledby={`cat-${c.id}`} style={{ marginTop: 28 }} data-category={c.id}>
                <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
                  <div>
                    <H T={T} as="h2" size="h3" style={{ fontSize: 21 }}><span id={`cat-${c.id}`}>{c.label}</span></H>
                    <Txt T={T} size={14} color={T.ink2}>{c.description}</Txt>
                  </div>
                  {c.id === 'pubblicita' && <Tag T={T} tone="accent" icon="sparkle">In prova: pagamenti non attivi</Tag>}
                </div>
                <div style={grid}>
                  {list.map(g => <GuideCard key={g.slug} T={T} guide={g} category={c} hasVideo={videoGuides.has(g.slug)} />)}
                </div>
              </section>
            );
          })}
        </>
      )}

      <aside style={{ marginTop: 32, padding: '16px 18px', borderRadius: T.r.lg, background: T.surfaceAlt, display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
        <Icon name="chat" size={22} color={T.ink1} T={T} />
        <Txt T={T} size={15} style={{ flex: 1, minWidth: 200, lineHeight: 1.45 }}>Hai ancora un dubbio? Rispondiamo noi, senza impegno.</Txt>
        <Link to="/contatti" style={{ display: 'inline-flex', alignItems: 'center', minHeight: 42, padding: '0 16px', borderRadius: 999, background: T.ink1, color: '#fff', textDecoration: 'none', fontFamily: T.fontBody, fontWeight: 600, fontSize: 14 }}>Contattaci</Link>
      </aside>
    </Page>
  );
}

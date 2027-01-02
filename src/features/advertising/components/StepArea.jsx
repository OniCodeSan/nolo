import { lazy, Suspense, useEffect, useId, useRef, useState } from 'react';
import { Icon } from '../../../components/icons.jsx';
import { Txt } from '../../../components/ui.jsx';
import { inputStyle } from '../../storefront/components/EditorFields.jsx';
import { listRegions, listProvinces, listMunicipalities, searchPlaces, nearbyPlaces, resolvePlace } from '../services/campaignService.js';
import { Button, Notice } from './CampaignBits.jsx';

const AreaMap = lazy(() => import('./AreaMap.jsx'));

// Passaggio 3. L'area è la località in cui il cliente CERCA l'auto, non dove
// vive: chi da Milano cerca a Napoli vede gli annunci di Napoli. Nessuna stima
// di pubblico o traffico: mostriamo solo la geografia (comuni nel raggio).

export const AREA_MESSAGES = { place: 'Scegli il comune dove vuoi apparire.', radius: 'Scegli il raggio di copertura.' };

export const placeLabel = (p) => (p.province ? `${p.name} (${p.province})` : p.name);

export function toArea(place, radiusKm) {
  return {
    placeId: place.id, label: placeLabel(place), level: place.level || 'municipality',
    province: place.province || null, region: place.region || null, regionId: place.regionId || null, center: place.center, radiusKm,
  };
}

function labelStyle(T) {
  return { display: 'block', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 6 };
}

function PlaceSearch({ T, onPick }) {
  const id = useId();
  const [q, setQ] = useState('');
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const seq = useRef(0);
  useEffect(() => {
    const text = q.trim();
    if (text.length < 2) { setItems([]); return; }
    const n = ++seq.current;
    const t = setTimeout(() => {
      searchPlaces(text).then(r => { if (n === seq.current) { setItems(r || []); setActive(-1); } }).catch(() => { if (n === seq.current) setItems([]); });
    }, 180);
    return () => clearTimeout(t);
  }, [q]);
  const pick = (p) => { onPick(p); setQ(''); setItems([]); setOpen(false); };
  return (
    <div style={{ position: 'relative' }}>
      <Txt T={T} size={12} weight={600} color={T.ink2} style={labelStyle(T)}>Cerca un comune</Txt>
      <span style={{ position: 'absolute', left: 12, top: 36 }}><Icon name="search" size={16} color={T.ink3} T={T} /></span>
      <input role="combobox" aria-expanded={open && items.length > 0} aria-controls={`${id}-list`} aria-autocomplete="list" aria-label="Cerca un comune"
        aria-activedescendant={active >= 0 ? `${id}-${active}` : undefined}
        value={q} placeholder="Es. Napoli, Sorrento, Sesto San Giovanni"
        onChange={(e) => { setQ(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setActive(a => Math.min(items.length - 1, a + 1)); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(a => Math.max(0, a - 1)); }
          else if (e.key === 'Enter' && items[active >= 0 ? active : 0]) { e.preventDefault(); pick(items[active >= 0 ? active : 0]); }
          else if (e.key === 'Escape') setOpen(false);
        }}
        style={{ ...inputStyle(T), paddingLeft: 36 }} />
      {open && items.length > 0 && (
        <ul id={`${id}-list`} role="listbox" style={{ position: 'absolute', zIndex: 20, left: 0, right: 0, top: '100%', margin: '4px 0 0', padding: 4, listStyle: 'none', background: T.surface, border: `1px solid ${T.line}`, borderRadius: 10, boxShadow: T.sh.raised, maxHeight: 260, overflow: 'auto' }}>
          {items.map((p, i) => (
            <li key={p.id} id={`${id}-${i}`} role="option" aria-selected={i === active}
              onMouseDown={(e) => { e.preventDefault(); pick(p); }}
              style={{ padding: '8px 10px', borderRadius: 8, cursor: 'pointer', background: i === active ? T.surfaceAlt : 'transparent' }}>
              <Txt T={T} size={14} weight={600}>{p.name}</Txt>
              <Txt T={T} size={12} color={T.ink3}> · {[p.provinceName || p.province, p.region].filter(Boolean).join(', ')}</Txt>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Cascade({ T, area, onPick, isDesktop }) {
  const [regions, setRegions] = useState([]);
  const [provinces, setProvinces] = useState([]);
  const [towns, setTowns] = useState([]);
  const [region, setRegion] = useState(area?.regionId || '');
  const [province, setProvince] = useState(area?.province || '');
  useEffect(() => { listRegions().then(setRegions).catch(() => setRegions([])); }, []);
  useEffect(() => { setProvinces([]); if (region) listProvinces(region).then(setProvinces).catch(() => {}); }, [region]);
  useEffect(() => { setTowns([]); if (province) listMunicipalities(province).then(setTowns).catch(() => {}); }, [province]);
  useEffect(() => { if (area?.regionId) setRegion(area.regionId); if (area?.province) setProvince(area.province); }, [area?.placeId]);
  const sel = { ...inputStyle(T), appearance: 'auto' };
  return (
    <div style={{ display: 'grid', gridTemplateColumns: isDesktop ? 'repeat(3, minmax(0, 1fr))' : '1fr', gap: 10 }}>
      <label>
        <Txt T={T} size={12} weight={600} color={T.ink2} style={labelStyle(T)}>Regione</Txt>
        <select aria-label="Regione" value={region} onChange={(e) => { setRegion(e.target.value); setProvince(''); }} style={sel}>
          <option value="">Scegli…</option>
          {regions.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
        </select>
      </label>
      <label>
        <Txt T={T} size={12} weight={600} color={T.ink2} style={labelStyle(T)}>Provincia</Txt>
        <select aria-label="Provincia" value={province} disabled={!region} onChange={(e) => setProvince(e.target.value)} style={sel}>
          <option value="">Scegli…</option>
          {provinces.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </label>
      <label>
        <Txt T={T} size={12} weight={600} color={T.ink2} style={labelStyle(T)}>Comune</Txt>
        <select aria-label="Comune" value={area?.province === province ? area?.placeId || '' : ''} disabled={!province}
          onChange={(e) => { const p = towns.find(x => x.id === e.target.value); if (p) onPick(p); }} style={sel}>
          <option value="">Scegli…</option>
          {towns.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </label>
    </div>
  );
}

export function StepArea({ T, area, onChange, config, brand, errors, isDesktop }) {
  const radius = area?.radiusKm ?? config.defaultRadiusKm;
  const [nearby, setNearby] = useState([]);
  const [hqState, setHqState] = useState(null);
  const pick = (place) => onChange(toArea(place, radius));
  const hqCity = brand?.locations?.find(l => l.city)?.city || brand?.city || '';

  useEffect(() => {
    if (!area?.center) { setNearby([]); return; }
    let live = true;
    nearbyPlaces(area.center, area.radiusKm, 40).then(r => { if (live) setNearby(r || []); }).catch(() => { if (live) setNearby([]); });
    return () => { live = false; };
  }, [area?.placeId, area?.radiusKm]);

  const useHeadquarters = async () => {
    setHqState('busy');
    try {
      const place = hqCity ? await resolvePlace(hqCity) : null;
      if (place) { pick(place); setHqState(null); } else setHqState('missing');
    } catch { setHqState('missing'); }
  };

  const others = nearby.filter(p => p.id !== area?.placeId);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <Notice T={T} icon="pin">
        Il tuo annuncio appare a chi cerca un’auto in questa zona, ovunque viva. Chi da Milano cerca un’auto a Napoli vede gli autonoleggi di Napoli.
      </Notice>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <Button T={T} variant="outline" size="sm" icon="home" disabled={!hqCity || hqState === 'busy'} onClick={useHeadquarters}>
          {hqCity ? `Usa la sede: ${hqCity}` : 'Sede aziendale non indicata'}
        </Button>
        {hqState === 'missing' && <Txt T={T} size={12} color={T.alert} role="alert">Non troviamo la sede «{hqCity}». Cerca il comune qui sotto.</Txt>}
      </div>
      <PlaceSearch T={T} onPick={pick} />
      <details>
        <summary style={{ cursor: 'pointer', fontFamily: T.fontBody, fontSize: 13, fontWeight: 600, color: T.ink1 }}>Oppure scegli da regione e provincia</summary>
        <div style={{ marginTop: 10 }}><Cascade T={T} area={area} onPick={pick} isDesktop={isDesktop} /></div>
      </details>
      {errors.place && <Txt T={T} size={12} color={T.alert} role="alert">{AREA_MESSAGES.place}</Txt>}

      <fieldset style={{ border: 'none', padding: 0, margin: 0 }}>
        <legend style={{ padding: 0, marginBottom: 6 }}><Txt T={T} size={12} weight={600} color={T.ink2} style={{ textTransform: 'uppercase', letterSpacing: '0.08em' }}>Raggio di copertura</Txt></legend>
        <div role="radiogroup" aria-label="Raggio di copertura" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {config.radiusOptionsKm.map(km => {
            const on = radius === km;
            return (
              <button key={km} type="button" role="radio" aria-checked={on} onClick={() => area ? onChange({ ...area, radiusKm: km }) : null}
                disabled={!area} style={{
                  minWidth: 64, padding: '9px 14px', borderRadius: 999, cursor: area ? 'pointer' : 'not-allowed', fontFamily: T.fontBody, fontSize: 14, fontWeight: 600,
                  background: on && area ? T.ink1 : T.surface, color: on && area ? '#fff' : T.ink1, border: `1px solid ${on && area ? T.ink1 : T.line}`, opacity: area ? 1 : 0.5,
                }}>{km} km</button>
            );
          })}
        </div>
        {errors.radius && area && <Txt T={T} size={12} color={T.alert} role="alert" style={{ display: 'block', marginTop: 6 }}>{AREA_MESSAGES.radius}</Txt>}
      </fieldset>

      {area?.center && (
        <div data-testid="adv-area" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <Txt T={T} size={14} weight={700}>{area.label}{area.region ? `, ${area.region}` : ''} · {area.radiusKm} km</Txt>
          <Suspense fallback={<div className="moviq-skel" style={{ height: 220, borderRadius: 12 }} />}>
            <AreaMap T={T} center={area.center} radiusKm={area.radiusKm} points={others} tiles={config.mapTiles} label={`Area di ${area.radiusKm} km intorno a ${area.label}`} />
          </Suspense>
          {others.length > 0 && (
            <Txt T={T} size={12} color={T.ink2} style={{ lineHeight: 1.5 }}>
              <strong>Comprende anche:</strong> {others.slice(0, 12).map(p => p.name).join(', ')}{others.length > 12 ? ` e altri ${others.length - 12}` : ''}.
            </Txt>
          )}
        </div>
      )}
    </div>
  );
}

import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Cerchio dell'area di copertura su Leaflet (già usato da MoviQ). tiles = URL
// delle tessere OSM come in LeafletMap.jsx; null = senza mappa di fondo
// (anteprima offline): restano cerchio, centro e comuni inclusi.

export default function AreaMap({ T, center, radiusKm, points = [], tiles, height = 220, label }) {
  const boxRef = useRef(null);
  const mapRef = useRef(null);
  const layerRef = useRef(null);

  useEffect(() => {
    if (!boxRef.current || mapRef.current) return;
    const map = L.map(boxRef.current, { zoomControl: false, attributionControl: !!tiles, dragging: false, scrollWheelZoom: false, doubleClickZoom: false, boxZoom: false, keyboard: false, touchZoom: false });
    if (tiles) L.tileLayer(tiles, { maxZoom: 18, attribution: '© OpenStreetMap' }).addTo(map);
    mapRef.current = map;
    layerRef.current = L.layerGroup().addTo(map);
    return () => { map.remove(); mapRef.current = null; };
  }, [tiles]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !center) return;
    const group = layerRef.current;
    group.clearLayers();
    // Serve una vista prima di calcolare i confini del cerchio.
    map.setView(center, 10, { animate: false });
    const circle = L.circle(center, { radius: radiusKm * 1000, color: T.ink1, weight: 2, fillColor: T.accent, fillOpacity: 0.22 }).addTo(group);
    for (const p of points) {
      if (!p.center) continue;
      L.circleMarker(p.center, { radius: 3, color: T.ink2, weight: 1, fillColor: T.ink2, fillOpacity: 0.8 }).addTo(group);
    }
    L.circleMarker(center, { radius: 6, color: '#fff', weight: 2, fillColor: T.ink1, fillOpacity: 1 }).addTo(group);
    map.fitBounds(circle.getBounds(), { padding: [12, 12], animate: false });
  }, [center?.[0], center?.[1], radiusKm, points, T]);

  return (
    <div ref={boxRef} role="img" aria-label={label} style={{ height, borderRadius: 12, overflow: 'hidden', border: `1px solid ${T.line}`, background: tiles ? T.surfaceAlt : `repeating-linear-gradient(45deg, ${T.bg} 0 12px, ${T.surfaceAlt} 12px 13px)`, zIndex: 0 }} />
  );
}

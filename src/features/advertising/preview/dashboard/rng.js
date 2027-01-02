// SOLO ANTEPRIMA. Numeri pseudocasuali deterministici: stessa chiave, stessi
// dati a ogni caricamento, così screenshot e test sono ripetibili.
export function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export function rng(key) {
  let a = hash(String(key));
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Intero ~ valore atteso con rumore moderato.
export const around = (r, mean, spread = 0.25) => Math.max(0, Math.round(mean * (1 - spread + r() * spread * 2)));
export const pickOne = (r, list) => list[Math.floor(r() * list.length)];

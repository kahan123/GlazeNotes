/** Colour and shape of a tile. Shape comes from the note's id, so a note always looks like itself. */
export const GLAZES = [['Celadon', '#3E9C7C'], ['Cobalt', '#2B50D8'], ['Persimmon', '#E4572E'], ['Oxblood', '#A3264B'], ['Amber', '#EBA323'], ['Wisteria', '#7C6BD0'], ['Tenmoku', '#5B3123'], ['Sky', '#5DB3DE']];
export const BARE = '#8FA39A';

const lum = (hex) => { const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const safe = (hex) => (/^#[0-9a-f]{6}$/i.test(hex || '') ? hex : BARE);
/** Dark or white writing, whichever reads better on this glaze. */
export const inkOn = (hex) => { const l = lum(safe(hex)); return (l + 0.05) / (0.0091 + 0.05) > 1.05 / (l + 0.05) ? '#0D1A15' : '#FFFFFF'; };
export const glazeOf = (note, folders) => safe(folders.find((f) => f._id === note?.folder)?.color);
export const paint = (hex) => ({ '--g': safe(hex), '--on': inkOn(hex) });

const rng = (str) => { let h = 2166136261; for (const c of String(str)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h ^= h >>> 13; return (h >>> 0) / 4294967296; }; };
/** A glaze line with runs in it: the lower edge of the tile, 200 wide and up to 40 deep. */
export function drip(id, runs = 5) {
  const r = rng(id); r(); r();
  let d = 'M0 0H200V8', x = 200;
  const w = 200 / runs;
  for (let i = 0; i < runs; i++) {
    const deep = r() > 0.52 ? 16 + r() * 20 : 7 + r() * 5, end = i === runs - 1 ? 0 : x - w * (0.75 + r() * 0.5), a = x - end, m = (x + end) / 2;
    const half = Math.min(a * 0.2, 7);
    d += `C${x - a * 0.18} 8 ${m + half * 1.9} 7 ${m + half} ${deep - half}C${m + half * 0.9} ${deep + 2} ${m - half * 0.9} ${deep + 2} ${m - half} ${deep - half}C${m - half * 1.9} 7 ${end + a * 0.18} 8 ${end} 8`;
    x = end;
  }
  return d + 'Z';
}

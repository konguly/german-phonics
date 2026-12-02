// Align the most common words and list the ones that needed an unusual letter↔sound match.
import fs from 'fs';
import { tokenize, align, fixup } from '../js/g2p.js';
const N = +process.argv[2] || 5000;
const words = fs.readFileSync(new URL('./top.txt', import.meta.url), 'utf8').split('\n').filter(Boolean).slice(0, N);
const cache = {};
const dict = w => { try { return (cache[w.slice(0, 2)] ??= JSON.parse(fs.readFileSync(new URL(`../data/w/${w.slice(0, 2)}.json`, import.meta.url))))[w]; } catch { return undefined; } };
let odd = 0, silent = 0; const bad = [];
for (const w of words) {
  const ipa = dict(w); if (!ipa) continue;
  const segs = fixup(align(w, tokenize(ipa)));
  const o = segs.filter(s => s.odd), sl = segs.filter(s => !s.p.length && !['h', 'e'].includes(s.lg));
  if (o.length || sl.length) { bad.push(`${w} ${ipa} | ${segs.map(s => s.g + '/' + s.p.join('') + (s.odd ? '!' : '')).join(' ')}`); }
}
console.log(bad.length, 'of', words.length); console.log(bad.slice(0, +process.argv[3] || 60).join('\n'));

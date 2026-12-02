import fs from 'fs';
import { tokenize, align, explain, syllableBreaks, ruleIPA, ipaString, fixup } from '../js/g2p.js';
const dict = w => { try { return JSON.parse(fs.readFileSync(new URL(`../data/w/${w.slice(0,2)}.json`, import.meta.url)))[w]; } catch { return undefined; } };
const words = process.argv.slice(2);
for (const w of words) {
  const ipa = dict(w.toLowerCase());
  const toks = ipa ? tokenize(ipa) : ruleIPA(w);
  const segs = fixup(align(w, toks));
  const B = syllableBreaks(segs); const br = new Set(B.map(b=>b.k)); const mid=new Set(B.filter(b=>b.mid).map(b=>b.k));
  const ex = explain(segs);
  console.log(w, ipa || '(rules) ' + ipaString(toks), '|', segs.map((s,k)=>(br.has(k)&&!mid.has(k)?'· ':'')+(mid.has(k)?s.g[0]+'·'+s.g.slice(1):s.g)+'/'+s.p.join('')+(s.st?'*':'')+(s.odd?'!':'')).join(' '));
  if (process.env.EX) segs.forEach((s,k)=>console.log('   ', s.g, ex[k]));
}

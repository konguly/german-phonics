// Find how a German word is pronounced: dictionary (espeak-ng, ~147,000 words) → spelling fixes
// (ae → ä, ss → ß) → compound word split → spelling rules.
import { tokenize, align, fixup, ruleIPA } from './g2p.js';
export const DATA_V = '1';

const shards = new Map();
function shard(key) {
  if (!shards.has(key)) shards.set(key, fetch(`data/w/${encodeURIComponent(key)}.json?v=${DATA_V}`).then(r => r.ok ? r.json() : {}).catch(() => ({})));
  return shards.get(key);
}
export async function dict(w) { if (w.length < 2) return undefined; return (await shard(w.slice(0, 2)))[w]; }

// ae/oe/ue → ä/ö/ü and ss → ß, for people without a German keyboard
function variants(w) {
  const out = new Set();
  const sub = [['ae', 'ä'], ['oe', 'ö'], ['ue', 'ü'], ['ss', 'ß']];
  const rec = (s, i) => {
    if (i === sub.length) { out.add(s); return; }
    rec(s, i + 1);
    const [a, b] = sub[i];
    if (s.includes(a)) { rec(s.split(a).join(b), i + 1); }
  };
  rec(w, 0); out.delete(w);
  return [...out];
}

const demote = ipa => ipa.replace(/ˈ/g, 'ˌ');
const LINK = ['', 's', 'n', 'en', 'es', 'e', 'er'];
// split a compound: Sonnen|blume, Geburtstags|kuchen ; returns ipa or null
async function compound(w, depth = 0) {
  if (depth > 2 || w.length < 6) return null;
  for (let k = w.length - 3; k >= 3; k--) {
    const right = w.slice(k);
    let ri = await dict(right);
    if (!ri && depth < 2 && right.length >= 6) ri = (await compound(right, depth + 1))?.ipa;
    if (!ri) continue;
    const left = w.slice(0, k);
    for (const l of LINK) {
      if (l && !left.endsWith(l)) continue;
      const stem = left.slice(0, left.length - l.length);
      if (stem.length < 2) continue;
      const li = await dict(stem);
      if (!li) continue;
      const linkIPA = { '': '', s: 's', n: 'n', en: 'ən', es: 'əs', e: 'ə', er: 'ɐ' }[l];
      return { ipa: li + linkIPA + demote(ri), parts: [left, right] };
    }
  }
  return null;
}

export async function lookup(input) {
  const word = input.trim().replace(/[^A-Za-zÄÖÜäöüßéèÉ'-]/g, '');
  if (!word) return null;
  const w = word.toLowerCase();
  const done = (ipa, src, shown = word, extra = {}) => {
    const toks = typeof ipa === 'string' ? tokenize(ipa) : ipa;
    return { word: shown, src, segs: fixup(align(shown, toks)), ...extra };
  };
  let ipa;
  // "strasse" is in the word list too (it lists ß as ss), but read with a short vowel: prefer the ß spelling
  const vs = variants(w);
  for (const v of w.includes('ss') ? [w.replace(/ss/g, 'ß')] : []) {
    ipa = await dict(v);
    if (ipa) return done(ipa, 'dict', word[0] === word[0].toUpperCase() ? v[0].toUpperCase() + v.slice(1) : v, { fixed: true });
  }
  ipa = await dict(w);
  if (ipa) return done(ipa, 'dict');
  for (const v of vs) {
    ipa = await dict(v);
    if (ipa) {
      // keep the user's capital letter
      const shown = word[0] === word[0].toUpperCase() ? v[0].toUpperCase() + v.slice(1) : v;
      return done(ipa, 'dict', shown, { fixed: true });
    }
  }
  const c = await compound(w);
  if (c) return done(c.ipa, 'compound', word, { parts: c.parts });
  const toks = ruleIPA(w);
  if (toks && toks.length) return done(toks, 'rules');
  return null;
}

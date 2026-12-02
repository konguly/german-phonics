// German letters ↔ sounds: tokenise IPA, align letters to sounds, explain each part, split syllables.
// Works in the browser and in Node (for tests).

export const VOWELS = new Set(['a','aː','ɐ','ə','e','eː','ɛ','ɛː','i','iː','ɪ','i̯','o','oː','ɔ','u','uː','ʊ','u̯','y','yː','ʏ','ø','øː','œ','aɪ','aʊ','ɔʏ','ɑ̃','ɛ̃','ɔ̃','œ̃','o̯','ɐ̯']);
const NUCLEUS = p => VOWELS.has(p) && !['i̯','u̯','o̯','ɐ̯'].includes(p);

// ---------- IPA → tokens ----------
export function tokenize(ipa) {
  const t = []; let pending = 0;
  for (const c of ipa.normalize('NFC')) {
    if (c === 'ˈ') { pending = 2; continue; }
    if (c === 'ˌ') { pending = pending || 1; continue; }
    if (/[.\-\s‿]/.test(c)) continue;
    if (c === 'ː' || /[\u0300-\u036f]/.test(c)) { if (t.length) t[t.length - 1].p += c; continue; }
    t.push({ p: c, mark: pending, st: 0 }); pending = 0;
  }
  const merged = [];
  for (let i = 0; i < t.length; i++) {
    const a = t[i].p, b = t[i + 1]?.p;
    if ((a === 'a' && (b === 'ɪ' || b === 'ʊ')) || (a === 'ɔ' && b === 'ʏ')) { merged.push({ p: a + b, mark: t[i].mark || t[i + 1].mark, st: 0 }); i++; }
    else merged.push(t[i]);
  }
  for (let i = 0; i < merged.length; i++) {
    if (!merged[i].mark) continue;
    for (let k = i; k < merged.length; k++) if (NUCLEUS(merged[k].p)) { merged[k].st = Math.max(merged[k].st, merged[i].mark); break; }
  }
  return merged.map(({ p, st }) => ({ p, st }));
}

// ---------- letters → possible sounds ----------
const G = {
  // vowels
  a: ['a', 'aː', 'ə'], aa: ['aː'], ah: ['aː'],
  e: ['ɛ', 'eː', 'ə', 'e', 'ɛː', 'i', 'iː'], ee: ['eː', 'eː ə', 'iː'], eh: ['eː', 'ɛː'],
  i: ['ɪ', 'iː', 'i', 'i̯', 'j', 'aɪ'], ie: ['iː', 'i̯ ə', 'i ə', 'iː ə', 'i'], ieh: ['iː'], ih: ['iː'],
  o: ['ɔ', 'oː', 'o', 'o̯'], oo: ['oː', 'uː'], oh: ['oː'],
  u: ['ʊ', 'uː', 'u', 'u̯', 'ʏ', 'j u', 'j uː'], uh: ['uː'],
  ä: ['ɛ', 'ɛː', 'e', 'eː'], äh: ['ɛː', 'eː'],
  ö: ['œ', 'øː', 'ø'], öh: ['øː'],
  ü: ['ʏ', 'yː', 'y'], üh: ['yː'],
  y: ['ʏ', 'yː', 'y', 'j', 'i', 'iː', 'ɪ', 'aɪ'],
  ei: ['aɪ'], ai: ['aɪ', 'ɛː', 'eː', 'ɛ'], ae: ['ɛː', 'ɛ'], oe: ['øː', 'œ'], ue: ['yː', 'ʏ'], ey: ['aɪ'], ay: ['aɪ', 'eː'], eu: ['ɔʏ', 'øː', 'ø'], äu: ['ɔʏ'], au: ['aʊ', 'oː', 'o'], ou: ['uː', 'u', 'ʊ', 'aʊ'], eau: ['oː'], oi: ['ɔʏ', 'oa'],
  er: ['ɐ'], é: ['eː', 'e'], è: ['ɛ'],
  an: ['ɑ̃'], am: ['ɑ̃'], en: ['ɑ̃'], em: ['ɑ̃'], on: ['ɔ̃'], in: ['ɛ̃'], ain: ['ɛ̃'],
  // consonants
  b: ['b', 'p'], bb: ['b'], c: ['k', 'ts', 's', 'tʃ'], ch: ['ç', 'x', 'k', 'ʃ', 't ʃ'], chs: ['k s'], ck: ['k'],
  d: ['d', 't'], dd: ['d'], dt: ['t'], f: ['f'], ff: ['f'], g: ['ɡ', 'k', 'ç', 'ʒ'], gg: ['ɡ'],
  h: ['h'], j: ['j', 'ʒ', 'd ʒ'], k: ['k'], kk: ['k'], l: ['l'], ll: ['l'], m: ['m'], mm: ['m'],
  n: ['n', 'ŋ'], nn: ['n'], ng: ['ŋ', 'ŋ ɡ', 'n ɡ'], p: ['p', 'b'], pp: ['p'], pf: ['p f'], ph: ['f'],
  qu: ['k v', 'k'], r: ['ʁ', 'ɐ̯', 'ɐ'], rr: ['ʁ', 'ɐ̯'], s: ['s', 'z', 'ʃ'], ss: ['s'], ß: ['s'], sch: ['ʃ'], sh: ['ʃ'],
  t: ['t', 'ts'], tt: ['t'], th: ['t'], tz: ['t s'], tsch: ['t ʃ'], dsch: ['d ʒ'], v: ['f', 'v'], w: ['v'], x: ['k s'],
  z: ['t s', 's', 'z'], zz: ['t s'],
};
const OPTS = {};
for (const [g, list] of Object.entries(G)) OPTS[g] = list.map((s, i) => ({ seq: s.split(' '), cost: 1 + i * 0.12 + (g.length > 1 ? -0.05 * (g.length - 1) : 0) }));
const GKEYS = Object.keys(G).sort((a, b) => b.length - a.length);
const SILENT = { h: 1.6, e: 2.6 };   // letters that may be silent

// align(word, tokens) → [{g, p:[...], st, i}] ; i = index of first letter
export function align(word, toks) {
  const w = word.toLowerCase(); const n = w.length, m = toks.length;
  const INF = 1e9;
  const dp = Array.from({ length: n + 1 }, () => new Float64Array(m + 1).fill(INF));
  const bk = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(null));
  dp[0][0] = 0;
  const tp = toks.map(t => t.p);
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
    const c0 = dp[i][j]; if (c0 >= INF) continue;
    for (const g of GKEYS) {
      if (!w.startsWith(g, i)) continue;
      for (const o of OPTS[g]) {
        const L = o.seq.length; if (j + L > m) continue;
        let ok = true; for (let k = 0; k < L; k++) if (tp[j + k] !== o.seq[k]) { ok = false; break; }
        if (!ok) continue;
        const c = c0 + o.cost;
        if (c < dp[i + g.length][j + L]) { dp[i + g.length][j + L] = c; bk[i + g.length][j + L] = [i, j, g, L]; }
      }
    }
    if (i < n) {
      const s = SILENT[w[i]] ?? 4;                       // silent letter
      if (c0 + s < dp[i + 1][j]) { dp[i + 1][j] = c0 + s; bk[i + 1][j] = [i, j, w[i], 0]; }
      if (j < m && c0 + 6 < dp[i + 1][j + 1]) { dp[i + 1][j + 1] = c0 + 6; bk[i + 1][j + 1] = [i, j, w[i], 1, 'x']; }
    }
    if (j < m && c0 + 6 < dp[i][j + 1]) { dp[i][j + 1] = c0 + 6; bk[i][j + 1] = [i, j, '', 1]; }  // sound with no letter
  }
  const segs = []; let i = n, j = m;
  while (i > 0 || j > 0) {
    const b = bk[i][j]; if (!b) break;
    const [pi, pj, g, L, odd] = b;
    segs.push({ g: word.slice(pi, pi + g.length), lg: g, i: pi, p: toks.slice(pj, pj + L).map(t => t.p), st: toks.slice(pj, pj + L).some(t => t.st === 2), st2: toks.slice(pj, pj + L).some(t => t.st === 1), odd: !!odd });
    i = pi; j = pj;
  }
  segs.reverse();
  // a sound with no letter: attach to the previous part
  const out = [];
  for (const s of segs) {
    if (!s.g && out.length) { out[out.length - 1].p.push(...s.p); out[out.length - 1].st ||= s.st; }
    else if (!s.g) out.push(s); else out.push(s);
  }
  return out;
}

// ---------- fixes after aligning ----------
// espeak reads the vowel before ß short (as if it were ss); before ß a single vowel is always long.
const LONG = { a: 'aː', ɛ: 'eː', ɪ: 'iː', ɔ: 'oː', ʊ: 'uː', ʏ: 'yː', œ: 'øː' };
export function fixup(segs) {
  segs.forEach((s, k) => {
    const v = segs[k - 1];
    if (s.lg === 'ß' && v && v.lg.length === 1 && v.p.length === 1 && LONG[v.p[0]]) v.p = [v.lg === 'ä' ? 'ɛː' : LONG[v.p[0]]];
  });
  return segs;
}
export const segIPA = segs => segs.map(s => (s.st ? 'ˈ' : s.st2 ? 'ˌ' : '') + s.p.join('')).join('');

// ---------- explanations ----------
const isV = s => s.p.some(NUCLEUS);
const isLong = s => s.p.some(p => p.endsWith('ː'));
const DOUBLE = /^(bb|dd|ff|gg|kk|ll|mm|nn|pp|rr|ss|tt|zz|ck|tz)$/;
export function explain(segs) {
  return segs.map((s, k) => {
    const g = s.lg, p = s.p.join(''), next = segs[k + 1], prev = segs[k - 1], after = segs[k + 2];
    const end = !next;
    if (!s.p.length) {
      if (g === 'h') return 'h 不發音（表示前面的母音是長音）';
      return g + ' 不發音';
    }
    if (s.odd) return '特殊讀法（外來字或例外）';
    switch (g) {
      case 'ah': case 'eh': case 'ih': case 'oh': case 'uh': case 'äh': case 'öh': case 'üh': case 'ieh':
        return `${g[0] === 'i' && g.length === 3 ? 'ie' : g[0]} 後面的 h 不發音，表示長音 /${p}/`;
      case 'aa': case 'ee': case 'oo': return `兩個 ${g[0]} 是長音 /${p}/`;
      case 'ie': return p === 'iː' ? 'ie 讀長音 /iː/（不是「愛」！）' : `ie 在這裡分開讀 /${p}/`;
      case 'ei': case 'ai': case 'ey': case 'ay': return p === 'aɪ' ? `${g} 讀 /aɪ/，像「愛」` : `外來字：${g} 讀 /${p}/`;
      case 'eu': case 'äu': return `${g} 讀 /ɔʏ/，像「喔依」`;
      case 'au': return p === 'aʊ' ? 'au 讀 /aʊ/，像「凹」' : `外來字：au 讀 /${p}/`;
      case 'er': return '-er 讀 /ɐ/，像輕輕的「ㄚ」，r 不捲舌';
      case 'r': return p === 'ɐ̯' ? '母音後的 r 弱化成 /ɐ̯/，像輕輕的「ㄚ」' : 'r 讀 /ʁ/，在喉嚨後面輕輕摩擦';
      case 'rr': return 'rr 讀 /ʁ/，在喉嚨後面輕輕摩擦';
      case 'w': return 'w 讀 /v/（像英文 v）';
      case 'v': return p === 'f' ? 'v 通常讀 /f/' : '外來字的 v 讀 /v/';
      case 'z': case 'zz': return p === 'ts' ? 'z 讀 /ts/，像「ㄘ」' : `z 在這裡讀 /${p}/`;
      case 'tz': return 'tz 讀 /ts/，前面是短母音';
      case 'j': return p === 'j' ? 'j 讀 /j/，像「一」' : `外來字：j 讀 /${p}/`;
      case 'ß': return 'ß 讀 /s/（前面通常是長母音或雙母音）';
      case 'ss': return 'ss 讀 /s/，前面是短母音';
      case 'sch': return 'sch 讀 /ʃ/，像「ㄕ」嘴唇圓起來';
      case 'tsch': return 'tsch 讀 /tʃ/，像英文 ch';
      case 'ch':
        if (p === 'x') return 'ch 在 a、o、u、au 後面讀 /x/（喉嚨後面的「ㄏ」）';
        if (p === 'ç') return 'ch 在其他位置讀 /ç/（像「ㄒ」）';
        return `外來字：ch 讀 /${p}/`;
      case 'chs': return 'chs 讀 /ks/';
      case 'ck': return 'ck 讀 /k/，前面是短母音';
      case 'ng': return 'ng 讀 /ŋ/，像「ㄥ」的尾音，g 不另外發音';
      case 'qu': return 'qu 讀 /kv/';
      case 'x': return 'x 讀 /ks/';
      case 'ph': return 'ph 讀 /f/';
      case 'th': return 'th 讀 /t/（不是英文的 th）';
      case 'pf': return 'pf 讀 /pf/，p 和 f 快速連在一起';
      case 'dt': return 'dt 讀 /t/';
      case 'y': return `y 讀 /${p}/` + (p.startsWith('ʏ') || p.startsWith('y') ? '（像 ü）' : '');
      case 'c': return p === 'ts' ? 'c 在 e、i 前讀 /ts/' : `c 讀 /${p}/`;
    }
    if (g === 'n' && p === 'ŋ') return 'n 在 k 前讀 /ŋ/（nk）';
    if (g === 's') {
      if (p === 'z') return 's 在母音前讀 /z/（有聲）';
      if (p === 'ʃ') return 'sp、st 在字（或字根）開頭時，s 讀 /ʃ/';
      return 's 讀 /s/';
    }
    if ('bdg'.includes(g) && ['p', 't', 'k', 'ç'].includes(p)) {
      if (g === 'g' && p === 'ç') return '-ig 結尾的 g 讀 /ç/';
      return `${g} 在字尾或子音前變清音，讀 /${p}/`;
    }
    if (DOUBLE.test(g)) return `${g} 讀 /${p}/（雙子音前是短母音）`;
    if (g === 'e' && p === 'ə') return '輕聲的 e 讀 /ə/，像輕輕的「ㄜ」';
    if (g.length === 1 && isV(s) && 'aeiouäöü'.includes(g.toLowerCase())) {
      const um = { ä: 'ä', ö: 'ö', ü: 'ü' }[g] ? `變母音 ${g}，` : '';
      if (isLong(s)) {
        if (!next) return `${um}字尾的 ${g} 讀長音 /${p}/`;
        if (!isV(next) && next && (!after || isV(after))) return `${um}後面只有一個子音 → 長音 /${p}/`;
        if (!isV(next) && next && /^(ß|ch)$/.test(next.lg)) return `${um}長音 /${p}/`;
        return `${um}長音 /${p}/`;
      }
      if (p.length === 1 || p.endsWith('̯')) {
        if (next && DOUBLE.test(next.lg)) return `${um}後面是雙子音 ${next.lg} → 短音 /${p}/`;
        if (next && !isV(next) && after && !isV(after)) return `${um}後面有兩個以上子音 → 短音 /${p}/`;
        return `${um}短音 /${p}/`;
      }
    }
    return `${g} 讀 /${p}/`;
  });
}

// ---------- syllables ----------
// Returns [{k, mid}] : a syllable starts at part k; mid = the break falls inside part k
// (Mut·ter, Kat·ze, sin·gen, Ap·fel: double letters, tz, ng, pf are split as in German hyphenation).
const SPLIT_MID = /^(bb|dd|ff|gg|kk|ll|mm|nn|pp|rr|ss|tt|zz|tz|ng|pf)$/;
const ONSET = new Set(['schl', 'schm', 'schn', 'schr', 'schw', 'pl', 'pr', 'bl', 'br', 'tr', 'dr', 'kl', 'kr', 'gl', 'gr', 'fl', 'fr', 'kn', 'gn', 'zw', 'pfl', 'pfr', 'qu', 'sch', 'ch', 'ph', 'th', 'ck']);
const ST_ONSET = new Set(['sp', 'st', 'spr', 'str', 'spl']);
const PREFIXES = ['zer', 'ver', 'ent', 'emp', 'be', 'ge', 'er', 'un', 'ab', 'an', 'auf', 'aus', 'ein', 'vor', 'mit', 'nach', 'zu', 'über', 'unter', 'weg', 'her', 'hin', 'fort', 'durch', 'miss'];
export function syllableBreaks(segs) {
  const nuc = []; segs.forEach((s, k) => { if (isV(s) && !s.p.every(p => p === 'ɐ̯')) nuc.push(k); });
  const word = segs.map(s => s.lg).join('');
  const br = [];
  for (let q = 0; q + 1 < nuc.length; q++) {
    const a = nuc[q], b = nuc[q + 1];
    const cons = []; for (let k = a + 1; k < b; k++) cons.push(k);
    if (!cons.length) { br.push({ k: b, mid: false }); continue; }
    // after a prefix: ver·ste·hen, Ge·spräch
    const startOf = k => segs.slice(0, k).reduce((n, s) => n + s.lg.length, 0);
    const pre = q === 0 && PREFIXES.find(p => word.startsWith(p) && cons.some(k => startOf(k) === p.length));
    if (pre) {
      const k0 = cons.find(k => startOf(k) === pre.length);
      const on = cons.filter(k => k >= k0).map(k => segs[k].lg).join('');
      if (on.length === 1 || ONSET.has(on) || ST_ONSET.has(on)) { br.push({ k: k0, mid: false }); continue; }
    }
    if (cons.length === 1) {
      const c = cons[0];
      br.push({ k: c, mid: SPLIT_MID.test(segs[c].lg) });
      continue;
    }
    // sp / st read /ʃp/ /ʃt/ begin a word part: Früh·stück, Haupt·stadt
    const sh = cons.find(k => segs[k].lg === 's' && segs[k].p[0] === 'ʃ');
    if (sh !== undefined) { br.push({ k: sh, mid: false }); continue; }
    // more than one consonant: the longest allowed beginning goes to the next syllable, at least one letter
    let pick = cons[cons.length - 1];
    for (let i = 0; i < cons.length - 1; i++) {
      const on = cons.slice(i).map(k => segs[k].lg).join('');
      if (ONSET.has(on)) { pick = cons[i]; break; }
    }
    br.push({ k: pick, mid: pick === cons[cons.length - 1] && SPLIT_MID.test(segs[pick].lg) && cons.length === 1 });
  }
  return br;
}

// ---------- rules for words not in the dictionary ----------
const PREF = ['zer', 'ver', 'ent', 'emp', 'be', 'ge', 'er'];
const SHORT = new Set(['an', 'in', 'um', 'ob', 'mit', 'hat', 'das', 'was', 'es', 'bis', 'ab', 'von', 'man', 'im', 'am', 'zum', 'vom', 'des', 'weg', 'ich', 'wenn', 'denn', 'dann']);
export function ruleIPA(word) {
  const w = word.toLowerCase();
  if (SHORT.has(w)) return null;
  // split into graphemes (longest match), then pick sounds by context
  const gs = []; let i = 0;
  const ORDER = ['tsch', 'sch', 'chs', 'ieh', 'ch', 'ck', 'ng', 'ph', 'pf', 'th', 'tz', 'dt', 'qu', 'ie', 'ei', 'ey', 'ai', 'ay', 'eu', 'äu', 'au', 'aa', 'ee', 'oo',
    'bb', 'dd', 'ff', 'gg', 'kk', 'll', 'mm', 'nn', 'pp', 'rr', 'ss', 'tt', 'zz'];
  while (i < w.length) {
    let g = ORDER.find(x => w.startsWith(x, i)) || w[i];
    // vowel + h (+ not a vowel after the h, or between vowels) → long vowel, silent h
    if ('aeiouäöü'.includes(g) && w[i + 1] === 'h') g = w.slice(i, i + 2);
    gs.push(g); i += g.length;
  }
  const vowelG = g => /^(a|e|i|o|u|ä|ö|ü|y|ah|eh|ih|oh|uh|äh|öh|üh|ieh|ie|ei|ey|ai|ay|eu|äu|au|aa|ee|oo)$/.test(g);
  // stressed vowel: first vowel, or first after a prefix
  let pre = PREF.find(p => w.startsWith(p) && w.length > p.length + 2 && vowelG(gs[[...p].length] || '') === false) || '';
  let letters = 0, stressIdx = -1;
  for (let k = 0; k < gs.length; k++) { if (letters >= pre.length && vowelG(gs[k])) { stressIdx = k; break; } letters += gs[k].length; }
  const toks = [];
  const consAfter = k => { let c = 0; for (let q = k + 1; q < gs.length && !vowelG(gs[q]); q++) c += /^(ck|tz|x|bb|dd|ff|gg|kk|ll|mm|nn|pp|rr|ss|tt|zz)$/.test(gs[q]) ? 2 : 1; return c; };
  const hasVowelAfter = k => gs.slice(k + 1).some(vowelG);
  let pos = 0;
  for (let k = 0; k < gs.length; k++) {
    const g = gs[k], prevG = gs[k - 1] || '', nextG = gs[k + 1] || '', st = k === stressIdx ? 2 : 0;
    const start = pos; pos += g.length;
    const add = (p, s = 0) => toks.push({ p, st: s });
    const atStemStart = start === 0 || PREF.some(p => w.slice(0, start) === p);
    if (vowelG(g)) {
      const map = { ah: 'aː', eh: 'eː', ih: 'iː', oh: 'oː', uh: 'uː', äh: 'ɛː', öh: 'øː', üh: 'yː', ieh: 'iː', ie: 'iː', ei: 'aɪ', ey: 'aɪ', ai: 'aɪ', ay: 'aɪ', eu: 'ɔʏ', äu: 'ɔʏ', au: 'aʊ', aa: 'aː', ee: 'eː', oo: 'oː' };
      if (map[g]) { add(map[g], st); continue; }
      const L = { a: 'aː', e: 'eː', i: 'iː', o: 'oː', u: 'uː', ä: 'ɛː', ö: 'øː', ü: 'yː', y: 'yː' }[g];
      const S = { a: 'a', e: 'ɛ', i: 'ɪ', o: 'ɔ', u: 'ʊ', ä: 'ɛ', ö: 'œ', ü: 'ʏ', y: 'ʏ' }[g];
      if (g === 'e' && st === 0) {
        if (nextG === 'r' && !hasVowelAfter(k + 1)) { add('ɐ'); k++; pos += 1; continue; }
        if (k === gs.length - 1 || stressIdx < k || start < pre.length) { add('ə'); continue; }
      }
      const c = consAfter(k);
      const long = c === 0 || (c === 1 && (hasVowelAfter(k) || k + 1 === gs.length - 1) && !['ch', 'sch', 'ng'].includes(nextG)) || nextG === 'ß';
      add(long ? L : S, st); continue;
    }
    const nextIsV = vowelG(nextG);
    const final = !hasVowelAfter(k) || (!nextIsV && !['l', 'r', 'n'].includes(nextG) && nextG !== '');
    switch (g) {
      case 'sch': add('ʃ'); break;
      case 'tsch': add('t'); add('ʃ'); break;
      case 'chs': add('k'); add('s'); break;
      case 'ch': add(start === 0 ? 'k' : /(a|o|u|au|aa|oo|ah|oh|uh)$/.test(prevG) ? 'x' : 'ç'); break;
      case 'ck': case 'kk': add('k'); break;
      case 'ng': add('ŋ'); break;
      case 'ph': add('f'); break;
      case 'pf': add('p'); add('f'); break;
      case 'th': case 'dt': case 'tt': add('t'); break;
      case 'tz': case 'zz': add('t'); add('s'); break;
      case 'qu': add('k'); add('v'); break;
      case 'x': add('k'); add('s'); break;
      case 'z': add('t'); add('s'); break;
      case 'w': add('v'); break;
      case 'v': add('f'); break;
      case 'ß': case 'ss': add('s'); break;
      case 'j': add('j'); break;
      case 'c': add(/^[eiyä]/.test(nextG) ? 't' : 'k'); if (/^[eiyä]/.test(nextG)) add('s'); break;
      case 'h': if (nextIsV && (start === 0 || !vowelG(prevG))) add('h'); break;
      case 'r': case 'rr': add(nextIsV ? 'ʁ' : (vowelG(prevG) ? 'ɐ̯' : 'ʁ')); break;
      case 'n': add(nextG === 'k' ? 'ŋ' : 'n'); break;
      case 's':
        if (atStemStart && (nextG === 'p' || nextG === 't')) add('ʃ');
        else if (nextIsV && (start === 0 || vowelG(prevG) || ['l', 'r', 'n', 'm'].includes(prevG))) add('z');
        else add('s');
        break;
      case 'b': add(final && !nextIsV ? 'p' : 'b'); break;
      case 'd': add(final && !nextIsV ? 't' : 'd'); break;
      case 'g':
        if (prevG === 'i' && !hasVowelAfter(k)) { add('ç'); break; }
        add(final && !nextIsV ? 'k' : 'ɡ'); break;
      default: add(g.length === 2 && g[0] === g[1] ? g[0].replace('g', 'ɡ') : g.replace('g', 'ɡ'));
    }
  }
  return toks;
}

export const ipaString = toks => toks.map(t => (t.st === 2 ? 'ˈ' : t.st === 1 ? 'ˌ' : '') + t.p).join('');

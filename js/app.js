import { lookup } from './lookup.js';
import { explain, syllableBreaks } from './g2p.js';
import { PH, STARTERS } from './data.js';
import { speak, stop, voiceMenu } from './speech.js';

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const store = { get: (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };

let cur = null;      // { word, segs, notes, breaks }
let run = 0;         // bumps to stop a running play-through

// ---------- settings ----------
const gap = $('#gap'), gapv = $('#gapv');
gap.value = store.get('gap', 650); gapv.textContent = (gap.value / 1000).toFixed(2) + ' 秒';
gap.oninput = () => { gapv.textContent = (gap.value / 1000).toFixed(2) + ' 秒'; store.set('gap', gap.value); };
for (const id of ['showSyl', 'showLabels']) {
  const el = $('#' + id); el.checked = store.get(id, '1') === '1';
  el.onchange = () => { store.set(id, el.checked ? '1' : '0'); if (cur) render(); };
}
voiceMenu($('#voice'), $('#voiceNote'));

// ---------- special letters ----------
document.querySelectorAll('.keys button').forEach(b => b.onclick = () => {
  const q = $('#q'), s = q.selectionStart ?? q.value.length, e = q.selectionEnd ?? s;
  q.value = q.value.slice(0, s) + b.dataset.k + q.value.slice(e);
  q.focus(); q.setSelectionRange(s + 1, s + 1);
});

// ---------- starters ----------
$('#starters').innerHTML = STARTERS.map(w => `<button type="button" class="chip">${esc(w)}</button>`).join('');
$('#starters').onclick = e => { const b = e.target.closest('.chip'); if (b) { $('#q').value = b.textContent; go(b.textContent); } };

// ---------- search ----------
$('#search').onsubmit = e => { e.preventDefault(); go($('#q').value); };
async function go(text) {
  stop(); run++;
  const st = $('#status');
  if (!text.trim()) return;
  st.textContent = '查詢中…';
  const r = await lookup(text);
  if (!r || !r.segs.length) { st.textContent = '找不到這個字，請確認拼字（只能輸入德文字母）。'; $('#card').hidden = true; return; }
  st.textContent = '';
  cur = { ...r, notes: explain(r.segs), breaks: syllableBreaks(r.segs) };
  const u = new URL(location.href); u.searchParams.set('w', r.word); history.replaceState(null, '', u);
  render();
  $('#q').select?.();
}

function render() {
  const { word, segs, notes, breaks, src } = cur;
  const showSyl = $('#showSyl').checked, showLab = $('#showLabels').checked;
  const brAt = new Map(breaks.map(b => [b.k, b]));
  let html = '';
  segs.forEach((s, k) => {
    const b = brAt.get(k);
    if (showSyl && b && !b.mid) html += '<span class="syl" aria-hidden="true">·</span>';
    let letters = esc(s.g);
    if (showSyl && b && b.mid) letters = esc(s.g[0]) + '<span class="sylmid" aria-hidden="true">·</span>' + esc(s.g.slice(1));
    const silent = !s.p.length;
    const lab = silent ? '–' : s.p.join('');
    html += `<span class="chunk${silent ? ' silent' : ''}${s.st ? ' stress' : ''}" data-k="${k}" role="button" tabindex="0" aria-label="${esc(s.g)} ${esc(lab)}">` +
      `<span class="dot" aria-hidden="true">●</span><span class="letters">${letters}</span><span class="bar"></span>` +
      (showLab ? `<span class="lab">${silent ? '不發音' : '/' + esc(lab) + '/'}</span>` : '') + '</span>';
  });
  $('#word').innerHTML = html;
  // whole-word IPA, stress mark at the start of the stressed syllable
  const starts = new Set([0, ...breaks.map(b => b.k)]);
  let ipa = '', syl = [];
  const flush = () => { if (syl.length) ipa += (syl.some(s => s.st) ? 'ˈ' : '') + syl.map(s => s.p.join('')).join(''); syl = []; };
  segs.forEach((s, k) => { if (starts.has(k) && k) flush(); syl.push(s); });
  flush();
  $('#ipa').textContent = '/' + ipa + '/';
  const n = $('#note');
  n.textContent = src === 'rules' ? '這個字不在字典裡，以下是依拼字規則推算的，可能不準。'
    : src === 'compound' ? `字典裡沒有這個字，拆成複合字：${cur.parts.join(' + ')}。`
    : cur.fixed ? `已改成德文拼法：${word}` : '';
  $('#meaning').href = 'https://translate.google.com/?sl=de&tl=zh-TW&op=translate&text=' + encodeURIComponent(word);
  $('#info').hidden = true;
  $('#card').hidden = false;
}

// ---------- the parts ----------
const chunks = () => [...document.querySelectorAll('#word .chunk')];
function lightOnly(k) { chunks().forEach((c, i) => c.classList.toggle('lit', i === k)); }
function lightAll(on) { chunks().forEach(c => c.classList.toggle('lit', on)); }
const sleep = ms => new Promise(r => setTimeout(r, ms));

function showInfo(k) {
  const s = cur.segs[k], key = s.p.join('');
  const info = PH[key] || (s.p.length === 1 ? PH[s.p[0]] : null);
  const parts = !info && s.p.length > 1 ? s.p.map(p => PH[p]).filter(Boolean) : [];
  const ex = info?.[2];
  $('#info').innerHTML =
    `<div class="ihead"><span class="ig">${esc(s.g)}</span>${s.p.length ? `<span class="ip">/${esc(key)}/</span>` : '<span class="ip">不發音</span>'}` +
    (info && info[0] !== s.g.toLowerCase() ? `<span class="iname">${esc(info[0])}</span>` : '') + '</div>' +
    `<p class="iwhy">${esc(cur.notes[k])}</p>` +
    (info ? `<p class="ihint">發音提示：${esc(info[1])}</p>` : '') +
    parts.map(pi => `<p class="ihint">${esc(pi[0])}：${esc(pi[1])}</p>`).join('') +
    (ex ? `<p><button class="ex" data-w="${esc(ex)}">▶ 例字 ${esc(ex)}</button> <a href="?w=${encodeURIComponent(ex)}">拆解這個例字</a></p>` : '');
  $('#info').hidden = false;
}
$('#info').onclick = e => { const b = e.target.closest('.ex'); if (b) speak(b.dataset.w); };
$('#word').addEventListener('click', e => {
  const c = e.target.closest('.chunk'); if (!c) return;
  run++; stop();
  const k = +c.dataset.k; lightOnly(k); showInfo(k);
});
$('#word').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.target.closest('.chunk')?.click(); } });

// ---------- playing ----------
async function playThrough() {
  if (!cur) return;
  const my = ++run; stop();
  const g = +gap.value;
  for (let k = 0; k < cur.segs.length; k++) {
    if (my !== run) return;
    lightOnly(k);
    await sleep(cur.segs[k].p.length ? g : g * 0.6);
  }
  if (my !== run) return;
  lightAll(true);
  await speak(cur.word, 0.85);
  if (my === run) setTimeout(() => { if (my === run) lightAll(false); }, 300);
}
async function playWord(rate) {
  if (!cur) return;
  const my = ++run; lightAll(true);
  await speak(cur.word, rate);
  if (my === run) lightAll(false);
}
$('#play').onclick = playThrough;
$('#playWord').onclick = () => playWord(0.9);
$('#playSlow').onclick = () => playWord(0.5);

// typing goes straight to the search box
document.addEventListener('keydown', e => {
  if (e.target.closest('input,select,textarea') || e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1) return;
  if (!/[A-Za-zÄÖÜäöüß]/.test(e.key)) return;
  const q = $('#q'); q.value = ''; q.focus();
});

const w0 = new URL(location.href).searchParams.get('w');
if (w0) { $('#q').value = w0; go(w0); }

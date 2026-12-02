import { ALPHABET } from './data.js';
import { speak, stop, voiceMenu } from './speech.js';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const abc = document.querySelector('#abc');
abc.innerHTML = ALPHABET.map(([L, name, say, zh, snd, w, wzh], i) => `
  <div class="letter" data-i="${i}" role="button" tabindex="0">
    <div class="big">${L}${L === 'ß' ? '' : ' ' + L.toLowerCase()}</div>
    <div class="nm">${esc(name)}</div>
    <div class="zh">${esc(zh)}</div>
    <div class="snd">音：${esc(snd)}</div>
    <button class="wbtn" data-w="${esc(w)}"><b>${esc(w)}</b><small>${esc(wzh)}</small></button>
  </div>`).join('');
let run = 0;
const tiles = () => [...abc.querySelectorAll('.letter')];
const light = i => tiles().forEach((t, k) => t.classList.toggle('on', k === i));
abc.addEventListener('click', async e => {
  run++;
  const w = e.target.closest('.wbtn');
  if (w) { e.stopPropagation(); light(-1); w.classList.add('on'); await speak(w.dataset.w); w.classList.remove('on'); return; }
  const t = e.target.closest('.letter'); if (!t) return;
  const i = +t.dataset.i; light(i); await speak(ALPHABET[i][2], 0.85); light(-1);
});
abc.addEventListener('keydown', e => { if (e.key === 'Enter') e.target.closest('.letter')?.click(); });
document.querySelector('#all').onclick = async () => {
  const my = ++run; stop();
  for (let i = 0; i < ALPHABET.length; i++) {
    if (my !== run) return;
    light(i); tiles()[i].scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    await speak(ALPHABET[i][2], 0.85);
    await new Promise(r => setTimeout(r, 250));
  }
  if (my === run) light(-1);
};
voiceMenu(document.querySelector('#voice'), document.querySelector('#voiceNote'));

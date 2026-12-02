import { STAGES } from './data.js';
import { speak, voiceMenu } from './speech.js';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const COL = ['', 'var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--s5)'];
document.querySelector('#stages').innerHTML = STAGES.map(st => `
  <section class="stage" style="--c:${COL[st.n]}">
    <h2><span class="tag">Stage ${st.n}</span>${esc(st.name)}<span class="sub">${esc(st.sub)}</span></h2>
    <div class="grid">${st.items.map(([g, ph, ti, ex, words]) => `
      <div class="scard">
        <div class="top"><span class="gr">${esc(g)}</span><span class="ph">/${esc(ph)}/</span></div>
        <div class="ti">${esc(ti)}</div>
        ${ex ? `<div class="ex2">${esc(ex)}</div>` : '<div class="ex2"></div>'}
        <div class="words">${words.map(([w, zh]) => `<span class="wgrp"><button class="wbtn" data-w="${esc(w)}"><b>${esc(w)}</b><small>${esc(zh)}</small></button><a class="wl" href="index.html?w=${encodeURIComponent(w)}" title="拆解 ${esc(w)}">拆</a></span>`).join('')}</div>
      </div>`).join('')}
    </div>
  </section>`).join('');
document.addEventListener('click', async e => {
  const b = e.target.closest('.wbtn'); if (!b) return;
  document.querySelectorAll('.wbtn.on').forEach(x => x.classList.remove('on'));
  b.classList.add('on'); await speak(b.dataset.w); b.classList.remove('on');
});
voiceMenu(document.querySelector('#voice'), document.querySelector('#voiceNote'));

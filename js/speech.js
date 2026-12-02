// The device's own German voice (Web Speech API). Female voices first; the choice is remembered.
const FEMALE = /Anna|Petra|Helena|Katja|Hedda|Amala|Marlene|Vicki|Sandy|Shelley|Flo|Grandma|Seraphina|Louisa|Elke|Leonie|Ingrid|Gisela|Female|weiblich|Google Deutsch/i;
const MALE = /Markus|Yannick|Stefan|Conrad|Hans|Viktor|Martin|Killian|Rocko|Reed|Eddy|Grandpa|Jonas|Florian|Kasimir|Male|männlich/i;
const KEY = 'de-voice';

let voicesCache = [];
export function deVoices() {
  if (!('speechSynthesis' in window)) return [];
  let all = []; try { all = speechSynthesis.getVoices() || []; } catch {}
  const de = all.filter(v => /^de([-_]|$)/i.test(v.lang));
  const score = v => {
    let s = 0;
    if (/Enhanced|Premium|Natural|Neural|Online|高品質|增強/i.test(v.name + ' ' + v.voiceURI)) s -= 4;
    if (FEMALE.test(v.name)) s -= 2; else if (MALE.test(v.name)) s += 2;
    if (/de[-_]DE/i.test(v.lang)) s -= 1;
    if (/Grandma|Grandpa|Rocko|Eddy|Reed|Sandy|Shelley|Flo/i.test(v.name)) s += 3;   // novelty voices
    return s;
  };
  voicesCache = de.sort((a, b) => score(a) - score(b));
  return voicesCache;
}
export function currentVoice() {
  const vs = deVoices(); let want = null;
  try { want = localStorage.getItem(KEY); } catch {}
  return vs.find(v => v.voiceURI === want) || vs[0] || null;
}
export function setVoice(uri) { try { localStorage.setItem(KEY, uri); } catch {} }

export function voicesReady(ms = 1500) {
  return new Promise(res => {
    if (!('speechSynthesis' in window)) return res();
    if (speechSynthesis.getVoices().length) return res();
    const t = setTimeout(res, ms);
    speechSynthesis.addEventListener?.('voiceschanged', () => { clearTimeout(t); res(); }, { once: true });
  });
}

let token = 0;
export function stop() { token++; try { speechSynthesis.cancel(); } catch {} }
// speak German text; resolves when finished (or after a time limit, as some browsers never fire 'end')
export async function speak(text, rate = 0.9) {
  if (!('speechSynthesis' in window)) return;
  const my = ++token;
  const busy = speechSynthesis.speaking || speechSynthesis.pending;
  speechSynthesis.cancel();
  await voicesReady();
  if (busy) await new Promise(r => setTimeout(r, 80));     // Safari drops the voice when speaking right after cancel
  if (my !== token) return;
  return new Promise(res => {
    const u = new SpeechSynthesisUtterance(text);
    const v = currentVoice();
    if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'de-DE';
    u.rate = rate;
    const limit = setTimeout(res, 1500 + text.length * 260 / rate);
    u.onend = u.onerror = () => { clearTimeout(limit); res(); };
    speechSynthesis.speak(u);
  });
}
export const isStale = t => t !== token;
export const curToken = () => token;

// fill a <select> with the German voices and explain what to do when there are none
export async function voiceMenu(sel, note) {
  await voicesReady(2500);
  const fill = () => {
    const vs = deVoices(), cur = currentVoice();
    sel.innerHTML = '';
    for (const v of vs) {
      const o = document.createElement('option');
      o.value = v.voiceURI; o.textContent = `${v.name}（${v.lang}）${FEMALE.test(v.name) ? ' ♀' : ''}`;
      if (cur && v.voiceURI === cur.voiceURI) o.selected = true;
      sel.append(o);
    }
    if (note) note.innerHTML = vs.length ? '' :
      '這台裝置找不到德語語音，整字可能唸不出來或用錯口音。可以這樣安裝：<br>' +
      'iPhone／iPad：設定 → 輔助使用 → 朗讀內容 → 聲音 → 德文（例如 Anna，選「增強版」更自然）<br>' +
      'Windows：設定 → 時間與語言 → 語音 → 新增語音 → Deutsch<br>' +
      'Android：設定 → 文字轉語音輸出 → Google → 安裝語音資料 → Deutsch<br>' +
      'Mac：系統設定 → 輔助使用 → 朗讀內容 → 系統聲音 → 管理聲音 → 德文';
  };
  fill();
  speechSynthesis.addEventListener?.('voiceschanged', fill);
  sel.addEventListener('change', () => { setVoice(sel.value); speak('Hallo! Wie geht es dir?'); });
}

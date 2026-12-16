'use strict';
/* =====================================================================
   CORE: utils, saved progress, audio (sfx / music / voice / recorder),
   display helpers, grammar forms, confetti
   ===================================================================== */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rnd = n => Math.floor(Math.random() * n);
const pick = a => a[rnd(a.length)];
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--){ const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const sample = (a, n) => shuffle(a).slice(0, n);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0'); };

/* ---------- saved progress (stays on this device only) ---------- */
const DEF = {
  settings:{ showJp:true, showRo:true, showEn:true, kanji:'kana', sfx:true, music:true, auto:true, rate:0.85, voice:'', name:'' },
  prof:{ xp:0, stars:0, streak:0, last:'', rounds:0, perfects:0, bestCombo:0, correct:{}, writes:0, recs:0, bestMemory:0, played:{} },
  mastery:{}, seen:{}, badges:{}
};
function loadState(){
  const st = JSON.parse(JSON.stringify(DEF));
  try {
    const o = JSON.parse(localStorage.getItem('nihongo-quest-v1') || 'null');
    if (o) for (const k of Object.keys(st)) if (o[k] && typeof o[k] === 'object') Object.assign(st[k], o[k]);
  } catch (e) {}
  return st;
}
const ST = loadState();
const S = ST.settings;
let saveTimer = null;
function save(){ clearTimeout(saveTimer); saveTimer = setTimeout(() => { try { localStorage.setItem('nihongo-quest-v1', JSON.stringify(ST)); } catch (e) {} }, 150); }
window.addEventListener('pagehide', () => { try { localStorage.setItem('nihongo-quest-v1', JSON.stringify(ST)); } catch (e) {} });

const strength = id => (ST.mastery[id] || {s:0}).s;
function bump(id, ok){
  const m = ST.mastery[id] || (ST.mastery[id] = { c:0, w:0, s:0 });
  if (ok){ m.c++; m.s = Math.min(5, m.s + 1); } else { m.w++; m.s = Math.max(0, m.s - 1); }
  m.t = Date.now();
}
function markSeen(key){
  ST.seen[key] = Date.now();
  const keys = Object.keys(ST.seen);
  if (keys.length > 3500){ keys.sort((a,b) => ST.seen[a] - ST.seen[b]).slice(0, 800).forEach(k => delete ST.seen[k]); }
}
const levelOf = xp => Math.floor(Math.sqrt(xp / 150)) + 1;
const levelStart = l => 150 * (l - 1) * (l - 1);
const LEVELS = ['Seedling 🌱','Explorer 🧭','Ninja Trainee 🥷','Kana Kid 🔤','Word Wizard 🧙','Sentence Samurai ⚔️','Grammar Knight 🛡️','Past-Tense Pro ⏪','Dragon Rider 🐉','Sensei 🦊','Legend 🌟'];
const levelName = l => LEVELS[Math.min(l - 1, LEVELS.length - 1)];

/* ---------- toast + modal ---------- */
let toastT;
function toast(msg, ms = 2400){
  const t = $('#toast'); t.innerHTML = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms);
}
function openModal(html){ const m = $('#modal'); m.innerHTML = `<div class="sheet card">${html}</div>`; m.classList.add('on'); }
function closeModal(){ $('#modal').classList.remove('on'); $('#modal').innerHTML = ''; }

/* =====================================================================
   SOUND EFFECTS + MUSIC (made in the browser — no files to download)
   ===================================================================== */
const Snd = (() => {
  let ctx, master, sfxG, musG, timer = null, nextT = 0, step = 0, duck = 1, idx = 3;
  const mid = n => 440 * Math.pow(2, (n - 69) / 12);
  function ensure(){
    if (!ctx){
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
      try { ctx = new C(); } catch (e) { return null; }
      master = ctx.createGain(); master.connect(ctx.destination);
      sfxG = ctx.createGain(); sfxG.gain.value = 0.55; sfxG.connect(master);
      musG = ctx.createGain(); musG.gain.value = 0; musG.connect(master);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(f, t, d, type = 'sine', v = 0.25, dest = sfxG, slideTo){
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + d + 0.05);
  }
  const fx = {
    tap(){ const t = ctx.currentTime; tone(mid(88), t, .07, 'triangle', .14); },
    pop(){ const t = ctx.currentTime; tone(mid(82), t, .1, 'sine', .22, sfxG, mid(100)); },
    flip(){ const t = ctx.currentTime; tone(mid(76), t, .06, 'square', .06); tone(mid(81), t + .05, .06, 'square', .05); },
    good(n = 1){ const t = ctx.currentTime; [72, 76, 79, 84].forEach((m, i) => tone(mid(m + (n > 3 ? 2 : 0)), t + i * .07, .22, 'triangle', .22)); tone(mid(96), t + .28, .3, 'sine', .08); },
    bad(){ const t = ctx.currentTime; tone(mid(60), t, .22, 'sawtooth', .13, sfxG, mid(52)); tone(mid(55), t + .16, .3, 'sawtooth', .12, sfxG, mid(46)); },
    combo(n){ const t = ctx.currentTime; const b = 72 + Math.min(n, 8); [0, 4, 7, 12].forEach((m, i) => tone(mid(b + m), t + i * .05, .18, 'square', .09)); },
    star(i = 0){ const t = ctx.currentTime; tone(mid(79 + i * 4), t, .35, 'triangle', .25); tone(mid(91 + i * 4), t + .02, .3, 'sine', .1); },
    win(){ const t = ctx.currentTime; [[72,0],[72,.12],[72,.24],[76,.4],[72,.56],[79,.72],[84,.95]].forEach(([m, d]) => { tone(mid(m), t + d, .3, 'square', .1); tone(mid(m - 12), t + d, .3, 'triangle', .14); }); },
    badge(){ const t = ctx.currentTime; [76, 79, 83, 88, 91].forEach((m, i) => tone(mid(m), t + i * .08, .3, 'sine', .22)); },
    whoosh(){ const t = ctx.currentTime; tone(mid(60), t, .25, 'sine', .08, sfxG, mid(84)); }
  };
  function play(name, a){ if (!S.sfx) return; if (!ensure()) return; try { fx[name](a); } catch (e) {} }
  // gentle pentatonic music, generated live so it never repeats exactly
  const SCALE = [60, 62, 64, 67, 69, 72, 74, 76, 79];
  const BASS = [48, 52, 55, 50, 53, 57, 55, 52];
  function sched(){
    while (nextT < ctx.currentTime + 0.35){
      const t = nextT, s = step;
      if (s % 2 === 0 && Math.random() < .8){ idx = clamp(idx + pick([-2,-1,-1,0,1,1,2]), 0, SCALE.length - 1); tone(mid(SCALE[idx]), t, .38, 'triangle', .5, musG); }
      if (s % 4 === 0) tone(mid(BASS[(s / 4) % BASS.length | 0] - 0), t, .8, 'sine', .55, musG);
      if (s % 8 === 4) tone(mid(SCALE[clamp(idx + 2, 0, 8)] + 12), t, .2, 'sine', .15, musG);
      nextT += .24; step++;
    }
  }
  function applyMusic(){
    if (!ctx) return;
    const want = S.music ? 0.11 * duck : 0;
    musG.gain.setTargetAtTime(want, ctx.currentTime, .15);
    if (S.music && !timer){ nextT = ctx.currentTime + .1; step = 0; timer = setInterval(sched, 80); }
    if (!S.music && timer){ clearInterval(timer); timer = null; }
  }
  return {
    play, ensure,
    wake(){ if (ensure()) applyMusic(); },
    music(){ if (ensure()) applyMusic(); },
    duck(on){ duck = on ? 0.3 : 1; applyMusic(); }
  };
})();
const sfx = (n, a) => Snd.play(n, a);

/* =====================================================================
   VOICE (the browser's own Japanese voice) — hear every word & sentence
   ===================================================================== */
const TTS = {
  api: 'speechSynthesis' in window, all: [], ja: [], voice: null, loaded: false,
  init(){
    if (!this.api) return;
    const load = () => {
      this.all = speechSynthesis.getVoices() || [];
      this.ja = this.all.filter(v => /^ja/i.test(v.lang) || /japan|日本/i.test(v.name));
      this.loaded = this.all.length > 0; this.choose();
    };
    load();
    try { speechSynthesis.addEventListener('voiceschanged', load); } catch (e) { speechSynthesis.onvoiceschanged = load; }
    setTimeout(load, 700); setTimeout(load, 2000);
  },
  choose(){
    this.voice = this.ja.find(v => v.name === S.voice)
      || this.ja.find(v => /kyoko|nanami|haruka|google|siri|o-ren|female/i.test(v.name)) || this.ja[0] || null;
  },
  can(){ return this.api && (this.ja.length > 0 || !this.loaded); },
  status(){ return !this.api ? 'none' : this.ja.length ? 'ok' : this.loaded ? 'missing' : 'unknown'; },
  speak(text, rate){
    return new Promise(res => {
      if (!this.can() || !text){ res(); return; }
      try {
        const u = new SpeechSynthesisUtterance(String(text).replace(/\s+/g, ''));
        u.lang = 'ja-JP'; if (this.voice) u.voice = this.voice; u.rate = rate || S.rate; u.pitch = 1.08;
        let done = false; const fin = () => { if (done) return; done = true; Snd.duck(false); res(); };
        u.onstart = () => Snd.duck(true); u.onend = fin; u.onerror = fin; setTimeout(fin, 15000);
        const go = () => speechSynthesis.speak(u);
        if (speechSynthesis.speaking || speechSynthesis.pending){ speechSynthesis.cancel(); setTimeout(go, 60); } else go();
      } catch (e) { res(); }
    });
  },
  stop(){ try { speechSynthesis.cancel(); } catch (e) {} Snd.duck(false); }
};
TTS.init();
const say = (t, slow) => TTS.speak(t, slow ? 0.5 : undefined);

/* ---------- record yourself & compare (stays on this device) ---------- */
const Rec = {
  mr: null, stream: null, url: null, active: null,
  supported: () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder),
  async start(onStop){
    this.stop();
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const chunks = []; this.mr = new MediaRecorder(this.stream);
    this.mr.ondataavailable = e => e.data.size && chunks.push(e.data);
    this.mr.onstop = () => {
      this.stream && this.stream.getTracks().forEach(t => t.stop());
      const blob = new Blob(chunks, { type: this.mr.mimeType || 'audio/webm' });
      if (this.url) URL.revokeObjectURL(this.url);
      this.url = URL.createObjectURL(blob); onStop(this.url);
    };
    this.mr.start(); this.t = setTimeout(() => this.stop(), 5000);
  },
  stop(){ clearTimeout(this.t); if (this.mr && this.mr.state !== 'inactive') this.mr.stop(); },
  play(url){ const a = new Audio(url); a.play().catch(() => {}); return new Promise(r => { a.onended = r; a.onerror = r; }); }
};

/* =====================================================================
   DISPLAY HELPERS — Japanese / romaji / English layers
   ===================================================================== */
function rubyOf(k, kj){
  let i = 0; while (i < k.length && i < kj.length && k[k.length-1-i] === kj[kj.length-1-i]) i++;
  const kk = k.slice(0, k.length - i), jj = kj.slice(0, kj.length - i), suf = k.slice(k.length - i);
  if (!jj) return esc(k);
  return `<ruby>${esc(jj)}<rt>${esc(kk)}</rt></ruby>${esc(suf)}`;
}
function jpFmt(k, kj, force){
  const m = force || S.kanji;
  if (!kj || m === 'kana') return esc(k);
  if (m === 'kanji') return esc(kj);
  return rubyOf(k, kj);
}
/* it = {jp: html, ro: text, en: text}; ex = layers a game must NOT show ('jp','ro','en'); '!' = never force something to appear */
function lay(it, ex = [], cls = ''){
  let jp = S.showJp && !ex.includes('jp'), ro = S.showRo && !ex.includes('ro'), en = S.showEn && !ex.includes('en');
  if (!jp && !ro && !en && !ex.includes('!')){ if (!ex.includes('jp')) jp = true; else if (!ex.includes('ro')) ro = true; else if (!ex.includes('en')) en = true; }
  if (!jp && !ro && !en) return '';
  return `<span class="lay ${cls}">${jp ? `<span class="jp">${it.jp}</span>` : ''}${ro ? `<span class="ro">${esc(it.ro)}</span>` : ''}${en ? `<span class="en">${esc(it.en)}</span>` : ''}</span>`;
}
const itemOf = w => ({ jp: jpFmt(w.kana, w.kanji), ro: w.ro, en: w.en, emoji: w.emoji, say: w.kana, w });
const emo = e => `<span class="emo">${e}</span>`;

/* ---------- grammar: building the forms taught in class ---------- */
const DESU = () => ({ k:'です', role:'end', r:'desu' });
const T = (k, kj, role, r, gap) => ({ k, kj: kj || null, role, r, gap });
function adjTokens(a, form){
  if (a.team === 'i'){
    const mk = end => T(a.stem + end, a.kstem ? a.kstem + end : null, 'adj');
    if (form === 'is') return [T(a.kana, a.kanji, 'adj'), DESU()];
    if (form === 'not') return [mk('くない'), DESU()];
    if (form === 'was') return [mk('かった'), DESU()];
    return [mk('くなかった'), DESU()];
  }
  const base = T(a.kana, a.kanji, 'adj');
  if (form === 'is') return [base, DESU()];
  if (form === 'not') return [base, T('じゃない', null, 'adj', 'ja nai'), DESU()];
  if (form === 'was') return [base, T('でした', null, 'end', 'deshita')];
  return [base, T('じゃなかった', null, 'adj', 'ja nakatta'), DESU()];
}
function nounTokens(n, form){
  const base = T(n.kana, n.kanji, 'adj', n.ro);
  if (form === 'is') return [base, DESU()];
  if (form === 'not') return [base, T('じゃない', null, 'adj', 'ja nai'), DESU()];
  if (form === 'was') return [base, T('でした', null, 'end', 'deshita')];
  return [base, T('じゃなかった', null, 'adj', 'ja nakatta'), DESU()];
}
function verbTokens(v, form){
  const e = { masu:'ます', masen:'ません', mashita:'ました', masendeshita:'ませんでした' }[form];
  if (form === 'dict') return [T(v.kana, v.kanji, 'verb', v.ro)];
  return [T(v.ms + e, v.msK ? v.msK + e : null, 'verb')];
}
const tokR = t => t.r || toRomaji(t.k).replace(/masendeshita$/, 'masen deshita');
const tokKana = ts => ts.map(t => t.k).join('').replace(/\s/g, '');
const tokRo = ts => ts.map(tokR).join(' ').replace(/\s+/g, ' ');
const tokHTML = ts => ts.map(t => jpFmt(t.k, t.kj) + (t.gap ? ' ' : '')).join('');
const kanaOf = ts => tokKana(ts);
const formItem = (ts, en) => ({ jp: tokHTML(ts), ro: tokRo(ts), en: en || '', say: tokKana(ts) });
function sentHTML(ts, cls = ''){
  const ro = S.showRo ? `<span class="ro">${esc(cap(tokRo(ts)) + (/[.?]$/.test(tokRo(ts)) ? '' : '.'))}</span>` : '';
  return `<span class="sent ${cls}"><span class="jp">${tokHTML(ts)}。</span>${ro}</span>`;
}
const PART = (k, r) => ({ k, role:'part', r: r || ({は:'wa',が:'ga',を:'o',の:'no',へ:'e'})[k], gap:true });
const SUBJ = n => T(n.kana, n.kanji, 'subj', n.ro);
const be = (n, past) => n.i ? (past ? 'was' : 'am') : n.plural ? (past ? 'were' : 'are') : (past ? 'was' : 'is');
const enAdj = (n, e1, form) => {
  const past = form === 'was' || form === 'wasnt', neg = form === 'not' || form === 'wasnt';
  return cap(n.enS) + ' ' + be(n, past) + (neg ? ' not' : '') + ' ' + e1 + '.';
};
const FORM_NAME = { is:'IS', not:'IS NOT', was:'WAS', wasnt:"WASN'T" };
const FORM_ICON = { is:'🌞', not:'🚫', was:'⏪', wasnt:'⏪🚫' };
function pairsOf(n){ return PAIRS[n.id].split(' ').map(x => { const [id, e] = x.split(':'); const a = A(id); return { a, e1: e || a.e1 }; }); }
function formsFor(n){ return n.t === 'past' ? ['was','wasnt'] : n.t === 'now' ? ['is','not'] : ['is','not','was','wasnt']; }

/* ---------- confetti ---------- */
const FX = {
  c: null, x: null, parts: [], on: false,
  init(){ this.c = $('#confetti'); this.x = this.c.getContext('2d'); const rs = () => { this.c.width = innerWidth; this.c.height = innerHeight; }; rs(); addEventListener('resize', rs); },
  burst(px, py, n = 50, emojis){
    const cols = ['#ff6b5b','#ffc93c','#22c3ad','#4f8cff','#8b6bff','#4fc24f','#ff8fc7'];
    for (let i = 0; i < n; i++){
      const a = Math.random() * Math.PI * 2, sp = 4 + Math.random() * 9;
      this.parts.push({ x:px, y:py, vx:Math.cos(a) * sp, vy:Math.sin(a) * sp - 6, g:.28, r:Math.random() * 6, vr:(Math.random() - .5) * .4, c:pick(cols), w:6 + Math.random() * 8, h:4 + Math.random() * 6, life:90 + Math.random() * 50, e:emojis && Math.random() < .35 ? pick(emojis) : null });
    }
    this.run();
  },
  rain(emojis){
    for (let i = 0; i < 110; i++){
      this.parts.push({ x:Math.random() * innerWidth, y:-20 - Math.random() * innerHeight * .6, vx:(Math.random() - .5) * 2, vy:2 + Math.random() * 3, g:.05, r:Math.random() * 6, vr:(Math.random() - .5) * .3,
        c:pick(['#ff6b5b','#ffc93c','#22c3ad','#4f8cff','#8b6bff','#4fc24f','#ff8fc7']), w:8 + Math.random() * 8, h:5 + Math.random() * 7, life:200 + Math.random() * 100, e:emojis && Math.random() < .25 ? pick(emojis) : null });
    }
    this.run();
  },
  run(){
    if (this.on) return; this.on = true;
    const step = () => {
      const x = this.x; x.clearRect(0, 0, this.c.width, this.c.height);
      this.parts = this.parts.filter(p => p.life > 0 && p.y < this.c.height + 40);
      for (const p of this.parts){
        p.vy += p.g; p.x += p.vx; p.y += p.vy; p.r += p.vr; p.life--; p.vx *= .995;
        x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.globalAlpha = Math.min(1, p.life / 30);
        if (p.e){ x.font = '26px sans-serif'; x.fillText(p.e, -13, 10); } else { x.fillStyle = p.c; x.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); }
        x.restore();
      }
      if (this.parts.length) requestAnimationFrame(step); else { this.on = false; x.clearRect(0, 0, this.c.width, this.c.height); }
    };
    requestAnimationFrame(step);
  }
};

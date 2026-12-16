'use strict';
/* =====================================================================
   UI part 2: Word Book, Kana Lab, Sound Lab, Writing Dojo, Memory Match,
   Trophies, Settings, boot
   ===================================================================== */
const layAll = (it, cls = '') => `<span class="lay ${cls}"><span class="jp">${it.jp}</span><span class="ro">${esc(it.ro)}</span>${it.en ? `<span class="en">${esc(it.en)}</span>` : ''}</span>`;
const dots = id => `<div class="mastery" title="How well you know it">${[1,2,3,4,5].map(i => `<i class="${strength(id) >= i ? 'on' : ''}"></i>`).join('')}</div>`;
const recBtns = t => `<span class="recpanel"><button class="say rec mini" data-act="rec" data-t="${esc(t)}" aria-label="Record yourself">🎤 Record</button><span class="after"></span></span>`;
const hearBtns = (t, mini) => `<button class="say ${mini ? 'mini' : ''}" data-act="hear" data-t="${esc(t)}" aria-label="Listen">🔊</button><button class="say slow ${mini ? 'mini' : ''}" data-act="hear" data-t="${esc(t)}" data-slow="1" aria-label="Listen slowly">🐢</button>`;

/* ---------- record yourself ---------- */
ACT.rec = async el => {
  const panel = el.closest('.recpanel'), t = el.dataset.t;
  if (el.classList.contains('live')){ Rec.stop(); return; }
  if (!Rec.supported()){ toast('🎤 Recording is not available in this browser.'); return; }
  try {
    TTS.stop();
    await Rec.start(url => {
      el.classList.remove('live'); el.innerHTML = '🎤 Again'; panel.dataset.url = url;
      panel.querySelector('.after').innerHTML = `<button class="say mini" data-act="playme">▶ You</button><button class="say slow mini" data-act="compare" data-t="${esc(t)}">⇄ Compare</button>`;
      ST.prof.recs++; const b = checkBadges(); save(); if (b.length){ sfx('badge'); toast('🏆 New trophy: ' + b[0][2]); }
    });
    el.classList.add('live'); el.innerHTML = '⏹ Stop';
  } catch (e){ toast('🎤 Please allow the microphone so you can hear yourself!'); }
};
ACT.playme = el => { const u = el.closest('.recpanel').dataset.url; if (u) Rec.play(u); };
ACT.compare = async el => { const u = el.closest('.recpanel').dataset.url; if (!u) return; await TTS.speak(el.dataset.t, .8); await sleep(250); await Rec.play(u); };

/* ---------- Word Book ---------- */
const BOOK_TABS = [['i','😀 い-words'],['na','🟣 な-words'],['verb','🏃 Verbs'],['noun','🔵 Subjects'],['phrase','💬 Phrases']];
VIEWS.book = p => {
  const tab = p.tab || 'i';
  const tabs = BOOK_TABS.map(([k, l]) => `<button class="tab ${tab === k ? 'on' : ''}" data-act="booktab" data-k="${k}">${l}</button>`).join('');
  const note = { i:'Team い: drop い → くない / かった / くなかった.', na:'Team な: act like things → じゃない / でした / じゃなかった.', verb:'Polite forms: ます · ました · ません · ませんでした', noun:'SUBJECTS are who or what a sentence is about. Add は!', phrase:'Tap 🔊 to listen, 🎤 to say it and compare.' }[tab];
  let cards = '';
  const hiddenNote = (!S.showJp || !S.showRo || !S.showEn) ? '<div class="banner">👀 Some letters are hidden on purpose. <b>Tap a card</b> to peek at everything!</div>' : '';
  if (tab === 'i' || tab === 'na') cards = ADJ.filter(a => a.team === tab).map(a => adjCard(a)).join('');
  if (tab === 'verb') cards = VERB.map(v => verbCard(v)).join('');
  if (tab === 'noun') cards = NOUN.filter(n => !n.noSubj || true).map(n => nounCard(n)).join('');
  if (tab === 'phrase') cards = PHRASES.map(ph => `<div class="card wcard phcard" style="grid-column:1/-1;flex-direction:row;text-align:left"><span class="emo" style="font-size:2.2rem">${ph.emoji}</span><div class="grow" data-act="peek">${lay({ jp:esc(ph.kana), ro:ph.ro, en:ph.en }, [], 'sm').replace('lay sm', 'lay sm" style="align-items:flex-start;text-align:left')}</div><div class="btns">${hearBtns(ph.kana, true)}${recBtns(ph.kana)}</div></div>`).join('');
  $('#screen').innerHTML = `<div class="row" style="justify-content:space-between"><button class="btn small white" data-act="home">← Home</button><div class="title">📚 Word Book</div><span></span></div>
    <div class="tabs" style="margin-top:12px">${tabs}</div><div class="sub" style="margin-bottom:10px">${note}</div>${hiddenNote}<div class="wgrid">${cards}</div>`;
  view.refresh = () => VIEWS.book(view);
};
ACT.booktab = el => { sfx('tap'); go('book', { tab:el.dataset.k }); };
ACT.peek = el => { const d = el; d.classList.toggle('peeked'); };
function formRow(label, ts){ return `<div class="frm"><div><b>${label}</b>${lay({ jp:tokHTML(ts), ro:tokRo(ts), en:'' }, [], 'sm')}</div>${hearBtns(tokKana(ts), true)}</div>`; }
function wcardShell(w, mid, extra = ''){
  return `<div class="card wcard"><span class="emo">${w.emoji}</span><div data-act="peekcard" data-k="${w.key}" style="cursor:pointer">${lay(itemOf(w), [], '')}</div>${dots(w.key)}<div class="btns">${hearBtns(w.kana)}${recBtns(w.kana)}</div>${mid}${extra}</div>`;
}
ACT.peekcard = el => {
  const w = BYKEY[el.dataset.k]; if (!w) return; const full = el.dataset.full === '1';
  el.innerHTML = full ? lay(itemOf(w), []) : layAll(itemOf(w)); el.dataset.full = full ? '0' : '1'; sfx('tap'); TTS.speak(w.kana);
};
function adjCard(a){
  const rows = ['is','not','was','wasnt'].map(f => formRow(FORM_NAME[f], adjTokens(a, f))).join('');
  return wcardShell(a, `${a.sneaky ? `<div class="tag" style="background:#ffd54a">⚠️ sneaky</div>` : ''}<details class="forms"><summary>Show forms ▾</summary>${rows}</details>`);
}
function verbCard(v){
  const rows = ['dict','masu','masen','mashita','masendeshita'].map(f => formRow({ dict:'Dictionary', masu:'Now', masen:'Not', mashita:'Past', masendeshita:'Didn’t' }[f], verbTokens(v, f))).join('');
  return wcardShell(v, `<details class="forms"><summary>Show forms ▾</summary>${rows}</details>`);
}
function nounCard(n){
  const ex = n.id === 'watashi' || n.noSubj ? '' : `<details class="forms"><summary>Make a sentence ▾</summary>${(() => { const pr = pairsOf(n)[0], f = formsFor(n)[0], ts = [SUBJ(n), PART('は'), ...adjTokens(pr.a, f)]; return formRow(enAdj(n, pr.e1, f), ts); })()}</details>`;
  return wcardShell(n, ex);
}

/* ---------- Kana Lab ---------- */
const KANA_TABS = [['hira','あ Hiragana'],['kata','ア Katakana'],['voiced','゛ Dots & Circles'],['blend','ゃ Blends']];
VIEWS.kanalab = p => {
  const tab = p.tab || 'hira', sel = p.sel || null;
  const tabs = KANA_TABS.map(([k, l]) => `<button class="tab ${tab === k ? 'on' : ''}" data-act="kanatab" data-k="${k}">${l}</button>`).join('');
  const rows = tab === 'hira' ? KANA_BASIC : tab === 'kata' ? KANA_BASIC : tab === 'voiced' ? KANA_VOICED : KANA_BLEND;
  const conv = tab === 'kata' ? toKata : x => x;
  const cols = tab === 'blend' ? 'c3' : '';
  const cell = k => k ? `<button class="kcell ${sel === k ? 'sel' : ''}" data-act="kana" data-k="${k}">${conv(k)}<small>${S.showRo ? toRomaji(k) : ''}</small></button>` : `<span class="kcell empty"></span>`;
  const grid = rows.map(r => { const full = tab === 'blend' ? r : [...r, ...Array(5 - r.length).fill(null)]; return full.map(cell).join(''); }).join('');
  let prev = `<div class="kprev card"><div class="muted" style="font-weight:800">Tap a kana to hear it!</div><div class="huge" style="opacity:.2">あ</div></div>`;
  if (sel){
    const c = tab === 'kata' ? toKata(sel) : sel, ro = toRomaji(sel), ex = [...ADJ, ...VERB, ...NOUN].find(w => w.kana.startsWith(sel) || toHira(w.kana).startsWith(sel));
    prev = `<div class="kprev card"><div class="huge">${c}</div><div class="title">${ro}</div><div class="muted" style="font-weight:800">hiragana ${sel} · katakana ${toKata(sel)}</div>
      <div class="row center">${hearBtns(sel)}<button class="say rec" data-act="writekana" data-k="${c}">✍️ Write it</button></div>
      ${ex ? `<div class="bubble" style="margin-top:6px">${emo(ex.emoji)} ${lay(itemOf(ex), [], 'sm')} <button class="say mini" data-act="hear" data-t="${esc(ex.kana)}">🔊</button></div>` : ''}</div>`;
  }
  const note = { hira:'Hiragana: the curvy letters for Japanese words.', kata:'Katakana: the pointy letters for foreign words (クッキー, ケーキ, テスト, ハワイ).', voiced:'Two dots (゛) make a buzzy sound. A circle (゜) makes はひふへほ pop: ぱぴぷぺぽ.', blend:'Small ゃ ゅ ょ squish into the kana before them: き + ょ = きょ (kyo).' }[tab];
  $('#screen').innerHTML = `<div class="row" style="justify-content:space-between"><button class="btn small white" data-act="home">← Home</button><div class="title">🔤 Kana Lab</div><button class="btn small blue" data-act="game" data-id="kanaquiz">🎮 Quiz me</button></div>
    <div class="tabs" style="margin-top:12px">${tabs}</div><div class="sub" style="margin-bottom:10px">${note}</div>
    <div class="kwrap"><div class="kgrid ${cols}">${grid}</div>${prev}</div>`;
  view.refresh = () => VIEWS.kanalab(view);
};
ACT.kanatab = el => { sfx('tap'); go('kanalab', { tab:el.dataset.k }); };
ACT.kana = el => { const k = el.dataset.k; sfx('tap'); TTS.speak(k, .8); go('kanalab', { tab:view.tab, sel:k }); };
ACT.writekana = el => openPad(el.dataset.k, 'Write this kana!');

/* ---------- Writing pad (finger / mouse) ---------- */
function makePad(wrap, { ghost = true } = {}){
  const cv = $('canvas', wrap), g = $('.ghost', wrap), ctx = cv.getContext('2d'); let strokes = [], cur = null;
  const size = () => { const r = wrap.getBoundingClientRect(), d = window.devicePixelRatio || 1; cv.width = r.width * d; cv.height = r.height * d; ctx.setTransform(d, 0, 0, d, 0, 0); ctx.lineCap = ctx.lineJoin = 'round'; ctx.lineWidth = 9; ctx.strokeStyle = '#1b1b1b'; redraw(); fit(); };
  const fit = () => { if (!g) return; const len = [...g.textContent].length || 1, w = wrap.clientWidth, h = wrap.clientHeight; g.style.fontSize = Math.min(h * .72, (w * .9) / len) + 'px'; };
  const redraw = () => { ctx.clearRect(0, 0, cv.width, cv.height); strokes.forEach(s => { ctx.beginPath(); s.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); if (s.length === 1) ctx.lineTo(s[0].x + .1, s[0].y); ctx.stroke(); }); };
  const pos = e => { const r = cv.getBoundingClientRect(); return { x:e.clientX - r.left, y:e.clientY - r.top }; };
  cv.addEventListener('pointerdown', e => { e.preventDefault(); cv.setPointerCapture(e.pointerId); cur = [pos(e)]; strokes.push(cur); redraw(); });
  cv.addEventListener('pointermove', e => { if (!cur) return; cur.push(pos(e)); redraw(); });
  const end = () => { cur = null; }; cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  size(); addEventListener('resize', size); setTimeout(size, 60);
  return { clear(){ strokes = []; redraw(); }, undo(){ strokes.pop(); redraw(); }, ink(){ return strokes.length; }, size };
}
const padHTML = (text, ghostOn) => `<div class="padwrap" id="pad"><div class="guide"></div><div class="ghost" style="${ghostOn ? '' : 'visibility:hidden'}">${esc(text)}</div><canvas></canvas></div>`;
let PAD = null;
function openPad(text, title){
  openModal(`<h2>${esc(title)}</h2><div class="muted" style="font-weight:800;margin-bottom:8px">Trace the faint letter, then try it again without the guide!</div>${padHTML(text, true)}
    <div class="row center" style="margin-top:12px"><button class="btn small white" data-act="padundo">↶ Undo</button><button class="btn small white" data-act="padclear">🗑 Clear</button><button class="btn small" data-act="padguide">👁 Guide</button>${hearBtns(text.replace(/[^぀-ヿ]/g, ''), true)}<button class="btn small green" data-act="closemodal">Done ✔</button></div>`);
  PAD = makePad($('#pad'));
}
ACT.padundo = () => PAD && PAD.undo(); ACT.padclear = () => PAD && PAD.clear();
ACT.padguide = () => { const g = $('.ghost'); if (g) g.style.visibility = g.style.visibility === 'hidden' ? 'visible' : 'hidden'; };
ACT.closemodal = () => { closeModal(); sfx('tap'); };

/* ---------- Writing Dojo ---------- */
let W = null;
function startWrite(){
  Snd.wake();
  const pool = [...ADJ, ...VERB, ...NOUN.filter(n => !n.kana.includes(' ')), ...sample(QUIZ_HIRA_EASY, 10).map(k => ({ key:'kana:' + k, id:k, kana:k, ro:toRomaji(k), en:'(kana)', emoji:'🔤', cat:'kana', kanji:null }))];
  const items = [], used = new Set(); let tries = 0;
  const scored = shuffle(pool).map(w => ({ w, s:(ST.seen['write|' + w.key] ? 3 : 0) + strength(w.key) * .6 + Math.random() * 2 })).sort((a, b) => a.s - b.s);
  for (const { w } of scored){ if (items.length >= 5) break; if (used.has(w.key)) continue; used.add(w.key); items.push({ w, key:'write|' + w.key, trace:strength(w.key) < 2 }); }
  W = { items, i:0, ok:0, checked:false, ghost:true };
  go('write', { refresh:drawWrite }); sfx('whoosh'); drawWrite();
}
VIEWS.write = () => { $('#screen').innerHTML = `<div class="ptop"><button class="iconbtn" data-act="quitw" aria-label="Back">✕</button><div class="progress"><i id="pbar"></i></div><div class="score" id="pscore"></div></div><div id="q"></div>`; };
ACT.quitw = () => { if (confirm('Leave Writing Dojo?')) go('home'); };
function writeTarget(w){ return S.kanji !== 'kana' && w.kanji ? w.kanji : w.kana.replace(/ /g, ''); }
function drawWrite(){
  if (view.name !== 'write' || !W) return;
  const it = W.items[W.i], w = it.w, n = W.items.length, target = writeTarget(w);
  if (W.ghostFor !== W.i){ W.ghost = it.trace; W.ghostFor = W.i; markSeen(it.key); }
  $('#pbar').style.width = ((W.i + (W.checked ? 1 : 0)) / n * 100) + '%'; $('#pscore').textContent = `✍️ ${W.i + 1}/${n}`;
  const keep = PAD && W.inkKeep;
  $('#q').innerHTML = `<div class="card qcard"><div class="qlabel">✍️ Write it in Japanese! ${it.trace ? '(trace it)' : '(from memory)'}</div>
      <div class="qbig">${emo(w.emoji)}</div><div class="qline">${lay({ jp:'', ro:w.ro, en:w.en }, ['jp', '!'])}</div>${audioRow(w.kana)}</div>
    <div style="height:12px"></div>${padHTML(target, W.ghost)}
    <div class="buildbtns"><button class="btn small white" data-act="wundo">↶ Undo</button><button class="btn small white" data-act="wclear">🗑 Clear</button><button class="btn small" data-act="wguide">👁 ${W.ghost ? 'Hide' : 'Show'} guide</button>${W.checked ? '' : '<button class="btn green" data-act="wcheck">Check ✔</button>'}</div>
    ${W.checked ? `<div class="fb good" id="fb"><h3>✨ Compare with the answer</h3><div class="answerbox">${jpFmt(w.kana.replace(/ /g, ''), w.kanji && S.kanji !== 'kana' ? w.kanji : null)}</div><div class="row center">${lay({ jp:'', ro:w.ro, en:w.en }, ['jp', '!'])}</div>
      <div class="muted" style="text-align:center;font-weight:800;margin-top:6px">Does yours look the same? Be honest — it helps you learn!</div>
      <div class="row center" style="margin-top:10px"><button class="btn green" data-act="wrate" data-v="1">✅ I got it!</button><button class="btn blue" data-act="wrate" data-v="0">🔁 Need more practice</button></div></div>` : ''}`;
  PAD = makePad($('#pad'));
}
ACT.wundo = () => PAD && PAD.undo(); ACT.wclear = () => PAD && PAD.clear();
ACT.wguide = () => { W.ghost = !W.ghost; const g = $('.ghost'); if (g) g.style.visibility = W.ghost ? 'visible' : 'hidden'; const b = $('[data-act=wguide]'); if (b) b.textContent = `👁 ${W.ghost ? 'Hide' : 'Show'} guide`; };
ACT.wcheck = () => { if (!PAD.ink()){ toast('✏️ Write something first!'); return; } W.checked = true; const g = $('.ghost'); W.ghost = true; sfx('pop'); drawWrite(); const gg = $('.ghost'); if (gg) gg.style.visibility = 'visible'; setTimeout(() => TTS.speak(W.items[W.i].w.kana, .8), 300); };
ACT.wrate = el => {
  const ok = el.dataset.v === '1', it = W.items[W.i]; bump(it.w.key, ok); if (ok){ W.ok++; ST.prof.writes++; sfx('good'); FX.burst(innerWidth / 2, innerHeight / 2, 40, ['⭐','✨']); } else sfx('pop');
  W.checked = false; save();
  if (W.i < W.items.length - 1){ W.i++; drawWrite(); window.scrollTo(0, 0); }
  else { const total = W.items.length, stars = W.ok >= 5 ? 3 : W.ok >= 3 ? 2 : W.ok >= 1 ? 1 : 0; awardRound({ title:'Writing Dojo', game:'write', ok:W.ok, total, xp:W.ok * 12 + 10, best:0, stars, missed:[], again:startWrite }); }
};

/* ---------- Memory Match ---------- */
let MM = null;
function startMemory(){
  Snd.wake();
  const type = pick(['pic','pic','rom','kk']); let pool;
  if (type === 'kk') pool = KANJI_POOL().filter(w => w.kanji); else pool = [...ADJ, ...VERB, ...NOUN.filter(n => !n.kana.includes(' ') && !n.noSubj)];
  let chosen = null;
  for (let t = 0; t < 40; t++){
    const cand = [], emos = new Set(); for (const w of shuffle(pool)){ if (emos.has(w.emoji)) continue; emos.add(w.emoji); cand.push(w); if (cand.length === 6) break; }
    const key = 'memory|' + type + '|' + cand.map(w => w.id).sort().join(','); if (!ST.seen[key] || t === 39){ chosen = { cand, key }; break; }
  }
  markSeen(chosen.key);
  const face = (w, side) => type === 'pic' ? (side ? `<span class="emo" style="font-size:2.4rem">${w.emoji}</span>` : lay(itemOf(w), ['en']))
    : type === 'rom' ? (side ? `<span class="lay"><span class="ro" style="font-size:1.2rem;color:#8a4b00;font-weight:900">${esc(w.ro)}</span></span>` : lay({ jp:jpFmt(w.kana, w.kanji, 'kana'), ro:'', en:'' }, ['en', 'ro', '!']) || `<span class="lay"><span class="jp">${esc(w.kana)}</span></span>`)
    : (side ? `<span class="lay"><span class="jp" style="font-size:1.6em">${esc(w.kanji)}</span></span>` : `<span class="lay"><span class="jp">${esc(w.kana)}</span></span>`);
  const cards = shuffle(chosen.cand.flatMap((w, i) => [{ pair:i, w, side:true, html:face(w, true) }, { pair:i, w, side:false, html:face(w, false) }])).map((c, i) => ({ ...c, id:i }));
  MM = { cards, open:[], done:0, moves:0, lock:false, type };
  go('memory', { refresh:() => {} }); sfx('whoosh');
}
VIEWS.memory = () => {
  const label = { pic:'Match the picture with its word!', rom:'Match the romaji with the Japanese!', kk:'Match the kanji with its kana!' }[MM.type];
  $('#screen').innerHTML = `<div class="ptop"><button class="iconbtn" data-act="quitm" aria-label="Back">✕</button><div class="title" style="flex:1;text-align:center;font-size:1.3rem">🃏 ${label}</div><div class="score" id="mmoves">Moves: 0</div></div>
    <div class="mgrid">${MM.cards.map(c => `<button class="mcard" data-act="flip" data-id="${c.id}" aria-label="Card ${c.id + 1}"><div class="in"><div class="b emo">🦊</div><div class="f">${c.html}</div></div></button>`).join('')}</div>`;
};
ACT.quitm = () => { if (confirm('Leave this game?')) go('home'); };
ACT.flip = el => {
  if (MM.lock) return; const c = MM.cards[+el.dataset.id]; if (el.classList.contains('flip') || el.classList.contains('done')) return;
  el.classList.add('flip'); sfx('flip'); if (!c.side || MM.type === 'kk') TTS.speak(c.w.kana, .85);
  MM.open.push({ c, el }); if (MM.open.length < 2) return;
  MM.moves++; $('#mmoves').textContent = 'Moves: ' + MM.moves; MM.lock = true;
  const [a, b] = MM.open;
  if (a.c.pair === b.c.pair){
    setTimeout(() => { [a, b].forEach(x => x.el.classList.add('done')); sfx('good'); bump(a.c.w.key, true); const r = a.el.getBoundingClientRect(); FX.burst(r.left, r.top, 30, ['⭐']); MM.done++; MM.open = []; MM.lock = false; if (MM.done === 6) endMemory(); }, 600);
  } else { bump(a.c.w.key, false); bump(b.c.w.key, false); setTimeout(() => { [a, b].forEach(x => x.el.classList.remove('flip')); MM.open = []; MM.lock = false; sfx('pop'); }, 1000); }
};
function endMemory(){
  const m = MM.moves, stars = m <= 8 ? 3 : m <= 12 ? 2 : 1; ST.prof.bestMemory = ST.prof.bestMemory ? Math.min(ST.prof.bestMemory, m) : m;
  setTimeout(() => awardRound({ title:'Memory Match', game:'memory', emoji:'🃏', ok:6, total:6, xp:30 + stars * 10, best:0, stars, missed:[], again:startMemory, extra:`🃏 ${m} moves` }), 900);
}

/* ---------- Sound Lab (pronunciation) ---------- */
VIEWS.pron = () => {
  const hl = (k, h) => h ? esc(k).replace(esc(h), `<mark>${esc(h)}</mark>`) : esc(k);
  const lesson = (L, i) => `<div class="card lesson"><h3><span class="emo">${L.emoji}</span> ${i + 1}. ${esc(L.title)}</h3><div style="font-weight:700;margin-top:6px">${esc(L.kid)}</div><div class="tip">💡 ${esc(L.tip)}</div>
    <div class="exs">${L.ex.map(([k, r, en, h]) => `<div class="ex"><div class="lay"><span class="jp" style="font-size:1.8em">${hl(k, h)}</span>${S.showRo ? `<span class="ro">${esc(r)}</span>` : ''}${S.showEn && en ? `<span class="en">${esc(en)}</span>` : ''}</div>
      ${L.beat ? `<div class="beats" data-beats="${esc(k)}">${moraSplit(k).map(b => `<div class="beat">${esc(b)}</div>`).join('')}</div>` : ''}
      <div class="row center" style="gap:6px"><button class="say mini" data-act="${L.beat ? 'beatplay' : 'hear'}" data-t="${esc(k.replace(/ → .*/, ''))}">🔊</button><button class="say slow mini" data-act="${L.beat ? 'beatplay' : 'hear'}" data-t="${esc(k)}" data-slow="1">🐢</button>${recBtns(k)}</div></div>`).join('')}</div></div>`;
  $('#screen').innerHTML = `<div class="row" style="justify-content:space-between"><button class="btn small white" data-act="home">← Home</button><div class="title">🎤 Sound Lab</div><button class="btn small blue" data-act="game" data-id="pron">🎮 Quiz me</button></div>
    <p class="sub">Pronunciation rules explained simply. Listen 🔊, say it 🎤, then compare ⇄ — your recording stays on your device!</p>
    ${Rec.supported() ? '' : '<div class="banner">🎤 Recording is not available in this browser, but you can still listen and practice out loud!</div>'}
    ${LESSONS.map(lesson).join('')}`;
  view.refresh = () => VIEWS.pron(view);
};
ACT.beatplay = async el => {
  const t = el.dataset.t, slow = !!el.dataset.slow, boxes = $$('.beat', el.closest('.ex')); sfx('tap');
  TTS.speak(t, slow ? .5 : .75);
  for (let i = 0; i < boxes.length; i++){ boxes.forEach(b => b.classList.remove('on')); boxes[i].classList.add('on'); await sleep(slow ? 700 : 420); }
  boxes.forEach(b => b.classList.remove('on'));
};

/* ---------- Trophies ---------- */
VIEWS.trophies = () => {
  const p = ST.prof, words = [...ADJ, ...VERB, ...NOUN].filter(w => strength(w.key) >= 3);
  $('#screen').innerHTML = `<div class="row" style="justify-content:space-between"><button class="btn small white" data-act="home">← Home</button><div class="title">🏆 Trophies</div><span></span></div>
    <div class="statrow" style="margin-top:12px"><div class="stat">⭐ ${p.stars} stars</div><div class="stat">🎮 ${p.rounds} rounds</div><div class="stat">💯 ${p.perfects} perfect</div><div class="stat">🔥 ${p.streak}-day streak</div><div class="stat">📚 ${mastered()} words mastered</div></div>
    <div class="grid g4" style="grid-template-columns:repeat(auto-fill,minmax(150px,1fr))">${BADGES.map(b => `<div class="badge ${ST.badges[b[0]] ? '' : 'locked'}"><span class="emo">${b[1]}</span><b>${esc(b[2])}</b><span>${esc(b[3])}</span></div>`).join('')}</div>
    <div class="section">🎴 Sticker Book <small>master a word to collect its sticker</small></div>
    <div class="row" style="gap:8px">${[...ADJ, ...VERB, ...NOUN].map(w => `<span class="emo" title="${esc(w.kana)}" style="font-size:2.2rem;${strength(w.key) >= 3 ? '' : 'filter:grayscale(1) opacity(.25)'}">${w.emoji}</span>`).join('')}</div>`;
};

/* ---------- Settings ---------- */
function openSettings(){
  const st = TTS.status(), stTxt = { ok:`✅ Japanese voice found: <b>${esc(TTS.voice ? TTS.voice.name : '')}</b>`, missing:'⚠️ No Japanese voice on this device. Try Chrome, Edge or Safari, or add a Japanese voice in your system settings.', none:'⚠️ This browser cannot speak. Try Chrome, Edge or Safari.', unknown:'⏳ Looking for voices…' }[st];
  const sw = (k, t, d) => `<div class="setrow"><div><b>${t}</b><small>${d}</small></div><button class="sw ${S[k] ? 'on' : ''}" data-act="set" data-k="${k}" role="switch" aria-checked="${S[k]}" aria-label="${t}"></button></div>`;
  openModal(`<h2>⚙️ Settings</h2>
    <div class="setrow"><div><b>Your name</b><small>Shown on the home screen (stays on this device)</small></div><input type="text" id="nm" maxlength="14" value="${esc(S.name)}" placeholder="friend" data-act="name"></div>
    <div class="section" style="margin:10px 0 0;font-size:1.05rem">👀 What to show</div>
    ${sw('showJp', 'あ Japanese letters', 'Hiragana / katakana / kanji')}${sw('showRo', 'Aa Romaji', 'Japanese sounds in English letters')}${sw('showEn', 'EN English', 'English meanings')}
    <div class="setrow"><div><b>Kanji</b><small>How to show words that have kanji</small></div><div class="seg">${[['kana','Kana only'],['ruby','Kanji + helpers'],['kanji','Kanji only']].map(([k, l]) => `<button class="${S.kanji === k ? 'on' : ''}" data-act="kanji" data-k="${k}">${l}</button>`).join('')}</div></div>
    <div class="section" style="margin:10px 0 0;font-size:1.05rem">🔊 Sound</div>
    ${sw('sfx', 'Sound effects', 'Dings, pops and fanfares')}${sw('music', 'Music', 'Gentle background music')}${sw('auto', 'Auto-play voice', 'Say words and sentences automatically')}
    <div class="setrow"><div><b>Voice speed</b><small id="ratev">${S.rate.toFixed(2)}×</small></div><input type="range" min=".5" max="1.1" step=".05" value="${S.rate}" data-act="rate"></div>
    <div class="setrow"><div><b>Japanese voice</b><small>${stTxt}</small></div>${TTS.ja.length > 1 ? `<select data-act="voice">${TTS.ja.map(v => `<option ${TTS.voice && v.name === TTS.voice.name ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}</select>` : ''}</div>
    <div class="row center" style="margin-top:10px"><button class="btn small" data-act="testvoice">🔊 Test voice</button><button class="btn small coral" data-act="reset">🗑 Reset progress</button><button class="btn small green" data-act="closemodal">Done ✔</button></div>`);
}
ACT.settings = openSettings;
ACT.set = el => { const k = el.dataset.k; if (['showJp','showRo','showEn'].includes(k) && S[k] && [S.showJp, S.showRo, S.showEn].filter(Boolean).length === 1){ toast('Keep at least one on! 👀'); return; } S[k] = !S[k]; save(); if (k === 'music') Snd.music(); el.classList.toggle('on', S[k]); el.setAttribute('aria-checked', S[k]); sfx('tap'); renderTop(); if (view.refresh && k.startsWith('show')) view.refresh(); };
ACT.kanji = el => { S.kanji = el.dataset.k; save(); sfx('tap'); $$('.seg button').forEach(b => b.classList.toggle('on', b.dataset.k === S.kanji)); if (view.refresh) view.refresh(); };
ACT.testvoice = () => TTS.speak('こんにちは。にほんごを べんきょう しましょう。');
ACT.reset = () => { if (confirm('Erase ALL stars, levels and trophies on this device?')){ try { localStorage.removeItem('nihongo-quest-v1'); } catch (e) {} location.reload(); } };
document.addEventListener('input', e => {
  const el = e.target;
  if (el.dataset && el.dataset.act === 'rate'){ S.rate = +el.value; $('#ratev').textContent = S.rate.toFixed(2) + '×'; save(); }
  if (el.dataset && el.dataset.act === 'name'){ S.name = el.value.slice(0, 14); save(); }
});
document.addEventListener('change', e => { const el = e.target; if (el.dataset && el.dataset.act === 'voice'){ S.voice = el.value; TTS.choose(); save(); TTS.speak('こんにちは'); } });
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });

/* ---------- boot ---------- */
FX.init(); renderTop(); go('home');
setTimeout(() => { if (view.name === 'home') go('home'); }, 1200); // re-check voices after they load

'use strict';
/* =====================================================================
   UI: router, top bar, home, game engine (choice + tile-building), results
   ===================================================================== */
const ACT = {};              // click actions:  data-act="name"
const VIEWS = {};            // screens
let view = { name:'home' };  // current screen
let G = null;                // current round

const PRAISE = ['せいかい！ Correct!','すごい！ Awesome!','やったね！ You did it!','かんぺき！ Perfect!','いいね！ Nice!','さすが！ Wow!','よくできました！ Well done!'];
const OOPS = ['おしい！ So close!','だいじょうぶ！ You will get it next time!','もういちど！ Try again soon!','がんばって！ Keep going!'];
const TIPS = [
  ['がんばって！','ganbatte','Do your best!'], ['すごい！','sugoi','Amazing!'], ['もういっかい！','mō ikkai','One more time!'], ['やったね！','yatta ne','You did it!'],
  ['いっしょに べんきょうしよう！','issho ni benkyō shiyō','Let’s study together!'], ['たのしいね！','tanoshii ne','This is fun!']
];
const FACTS = [
  'The SUBJECT is who or what the sentence is about. In Japanese, は goes right after it!', 'WAS = かった and WASN’T = くなかった. Only いい is sneaky: it becomes よ!',
  'Say です like “dess” — whisper the u!', 'Little っ is a silent beat. かた → かった. Feel the tiny pause!', 'たくさん = a lot, すこし = a little. They never change!',
  'は says “wa” and を says “o” when they are helper words.', 'きれい looks like an い-word but it is Team な!'
];

/* ---------- router ---------- */
function go(name, p = {}){
  TTS.stop(); closeModal(); view = { name, ...p };
  $('#screen').innerHTML = ''; renderTop(); (VIEWS[name] || VIEWS.home)(view); window.scrollTo(0, 0);
}
function refresh(){ renderTop(); if (view.refresh) view.refresh(); else go(view.name, view); }

/* ---------- top bar ---------- */
function renderTop(){
  const lvl = levelOf(ST.prof.xp), lo = levelStart(lvl), hi = levelStart(lvl + 1), pct = Math.round((ST.prof.xp - lo) / (hi - lo) * 100);
  const tog = (k, key, label, title) => { const [a, ...r] = label.split(' '); return `<button class="chip tog ${S[key] ? 'on' : 'off'}" data-act="layer" data-k="${key}" aria-pressed="${S[key]}" title="${title}" aria-label="${title}"><b>${a}</b><span class="lbl">${r.join(' ')}</span></button>`; };
  $('#top').innerHTML = `
    <button class="brand" data-act="home" aria-label="Home"><span class="fox">🦊</span><span style="text-align:left">Nihongo Quest<small>にほんご クエスト</small></span></button>
    <div class="chips">
      <span class="chip lvl" title="${esc(levelName(lvl))}">Lv ${lvl}</span><div class="xpbar" title="${ST.prof.xp} XP"><i style="width:${pct}%"></i></div>
      <span class="chip fire" title="Days in a row">🔥 ${ST.prof.streak}</span><span class="chip" title="Stars collected">⭐ ${ST.prof.stars}</span>
    </div>
    <div class="chips" role="group" aria-label="Show or hide">
      ${tog('layer', 'showJp', 'あ Japanese', 'Show / hide Japanese letters')}${tog('layer', 'showRo', 'Aa Romaji', 'Show / hide romaji (English letters for Japanese sounds)')}${tog('layer', 'showEn', 'EN English', 'Show / hide English')}
      <button class="iconbtn" data-act="music" aria-label="Music" title="Music on/off">${S.music ? '🎵' : '🔇'}</button>
      <button class="iconbtn" data-act="settings" aria-label="Settings" title="Settings">⚙️</button>
    </div>`;
}
ACT.home = () => go('home');
ACT.layer = el => {
  const k = el.dataset.k, on = [S.showJp, S.showRo, S.showEn].filter(Boolean).length;
  if (S[k] && on === 1){ toast('Keep at least one on! 👀'); return; }
  S[k] = !S[k]; save(); sfx('tap'); refresh();
};
ACT.music = () => { S.music = !S.music; save(); Snd.music(); renderTop(); if (S.music) sfx('pop'); };

/* ---------- home ---------- */
function mastered(){ return Object.values(ST.mastery).filter(m => m.s >= 3).length; }
VIEWS.home = () => {
  const lvl = levelOf(ST.prof.xp), tip = pick(TIPS), name = S.name ? esc(S.name) : 'friend';
  const voiceMsg = TTS.status() === 'missing' || TTS.status() === 'none';
  const gcard = g => `<button class="gcard ${g.star ? 'star' : ''}" style="--gc:${g.color}" data-act="game" data-id="${g.id}"><span class="ge emo">${g.emoji}</span><b>${g.name}</b><span>${g.tag}</span>${g.star ? '<i class="new">⭐ SUBJECTS</i>' : ''}</button>`;
  $('#screen').innerHTML = `
    ${voiceMsg ? `<div class="banner">🔇 This browser has no Japanese voice yet. Try Chrome, Edge or Safari (or add a Japanese voice in your device settings). Everything else still works!</div>` : ''}
    <div class="card hero">
      <div class="mascot" data-act="mascot" role="button" aria-label="Tap the fox">🦊</div>
      <div class="grow"><div class="bubble" id="bubble"><div class="title" style="font-size:1.3rem">${tip[0]}</div><div class="muted" style="font-weight:800">${tip[1]} = ${tip[2]}</div></div>
        <div class="row" style="margin-top:10px"><span class="chip lvl">Level ${lvl} · ${esc(levelName(lvl))}</span><span class="chip">📚 ${mastered()} words mastered</span></div>
        <div class="sub" style="margin-top:8px">Hi ${name}! ${esc(pick(FACTS))}</div></div>
    </div>
    <div style="height:14px"></div>
    <button class="cta" data-act="quest"><div><b>▶ Today’s Quest</b><span>10 mixed challenges — brand-new questions every time!</span></div><div class="play emo">🗺️</div></button>

    <div class="section">⭐ Subject Power <small>sentences are built around the SUBJECT</small></div>
    <div class="grid gcards">${GAMES.filter(g => g.star).map(gcard).join('')}
      <div class="card" style="grid-column:span 2"><b>Parts of a sentence</b><div class="legend"><span class="lg r-subj">🔵 SUBJECT (who/what)</span><span class="lg r-part">🟡 は marker</span><span class="lg r-adj">🟢 describing word / action</span><span class="lg r-end">⚪ です ending</span><span class="lg r-amt">🩷 how much</span></div>
      <div class="muted" style="margin-top:6px;font-weight:700">ぞう <b>は</b> おおきい <b>です</b> = The elephant is big. Look for the colors in every sentence!</div></div></div>

    <div class="section">🎮 More Games <small>new questions every round</small></div>
    <div class="grid gcards">${GAMES.filter(g => !g.star).map(gcard).join('')}</div>

    <div class="section">📖 Learn & Practice</div>
    <div class="grid gcards">
      <button class="gcard" style="--gc:#fff3c4" data-act="book"><span class="ge emo">📚</span><b>Word Book</b><span>Hear every word, see all forms, record yourself</span></button>
      <button class="gcard" style="--gc:#ffe0ef" data-act="kanalab"><span class="ge emo">🔤</span><b>Kana Lab</b><span>Hiragana & katakana charts with sound</span></button>
      <button class="gcard" style="--gc:#d4f5ff" data-act="pron"><span class="ge emo">🎤</span><b>Sound Lab</b><span>Pronunciation rules, beats & tricky sounds</span></button>
      <button class="gcard" style="--gc:#ffe9a8" data-act="trophies"><span class="ge emo">🏆</span><b>Trophies</b><span>${Object.keys(ST.badges).length}/${BADGES.length} earned</span></button>
    </div>
    <p class="muted" style="text-align:center;margin-top:26px;font-size:.85rem;font-weight:700">Your progress is saved on this device only. 🔒 No accounts, no tracking.</p>`;
};
ACT.mascot = () => {
  const t = pick(TIPS); sfx('pop'); $('#bubble').innerHTML = `<div class="title" style="font-size:1.3rem">${t[0]}</div><div class="muted" style="font-weight:800">${t[1]} = ${t[2]}</div>`; say(t[0]);
  const r = $('.mascot').getBoundingClientRect(); FX.burst(r.left + r.width / 2, r.top + r.height / 2, 24, ['⭐','🌸']);
};
ACT.quest = () => startQuest();
ACT.game = el => startGame(el.dataset.id);
ACT.book = () => go('book'); ACT.kanalab = () => go('kanalab'); ACT.pron = () => go('pron'); ACT.trophies = () => go('trophies');

/* ---------- starting a round ---------- */
function startGame(id){
  Snd.wake(); const g = gameById(id);
  if (id === 'memory') return startMemory();
  if (id === 'write') return startWrite();
  if (g.voice && !TTS.can()) toast('🔇 This game needs a Japanese voice. Try Chrome, Edge or Safari!', 3600);
  begin({ title:g.name, emoji:g.emoji, game:id, qs:buildRound(g.gen, 10), again:() => startGame(id) });
}
function startQuest(){ Snd.wake(); begin({ title:'Today’s Quest', emoji:'🗺️', game:'quest', qs:buildQuest(10), again:startQuest }); }
function begin(o){
  G = { ...o, i:0, score:0, combo:0, best:0, xp:0, missed:[], results:[], answered:false, picked:null, tries:0, b:{ placed:[], bad:[] }, lvl0:levelOf(ST.prof.xp) };
  sfx('whoosh'); go('play', { refresh:drawQ }); showQ();
}
VIEWS.play = () => {
  $('#screen').innerHTML = `<div class="ptop"><button class="iconbtn" data-act="quit" aria-label="Back">✕</button><div class="progress"><i id="pbar"></i></div><div class="score" id="pscore"></div><div class="combo" id="pcombo"></div></div><div id="q"></div>`;
};
ACT.quit = () => { if (confirm('Leave this round?')){ go('home'); } };
function showQ(){
  const q = G.qs[G.i]; markSeen(q.key); G.answered = false; G.picked = null; G.tries = 0; G.b = { placed:[], bad:[] }; G.hint = '';
  drawQ(); if (S.auto && q.speak) setTimeout(() => { if (G && G.qs[G.i] === q) say(q.speak); }, 350);
}
const audioRow = (t, rec) => t ? `<div class="audiorow"><button class="say" data-act="hear" data-t="${esc(t)}" aria-label="Listen">🔊 Listen</button><button class="say slow" data-act="hear" data-t="${esc(t)}" data-slow="1" aria-label="Listen slowly">🐢 Slow</button></div>` : '';
function drawQ(){
  if (!G || view.name !== 'play') return;
  const q = G.qs[G.i], n = G.qs.length;
  $('#pbar').style.width = ((G.i + (G.answered ? 1 : 0)) / n * 100) + '%';
  $('#pscore').textContent = `⭐ ${G.score}/${n}`; $('#pcombo').textContent = G.combo >= 2 ? `🔥 x${G.combo}` : '';
  let html = `<div class="card qcard"><div class="qlabel">${val(q.label)}</div><div class="qbig ${q.bigCls || ''}">${val(q.big)}</div><div class="qline">${val(q.line) || ''}</div>${audioRow(q.hearBtn)}</div>`;
  html += q.kind === 'choice' ? choicesHTML(q) : buildHTML(q);
  if (G.answered) html += fbHTML(q);
  $('#q').innerHTML = html;
  if (G.answered){ const fb = $('#fb'); if (fb) setTimeout(() => fb.scrollIntoView({ block:'nearest', behavior:'smooth' }), 80); }
}
function choicesHTML(q){
  return `<div class="choices c${q.cols || 2} ${q.skin === 'bubbles' ? 'bubbles' : ''} ${G.answered ? 'locked' : ''}">` + q.choices.map((c, i) => {
    let cls = c.cls || '';
    if (G.answered){ if (i === q.answer) cls += ' good'; else if (i === G.picked) cls += ' bad'; else cls += ' dim'; }
    return `<button class="choice ${cls}" data-act="pick" data-i="${i}"><span class="k">${i + 1}</span>${val(c.html)}</button>`;
  }).join('') + `</div>`;
}
ACT.pick = el => {
  if (G.answered) return; const q = G.qs[G.i], i = +el.dataset.i; G.picked = i; finishQ(i === q.answer, true);
};

/* ----- tile building ----- */
function tileInner(q, t){
  const ro = S.showRo ? `<small>${esc(t.ro || toRomaji(t.k))}</small>` : '';
  if (q.tileMode === 'kana') return `<span>${esc(t.k)}</span>${/^[っッー]$/.test(t.k) ? '' : ro}`;
  return `<span>${t.html || jpFmt(t.k, t.kj)}</span>${ro}`;
}
function tileBtn(q, t, where){
  const bad = G.b.bad.includes(t.id) ? ' wrong' : '', ok = G.answered && G.ok ? ' ok' : '';
  return `<button class="tile r-${t.role || 'misc'}${bad}${ok}" data-act="${where === 'slot' ? 'unplace' : 'place'}" data-id="${t.id}">${tileInner(q, t)}</button>`;
}
function buildHTML(q){
  const placed = G.b.placed, byId = id => q.tiles.find(t => t.id === id);
  const slots = placed.length ? placed.map(id => tileBtn(q, byId(id), 'slot')).join('') : `<span class="muted" style="font-weight:800">Tap the tiles in the right order ⬇</span>`;
  const bank = q.tiles.filter(t => !placed.includes(t.id)).map(t => tileBtn(q, t, 'bank')).join('');
  return `<div class="slots ${G.answered && G.ok ? 'ok' : ''}">${slots}</div><div class="hintline">${G.hint || ''}</div><div class="bank ${G.answered ? 'locked' : ''}">${G.answered ? '' : bank}</div>
    ${G.answered ? '' : `<div class="buildbtns"><button class="btn white small" data-act="clear">↺ Start over</button><button class="btn green" data-act="check" ${placed.length ? '' : 'disabled'}>Check ✔</button></div>`}`;
}
ACT.place = el => {
  if (G.answered) return; const q = G.qs[G.i], t = q.tiles.find(t => t.id === +el.dataset.id); G.b.placed.push(t.id); G.b.bad = []; G.hint = '';
  sfx('tap'); if (S.auto && !/^[っッー]$/.test(t.say || t.k) && q.tileMode === 'kana') TTS.speak(t.say || t.k, .9); drawQ();
};
ACT.unplace = el => { if (G.answered) return; G.b.placed = G.b.placed.filter(id => id !== +el.dataset.id); G.b.bad = []; G.hint = ''; sfx('tap'); drawQ(); };
ACT.clear = () => { G.b = { placed:[], bad:[] }; G.hint = ''; sfx('tap'); drawQ(); };
ACT.check = () => {
  if (G.answered) return; const q = G.qs[G.i], texts = G.b.placed.map(id => q.tiles.find(t => t.id === id).k);
  if (q.solutions.some(s => s.length === texts.length && s.every((x, i) => x === texts[i]))){ finishQ(true, G.tries === 0); return; }
  G.tries++; sfx('bad');
  if (G.tries >= 2){ finishQ(false); return; }
  // show which tiles are in the wrong place (compared with the closest answer)
  const best = q.solutions.map(s => ({ s, score:texts.filter((x, i) => s[i] === x).length })).sort((a, b) => b.score - a.score)[0].s;
  G.b.bad = G.b.placed.filter((id, i) => q.tiles.find(t => t.id === id).k !== best[i]);
  G.hint = texts.length < best.length ? '🤔 Almost! You need more tiles.' : '🤔 Not quite — the red tiles are in the wrong spot. Try again!'; drawQ();
};

/* ----- feedback ----- */
function fbHTML(q){
  const last = G.i === G.qs.length - 1, ok = G.ok;
  const head = ok ? pick(PRAISE) + (G.combo >= 3 ? `  🔥 x${G.combo}` : '') : pick(OOPS);
  return `<div class="fb ${ok ? 'good' : 'bad'}" id="fb"><h3>${ok ? '✅' : '💡'} ${head}</h3>${val(q.fb) || ''}
    ${audioRow(q.sayAfter)}
    <div class="nextrow"><button class="btn ${ok ? 'green' : 'blue'}" data-act="next">${last ? 'Finish 🏁' : 'Next ➜'}</button></div></div>`;
}
ACT.hear = el => { sfx('tap'); TTS.speak(el.dataset.t, el.dataset.slow ? 0.5 : undefined); if (!TTS.can()) toast('🔇 No Japanese voice found on this device.'); };
function finishQ(ok, first = true){
  const q = G.qs[G.i]; G.answered = true; G.ok = ok; G.hint = '';
  (q.words || []).forEach(w => bump(w, ok)); G.results.push({ q, ok });
  const before = G.xp;
  if (ok){
    G.score++; G.combo++; G.best = Math.max(G.best, G.combo); G.xp += (first ? 10 : 5) + Math.min(10, (G.combo - 1) * 2);
    ST.prof.correct[q.game] = (ST.prof.correct[q.game] || 0) + 1; sfx('good', G.combo); if (G.combo >= 3) setTimeout(() => sfx('combo', G.combo), 330);
    const ch = $('.choice.good') || $('.slots') || $('.qcard'); const r = ch && ch.getBoundingClientRect ? ch.getBoundingClientRect() : { left:innerWidth / 2, top:200, width:0, height:0 };
    FX.burst(r.left + r.width / 2, r.top + r.height / 2, 28 + Math.min(G.combo, 8) * 4, ['⭐','✨','🌸']);
  } else { G.combo = 0; G.missed.push(q); sfx('bad'); }
  save(); drawQ();
  if (S.auto && q.sayAfter) setTimeout(() => { if (G && G.qs[G.i] === q && G.answered) TTS.speak(q.sayAfter, .8); }, ok ? 700 : 900);
}
ACT.next = () => {
  if (!G || !G.answered) return; TTS.stop(); sfx('tap');
  if (G.i < G.qs.length - 1){ G.i++; showQ(); window.scrollTo(0, 0); } else finishRound();
};

/* ---------- progress, streak, badges ---------- */
const BADGES = [
  ['first','🌱','First Steps','Finish your first round',p => p.rounds >= 1], ['perfect','💯','Perfect Round','Get every answer right',p => p.perfects >= 1],
  ['combo5','🔥','Combo x5','5 right in a row',p => p.bestCombo >= 5], ['combo10','⚡','Unstoppable','10 right in a row',p => p.bestCombo >= 10],
  ['streak3','📅','3-Day Streak','Play 3 days in a row',p => p.streak >= 3], ['streak7','🏅','7-Day Streak','Play 7 days in a row',p => p.streak >= 7],
  ['rounds10','🎮','10 Rounds','Finish 10 rounds',p => p.rounds >= 10], ['rounds30','🏆','30 Rounds','Finish 30 rounds',p => p.rounds >= 30],
  ['sentence','🚂','Train Conductor','Build 15 sentences',p => (p.correct.sentence || 0) >= 15], ['subject','🔦','Subject Star','20 right in Subject Spotlight',p => (p.correct.subject || 0) >= 20],
  ['past','⏪','Past-Tense Pro','20 right in Time Machine',p => (p.correct.past || 0) >= 20], ['amount','🍪','Cookie Counter','15 right in Takusan or Sukoshi',p => (p.correct.amount || 0) >= 15],
  ['verb','🏃','Verb Hero','20 right in Verb Dash',p => (p.correct.verb || 0) >= 20], ['kana','🔤','Kana Master','30 right in Kana Quiz',p => (p.correct.kanaquiz || 0) >= 30],
  ['kanji','🈶','Kanji Explorer','15 right in Kanji Quest',p => (p.correct.kanji || 0) >= 15], ['write','✍️','Brush Master','Finish 10 writing words',p => p.writes >= 10],
  ['voice','🎤','Great Speaker','Record yourself 5 times',p => p.recs >= 5], ['memory','🃏','Memory Champion','Win Memory Match in 10 moves or fewer',p => p.bestMemory > 0 && p.bestMemory <= 10],
  ['words10','📚','10 Words Mastered','Master 10 words',() => mastered() >= 10], ['words40','🎓','40 Words Mastered','Master 40 words',() => mastered() >= 40]
];
function touchDay(){
  const p = ST.prof, t = today(); if (p.last === t) return;
  const y = new Date(); y.setDate(y.getDate() - 1); const ys = y.getFullYear() + '-' + String(y.getMonth() + 1).padStart(2, '0') + '-' + String(y.getDate()).padStart(2, '0');
  p.streak = p.last === ys ? p.streak + 1 : 1; p.last = t;
}
function checkBadges(){
  const got = []; BADGES.forEach(b => { if (!ST.badges[b[0]] && b[4](ST.prof)){ ST.badges[b[0]] = Date.now(); got.push(b); } }); return got;
}
function awardRound({ title, game, ok, total, xp, best, stars, missed, again, extra }){
  const p = ST.prof; p.xp += xp; p.stars += stars; p.rounds++; if (ok === total) p.perfects++; p.bestCombo = Math.max(p.bestCombo, best || 0); p.played[game] = (p.played[game] || 0) + 1; touchDay();
  const lvl0 = levelOf(p.xp - xp), lvl1 = levelOf(p.xp), badges = checkBadges(); save();
  go('results', { r:{ title, game, ok, total, xp, best, stars, missed, again, extra, levelUp:lvl1 > lvl0 ? lvl1 : 0, badges } });
}
function finishRound(){
  const total = G.qs.length, ok = G.score, stars = ok >= total * .9 ? 3 : ok >= total * .7 ? 2 : ok >= total * .4 ? 1 : 0, xp = G.xp + stars * 10 + (ok === total ? 20 : 0);
  awardRound({ title:G.title, game:G.game, ok, total, xp, best:G.best, stars, missed:G.missed, again:G.again });
}
VIEWS.results = ({ r }) => {
  const msgs = ['Keep practicing — every try makes you stronger! 💪','Nice work! You are getting it! 🌟','Great job! Almost perfect! 🎉','PERFECT! You are a Japanese superstar! 🏆'];
  $('#screen').innerHTML = `<div class="card res"><div class="title">${r.emoji || ''} ${esc(r.title)} complete!</div>
    <div class="stars" id="stars">${[0,1,2].map(i => `<span class="s emo">⭐</span>`).join('')}</div>
    <div class="bigscore">${r.ok} / ${r.total}</div>
    <div class="statrow"><div class="stat">✨ +${r.xp} XP</div>${r.best ? `<div class="stat">🔥 Best combo x${r.best}</div>` : ''}${r.extra ? `<div class="stat">${r.extra}</div>` : ''}</div>
    <div class="bubble" style="display:inline-block;margin:6px 0 4px"><b>${msgs[r.stars]}</b></div>
    ${r.levelUp ? `<div class="card" style="background:var(--sun);margin:12px auto;max-width:420px"><div class="title">🎊 LEVEL UP! 🎊</div><div style="font-weight:900">Level ${r.levelUp} · ${esc(levelName(r.levelUp))}</div></div>` : ''}
    ${r.badges.length ? `<div class="row center" style="margin:10px 0">${r.badges.map(b => `<div class="badge"><span class="emo">${b[1]}</span><b>New trophy!</b><span>${esc(b[2])}</span></div>`).join('')}</div>` : ''}
    <div class="row center" style="margin-top:12px"><button class="btn big green" data-act="again">▶ Play again <span style="font-size:.8rem;font-weight:800">(new questions!)</span></button><button class="btn big white" data-act="home">🏠 Home</button></div>
    ${r.missed && r.missed.length ? `<div class="section" style="justify-content:center">🔁 Let’s review these</div><div class="review">${r.missed.map(q => `<div class="revitem"><div class="grow">${val(q.fb) || ''}</div>${q.sayAfter ? `<button class="say" data-act="hear" data-t="${esc(q.sayAfter)}">🔊</button>` : ''}</div>`).join('')}</div>` : ''}
  </div>`;
  const starEls = $$('#stars .s'); sfx(r.stars >= 2 ? 'win' : 'pop');
  for (let i = 0; i < r.stars; i++) setTimeout(() => { starEls[i].classList.add('on'); sfx('star', i); }, 500 + i * 450);
  if (r.stars >= 2) setTimeout(() => FX.rain(['⭐','🎉','🌸','🍪']), 600);
  if (r.badges.length) setTimeout(() => sfx('badge'), 1700);
  if (r.levelUp) setTimeout(() => { sfx('win'); FX.burst(innerWidth / 2, 200, 90, ['🎊','⭐']); }, 1200);
  window.__again = r.again;
};
ACT.again = () => { if (window.__again) window.__again(); };

/* ---------- global events ---------- */
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el) return; Snd.wake();
  const fn = ACT[el.dataset.act]; if (fn){ e.preventDefault(); fn(el, e); }
});
document.addEventListener('pointerdown', () => Snd.wake(), { once:true });
document.addEventListener('keydown', e => {
  if ($('#modal').classList.contains('on')){ if (e.key === 'Escape') closeModal(); return; }
  if (view.name !== 'play' || !G || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
  const q = G.qs[G.i];
  if (G.answered){ if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight'){ e.preventDefault(); ACT.next(); } return; }
  if (q.kind === 'choice' && /^[1-4]$/.test(e.key) && q.choices[+e.key - 1]){ ACT.pick({ dataset:{ i:+e.key - 1 } }); }
  if (q.kind === 'build' && e.key === 'Enter' && G.b.placed.length) ACT.check();
});

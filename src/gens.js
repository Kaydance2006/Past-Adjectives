'use strict';
/* =====================================================================
   QUESTION GENERATORS — every game makes brand-new questions each time
   Question fields (strings or functions so they can redraw when the
   Japanese / Romaji / English switches change):
     key, game, kind:'choice'|'build', label, big, bigCls, line, speak,
     choices:[{html,cls}], answer, fb(), sayAfter, words:[], cols, skin
   ===================================================================== */
const val = x => typeof x === 'function' ? x() : x;
const ROLE_NAME = { subj:'subject', part:'marker', adj:'describing word', end:'ending', amt:'how much', verb:'action', obj:'thing', time:'when', misc:'' };
const SUBJ_OK = () => SUBJECTS.filter(n => !n.noSubj);
const NOT_TIME = () => SUBJECTS.filter(n => !n.t && !n.noSubj);

function mkChoice(base, correct, wrongs){
  const arr = shuffle([{ ...correct, ok:true }, ...wrongs.map(w => ({ ...w, ok:false }))]);
  return { kind:'choice', cols:2, ...base, choices:arr, answer:arr.findIndex(c => c.ok) };
}
function distract(w, pool, n = 3){
  const bad = new Set([w.id, ...(w.clash || [])]), emos = new Set([w.emoji]), out = [];
  for (const x of shuffle(pool)){
    if (bad.has(x.id) || emos.has(x.emoji)) continue; emos.add(x.emoji); out.push(x); if (out.length >= n) break;
  }
  return out;
}
const poolOf = cat => cat === 'adj' ? ADJ : cat === 'verb' ? VERB : NOUN;
const wordChoice = (w, ex = ['en']) => ({ html: () => lay(itemOf(w), ex) });
const picChoice = w => ({ html: () => emo(w.emoji), cls: 'em' });
const fbWord = w => () => `<div class="ans">${emo(w.emoji)} ${lay(itemOf(w), [], 'sm')}</div>`;
const chipsOf = ts => `<div class="row" style="gap:6px;margin:6px 0">${ts.map(t => `<span class="tag r-${t.role}">${jpFmt(t.k, t.kj)}${ROLE_NAME[t.role] ? `<small style="font-weight:700"> · ${ROLE_NAME[t.role]}</small>` : ''}</span>`).join('')}</div>`;
const fbSent = (ts, en, why, chips = true) => () => `<div class="ans">${sentHTML(ts)}</div>${S.showEn && en ? `<div class="muted" style="font-weight:800">${esc(en)}</div>` : ''}${chips ? chipsOf(ts) : ''}${why ? `<div class="why">${why}</div>` : ''}`;

/* ---------- Picture Pop: picture -> pick the word ---------- */
// 'form' variant: verbs show polite ます-form, describing words show the です-form (same form on every choice)
function formOf(w, variant){
  if (variant === 'form' && w.cat === 'verb') return verbTokens(w, 'masu');
  if (variant === 'form' && w.cat === 'adj') return adjTokens(w, 'is');
  return null;
}
const formChoice = (w, ex = ['en'], ts) => ts ? { html: () => lay({ jp: tokHTML(ts), ro: roSp(tokKana(ts)), en: w.en }, ex) } : wordChoice(w, ex);
function genPicture(){
  const cat = pick(['adj','adj','verb','verb','noun','noun']), pool = poolOf(cat), w = pick(pool), variant = cat !== 'noun' && Math.random() < .4 ? 'form' : 'base';
  const ds = distract(w, pool), ts = formOf(w, variant);
  return mkChoice({ key:'picture|' + w.key + '|' + variant, game:'picture', label: variant === 'form' ? (cat === 'verb' ? 'Which polite verb matches the picture? (ます)' : 'Which sentence ending matches? (です)') : 'Which word matches the picture?', big:() => emo(w.emoji), skin:'bubbles',
    fb:fbWord(w), sayAfter: ts ? tokKana(ts) : w.kana, words:[w.key] },
    formChoice(w, ['en'], ts), ds.map(x => formChoice(x, ['en'], formOf(x, variant))));
}
/* ---------- Reading Rocket: read the word -> pick the picture ---------- */
function genRead(){
  const cat = pick(['adj','adj','verb','noun']), pool = poolOf(cat), w = pick(pool), variant = cat !== 'noun' && Math.random() < .4 ? 'form' : 'base', ts = formOf(w, variant);
  return mkChoice({ key:'read|' + w.key + '|' + variant, game:'read', label:'Read it! What does it mean?', big:() => lay(ts ? { jp: tokHTML(ts), ro: roSp(tokKana(ts)), en:'' } : itemOf(w), ['en'], 'lg'), bigCls:'txt', cols:2,
    fb:fbWord(w), sayAfter: ts ? tokKana(ts) : w.kana, words:[w.key]},
    picChoice(w), distract(w, pool).map(picChoice));
}
/* ---------- Sound Detective: listen -> choose ---------- */
function genListen(){
  const v = pick(['pic','pic','word','sent','sent']);
  if (v === 'sent'){
    const s = pick(NOT_TIME()), pr = pick(pairsOf(s)), f = pick(['is','not','was','wasnt']);
    const mk = ff => [SUBJ(s), PART('は'), ...adjTokens(pr.a, ff)];
    const right = mk(f), others = shuffle(['is','not','was','wasnt'].filter(x => x !== f)).slice(0, 3);
    const ch = ts => ({ html: () => lay({ jp: tokHTML(ts), ro: cap(tokRo(ts)), en:'' }, ['en'], 'sm') });
    return mkChoice({ key:`listen|sent|${s.id}|${pr.a.id}|${f}`, game:'listen', label:'Listen! Which sentence did you hear?', big:() => emo('🎧'), speak:tokKana(right), hearBtn:tokKana(right), cols:1,
      fb:fbSent(right, enAdj(s, pr.e1, f), 'Listen for the ending — ' + FORM_NAME[f] + '!'), sayAfter:tokKana(right), words:[pr.a.key, s.key] },
      ch(right), others.map(ff => ch(mk(ff))));
  }
  const cat = pick(['adj','verb','noun']), pool = poolOf(cat), w = pick(pool), ds = distract(w, pool);
  if (v === 'word') return mkChoice({ key:'listen|word|' + w.key, game:'listen', label:'Listen! Which word did you hear?', big:() => emo('🎧'), speak:w.kana, hearBtn:w.kana,
    fb:fbWord(w), sayAfter:w.kana, words:[w.key] }, wordChoice(w), ds.map(x => wordChoice(x)));
  return mkChoice({ key:'listen|pic|' + w.key, game:'listen', label:'Listen! Which picture is it?', big:() => emo('🎧'), speak:w.kana, hearBtn:w.kana,
    fb:fbWord(w), sayAfter:w.kana, words:[w.key] }, picChoice(w), ds.map(picChoice));
}

/* ---------- Kana Builder: spell it with kana tiles ---------- */
function buildTiles(units, extraN, katakana){
  const tiles = units.map((k, i) => ({ id:i, k }));
  const have = new Set(units), pool = (katakana ? QUIZ_HIRA_EASY.map(toKata) : QUIZ_HIRA_EASY).filter(k => !have.has(k));
  sample(pool, extraN).forEach((k, i) => tiles.push({ id:units.length + i, k, extra:true }));
  return shuffle(tiles);
}
function genSpell(){
  let tries = 0;
  while (tries++ < 40){
    const v = pick(['word','word','word','form']);
    let target, w, label, big, key, en = '', words, form;
    if (v === 'form'){
      const a = pick(ADJ); form = pick(['was','wasnt','not']); const ts = adjTokens(a, form); target = tokKana(ts); w = a;
      label = 'Spell it: ' + FORM_ICON[form] + ' ' + FORM_NAME[form]; big = () => emo(a.emoji) + emo(FORM_ICON[form]);
      en = enAdj({ enS:'It', plural:false }, a.e1, form); key = `spell|form|${a.id}|${form}`; words = [a.key];
    } else {
      w = pick([...ADJ, ...VERB, ...NOUN]); target = w.kana.replace(/ /g, ''); label = 'Spell the word with the kana tiles'; big = () => emo(w.emoji);
      key = 'spell|word|' + w.key; words = [w.key]; en = w.en;
    }
    const units = moraSplit(target); if (units.length < 2 || units.length > 10) continue;
    const kata = /[ァ-ヺ]/.test(target);
    const tiles = buildTiles(units, units.length > 7 ? 1 : 2, kata);
    const wd = w;
    return { kind:'build', game:'spell', key, label, big, bigCls:'', speak:target, hearBtn:target,
      line:() => lay({ jp:'', ro: v === 'form' ? roSp(target) : w.ro, en: v === 'form' ? en : w.en }, ['jp','!']),
      tiles, solutions:[units], tileMode:'kana', words,
      fb: () => `<div class="ans">${v === 'form' ? tokHTMLSimple(target, wd, form) : lay(itemOf(w), [], 'sm')}</div>`, sayAfter:target };
  }
  return genPicture();
}
function tokHTMLSimple(target, a, form){ const ts = adjTokens(a, form); return `<span class="lay sm"><span class="jp">${tokHTML(ts)}</span>${S.showRo ? `<span class="ro">${esc(tokRo(ts))}</span>` : ''}</span>`; }

/* ---------- Sentence Train: build sentences (subject focus!) ---------- */
function tileOf(t, id, extra){ return { id, k:t.k, kj:t.kj, role:t.role, ro:tokR(t), say: t.k === 'は' ? 'わ' : t.k === 'を' ? 'お' : t.k === 'へ' ? 'え' : t.k, extra:!!extra }; }
function tilesFrom(tokens, wrongs){ const arr = tokens.map((t, i) => tileOf(t, i)); wrongs.forEach((t, i) => arr.push(tileOf(t, tokens.length + i, true))); return shuffle(arr); }
function pickWrongTokens(answerTokens, candidates, n){
  const have = new Set(answerTokens.map(t => t.k)), seen = new Set(), out = [];
  for (const t of shuffle(candidates)){ if (have.has(t.k) || seen.has(t.k)) continue; seen.add(t.k); out.push(t); if (out.length >= n) break; }
  return out;
}
const AMT = { takusan:{ k:'たくさん', kj:null, role:'amt', r:'takusan', gap:true, en:'a lot', emoji:'🍪🍪🍪' }, sukoshi:{ k:'すこし', kj:'少し', role:'amt', r:'sukoshi', gap:true, en:'a little', emoji:'🍪' } };
const AMT_ITEMS = { takusan:{ id:'takusan', key:'misc:takusan', kana:'たくさん', kanji:null, ro:'takusan', en:'a lot', emoji:'🧺' }, sukoshi:{ id:'sukoshi', key:'misc:sukoshi', kana:'すこし', kanji:'少し', ro:'sukoshi', en:'a little', emoji:'🤏' } };
Object.values(AMT_ITEMS).forEach(reg);
const AMT_COMBOS = [['taberu','keeki'],['taberu','kukkii'],['taberu','ringo'],['nomu','mizu'],['kau','hon'],['kau','keeki'],['kau','ringo'],['kau','kukkii'],['yomu','hon'],
  ['aru','hon'],['aru','keeki'],['aru','kukkii'],['aru','ringo'],['aru','mizu']];
function amtEnglish(v, o, amt, isAru){
  const noun = o.pl || o.mass || o.en, many = o.count;
  const q = amt === 'takusan' ? 'a lot of ' : many ? 'a few ' : 'a little ';
  if (isAru) return amt === 'takusan' ? (many ? 'There are a lot of ' + noun + '.' : 'There is a lot of ' + noun + '.') : (many ? 'There are a few ' + noun + '.' : 'There is a little ' + noun + '.');
  return 'I ' + v.past + ' ' + q + noun + '.';
}
function amtSentence(v, o, amt, withI, front){
  const isAru = v.id === 'aru';
  const obj = T(o.kana, o.kanji, 'obj', o.ro), part = PART(isAru ? 'が' : 'を'), am = { ...AMT[amt] }, verbT = T(isAru ? 'あります' : v.ms + 'ました', isAru ? null : (v.msK ? v.msK + 'ました' : null), 'verb', isAru ? 'arimasu' : undefined);
  const pre = withI && !isAru ? [SUBJ(N('watashi')), PART('は')] : [];
  return front ? [...pre, am, obj, part, verbT] : [...pre, obj, part, am, verbT];
}
function genSentence(){
  const v = pick(['plain','plain','plain','plain','plain','amount','amount','amount','question','question','answer','answer','demo']);
  if (v === 'plain'){
    const s = pick(SUBJ_OK()), pr = pick(pairsOf(s)), f = pick(formsFor(s)), ts = [SUBJ(s), PART('は'), ...adjTokens(pr.a, f)];
    const cands = ['is','not','was','wasnt'].filter(x => x !== f).flatMap(x => adjTokens(pr.a, x)).concat(Math.random() < .5 ? [PART('が')] : []);
    const wrong = pickWrongTokens(ts, cands, 2); const en = enAdj(s, pr.e1, f);
    return { kind:'build', game:'sentence', key:`sentence|plain|${s.id}|${pr.a.id}|${f}`, label:'🚂 Build the sentence!', big:() => emo(s.emoji) + emo(pr.a.emoji) + emo(FORM_ICON[f]),
      line:() => S.showEn ? esc(en) : '', tiles:tilesFrom(ts, wrong), solutions:[ts.map(t => t.k)], tileMode:'sentence', hearBtn:tokKana(ts),
      fb:fbSent(ts, en, `<b>${s.kana}</b> is the SUBJECT — the thing the sentence is about. <b>は</b> marks it.`), sayAfter:tokKana(ts), words:[pr.a.key, s.key] };
  }
  if (v === 'amount'){
    const [vid, oid] = pick(AMT_COMBOS), vb = V(vid), o = N(oid), amt = pick(['takusan','sukoshi']), withI = Math.random() < .45, isAru = vid === 'aru';
    const ts = amtSentence(vb, o, amt, withI, false), alt = amtSentence(vb, o, amt, withI, true), en = amtEnglish(vb, o, amt, isAru);
    const other = amt === 'takusan' ? 'sukoshi' : 'takusan';
    const cands = [{ ...AMT[other] }, PART(isAru ? 'を' : 'が'), T(isAru ? 'ありました' : vb.ms + 'ます', null, 'verb')];
    const wrong = pickWrongTokens(ts, cands, 2);
    return { kind:'build', game:'sentence', key:`sentence|amount|${vid}|${oid}|${amt}|${withI ? 'I' : ''}`, label:'🍪 Build the sentence!',
      big:() => emo(o.emoji.repeat(amt === 'takusan' ? 5 : 2)), line:() => S.showEn ? esc(en) : '', tiles:tilesFrom(ts, wrong), solutions:[ts.map(t => t.k), alt.map(t => t.k)], tileMode:'sentence', hearBtn:tokKana(ts),
      fb:fbSent(ts, en, `たくさん / すこし can go <b>after the thing</b> or at the <b>front</b>. The little words を / が stay stuck to the thing!`), sayAfter:tokKana(ts), words:[vb.key, o.key] };
  }
  if (v === 'question'){
    const s = pick(SUBJ_OK().filter(x => !x.t || x.t)), pr = pick(pairsOf(s)), f = s.t === 'past' ? 'was' : s.t === 'now' ? 'is' : pick(['is','is','was']);
    const ts = [SUBJ(s), PART('は'), ...adjTokens(pr.a, f), T('か', null, 'end', 'ka')];
    const past = f === 'was', bw = cap(be(s, past)), en = bw + ' ' + s.enS + ' ' + pr.e1 + '?';
    const wrong = pickWrongTokens(ts, [...adjTokens(pr.a, f === 'is' ? 'was' : 'is'), PART('が'), T('ね', null, 'end', 'ne')], 2);
    return { kind:'build', game:'sentence', key:`sentence|question|${s.id}|${pr.a.id}|${f}`, label:'❓ Make it a question! (add か)', big:() => emo(s.emoji) + emo(pr.a.emoji) + emo('❓'),
      line:() => S.showEn ? esc(en) : '', tiles:tilesFrom(ts, wrong), solutions:[ts.map(t => t.k)], tileMode:'sentence', hearBtn:tokKana(ts),
      fb:fbSent(ts, en, 'Add <b>か</b> at the end and it becomes a question!'), sayAfter:tokKana(ts), words:[pr.a.key, s.key] };
  }
  if (v === 'answer'){
    const s = pick(NOT_TIME()), pr = pick(pairsOf(s)), yes = Math.random() < .5;
    const q = [SUBJ(s), PART('は'), ...adjTokens(pr.a, 'is'), T('か', null, 'end', 'ka')];
    const lead = yes ? T('ええ、', null, 'misc', 'ee,') : T('いいえ、', null, 'misc', 'īe,');
    const ts = [lead, ...adjTokens(pr.a, yes ? 'is' : 'not')];
    const wrongLead = yes ? T('いいえ、', null, 'misc', 'īe,') : T('ええ、', null, 'misc', 'ee,');
    const cands = [wrongLead, ...adjTokens(pr.a, yes ? 'not' : 'is'), ...adjTokens(pr.a, 'was')];
    const wrong = pickWrongTokens(ts, cands, 2), en = enAdj(s, pr.e1, 'is').replace('.', '?').replace(/^(\w+) (.*)\?$/, (m, a, b) => m); const qEn = cap(be(s, false)) + ' ' + s.enS + ' ' + pr.e1 + '?';
    return { kind:'build', game:'sentence', key:`sentence|answer|${s.id}|${pr.a.id}|${yes}`, label:yes ? '✅ Answer YES! ええ、…' : '❌ Answer NO! いいえ、…',
      big:() => `<div class="sent" style="font-size:1.6rem">${sentHTML(q)}</div>`, bigCls:'', line:() => S.showEn ? esc(qEn) : '',
      tiles:tilesFrom(ts, wrong), solutions:[ts.map(t => t.k)], tileMode:'sentence', hearBtn:tokKana(q),
      fb:fbSent(ts, (yes ? 'Yes, ' : 'No, ') + (yes ? 'it is ' : 'it is not ') + pr.e1 + '.', 'Copy the describing word from the question!', false), sayAfter:tokKana(ts), words:[pr.a.key], speak:tokKana(q) };
  }
  // demo: friend YES, me NO (pair work practice)
  const D = [['hon','omoshiroi'],['kuruma','ii'],['inu','kowai'],['gohan','oishii'],['tokei','takai'],['kutsu','kakkoii'],['tomodachi','genki'],['tomodachi','hima']];
  const [nid, aid] = pick(D), n = N(nid), a = A(aid), person = nid === 'tomodachi';
  const mkPhrase = (ts, role) => ({ k:tokKana(ts), kj:null, role, r:tokRo(ts), html:tokHTML(ts) });
  const friendS = person ? [T('ともだち', null, 'subj', 'tomodachi'), PART('は')] : [T('ともだち', null, 'subj', 'tomodachi'), PART('の'), SUBJ(n), PART('は')];
  const meS = person ? [T('わたし', null, 'subj', 'watashi'), PART('は')] : [T('わたし', null, 'subj', 'watashi'), PART('の'), SUBJ(n), PART('は')];
  const yesT = adjTokens(a, 'is'), noT = adjTokens(a, 'not'), yesG = yesT.map((t, i) => i === yesT.length - 1 ? { ...t, gap:true } : t);
  const chunks = [
    ...(person ? [[friendS, 'subj']] : [[friendS.slice(0, 2), 'subj'], [friendS.slice(2), 'subj']]), [yesT, 'adj'], [[T('でも、', null, 'misc', 'demo,', true)], 'misc'],
    ...(person ? [[meS, 'subj']] : [[meS.slice(0, 2), 'subj'], [meS.slice(2), 'subj']]), [noT, 'adj']
  ].map(([ts, role], i) => ({ id:i, k:tokKana(ts), role, ro:tokRo(ts), html:tokHTML(ts) }));
  const wrong = { id:chunks.length, k:tokKana(adjTokens(a, 'was')), role:'adj', ro:tokRo(adjTokens(a, 'was')), html:tokHTML(adjTokens(a, 'was')), extra:true };
  const full = [...friendS, ...yesG, T('でも、', null, 'misc', 'demo,', true), ...meS, ...noT];
  const en = `${person ? 'My friend is' : "My friend's " + n.gloss.split(' / ')[0] + ' is'} ${a.e1}. But ${person ? 'I am not' : 'my ' + n.gloss.split(' / ')[0] + ' is not'} ${a.e1}.`;
  return { kind:'build', game:'sentence', key:`sentence|demo|${nid}|${aid}`, label:'🆚 Friend YES, but me NO!', big:() => emo(n.emoji) + emo('👍') + emo('👎'),
    line:() => S.showEn ? esc(en) : '', tiles:shuffle([...chunks, wrong]), solutions:[chunks.map(c => c.k)], tileMode:'sentence', hearBtn:tokKana(full),
    fb:fbSent([...friendS, ...yesG, T('でも、', null, 'misc', 'demo,', true), ...meS, ...noT], en, 'でも = but. Say the friend’s YES first, then your NO.', false), sayAfter:tokKana(full), words:[a.key, n.key] };
}

/* ---------- Subject Spotlight ---------- */
function genSubject(){
  const v = pick(['tap','tap','pick','pick','particle','particle']);
  if (v === 'tap'){
    const s = pick(SUBJ_OK()), pr = pick(pairsOf(s)), f = pick(formsFor(s)), ts = [SUBJ(s), PART('は'), ...adjTokens(pr.a, f)];
    const chunks = [ts[0], ts[1], ts[2], ts[ts.length - 1]].filter((t, i, arr) => arr.findIndex(u => u.k === t.k) === i);
    const en = enAdj(s, pr.e1, f);
    return { kind:'choice', cols:4, game:'subject', key:`subject|tap|${s.id}|${pr.a.id}|${f}`, label:'🔦 Tap the SUBJECT — who or what is it about?', big:() => sentHTML(ts), bigCls:'',
      line:() => S.showEn ? esc(en) : '', hearBtn:tokKana(ts), choices:null,
      fb:fbSent(ts, en, `<b>${s.kana}</b> (${s.gloss || s.en}) is the subject. <b>は</b> sits right behind it like a little flag!`), sayAfter:tokKana(ts), words:[s.key, pr.a.key],
      ...(() => { const arr = chunks.map(t => ({ html:() => lay({ jp:jpFmt(t.k, t.kj), ro:tokR(t), en:'' }, ['en']), ok:t === ts[0] })); const sh = shuffle(arr); return { choices:sh, answer:sh.findIndex(c => c.ok) }; })() };
  }
  if (v === 'pick'){
    const s = pick(SUBJ_OK()), pr = pick(pairsOf(s)), f = pick(formsFor(s)), ts = [SUBJ(s), PART('は'), ...adjTokens(pr.a, f)];
    const blank = [T('＿＿', null, 'subj', '____'), PART('は'), ...adjTokens(pr.a, f)], en = enAdj(s, pr.e1, f);
    const ds = distract(s, SUBJ_OK(), 3);
    return mkChoice({ key:`subject|pick|${s.id}|${pr.a.id}|${f}`, game:'subject', label:'🔦 Who or what is the SUBJECT? Look at the picture!', cols:2,
      big:() => `<div>${emo(s.emoji)}</div>`, line:() => `<div class="sent" style="font-size:1.5rem">${sentHTML(blank)}</div>` + (S.showEn ? `<div class="muted">${esc(en)}</div>` : ''),
      fb:fbSent(ts, en, `The picture shows the subject: <b>${s.kana}</b>.`), sayAfter:tokKana(ts), words:[s.key, pr.a.key] },
      wordChoice(s), ds.map(x => wordChoice(x)));
  }
  // particle pop
  const kind = pick(['wa','wa','wo','ga','no']);
  let ts, ans, why, en;
  if (kind === 'wa'){ const s = pick(SUBJ_OK()), pr = pick(pairsOf(s)), f = pick(formsFor(s)); ts = [SUBJ(s), PART('は'), ...adjTokens(pr.a, f)]; ans = 'は'; en = enAdj(s, pr.e1, f);
    why = '<b>は</b> (say “wa”) comes after the SUBJECT — who or what the sentence is about.'; }
  else if (kind === 'wo'){ const vb = V(pick(['taberu','nomu','yomu','kau','miru','suru'])), o = N(pick(vb.obj.split(' '))); const am = pick(['takusan','sukoshi']);
    ts = [T(o.kana, o.kanji, 'obj', o.ro), PART('を'), { ...AMT[am] }, T(vb.ms + 'ました', vb.msK ? vb.msK + 'ました' : null, 'verb')]; ans = 'を'; en = amtEnglish(vb, o, am, false);
    why = '<b>を</b> (say “o”) marks the thing you do the action to.'; }
  else if (kind === 'ga'){ const o = N(pick(['hon','keeki','kukkii','ringo','mizu'])), am = pick(['takusan','sukoshi']); ts = [T(o.kana, o.kanji, 'obj', o.ro), PART('が'), { ...AMT[am] }, T('あります', null, 'verb', 'arimasu')]; ans = 'が'; en = amtEnglish(V('aru'), o, am, true);
    why = '<b>が</b> marks the thing that EXISTS with あります (there is / there are).'; }
  else { const D = [['hon','omoshiroi'],['kuruma','ii'],['inu','kowai'],['tokei','takai'],['kutsu','kakkoii']], [nid, aid] = pick(D), n = N(nid);
    ts = [T('ともだち', null, 'subj', 'tomodachi'), PART('の'), SUBJ(n), PART('は'), ...adjTokens(A(aid), 'is')]; ans = 'の'; en = "My friend's " + n.gloss.split(' / ')[0] + ' is ' + A(aid).e1 + '.';
    why = '<b>の</b> (say “no”) means “of” or “belongs to”: ともだちの ほん = my friend’s book.'; }
  const idx = ts.findIndex(t => t.role === 'part' && t.k === ans && (ans !== 'は' || true)), blank = ts.map((t, i) => i === (kind === 'no' ? 1 : idx) ? { ...t, k:'＿', r:'__', role:'part' } : t);
  const opts = ['は','が','を','の'], rom = { は:'wa', が:'ga', を:'o', の:'no' };
  const choices = opts.map(p => ({ html:() => lay({ jp:p, ro:rom[p], en:'' }, ['en']), ok:p === ans }));
  return { kind:'choice', cols:4, game:'subject', key:`subject|particle|${kind}|${tokKana(ts)}`, label:'🪄 Which little word fits in the blank?', big:() => sentHTML(blank), bigCls:'',
    line:() => S.showEn ? esc(en) : '', choices, answer:opts.indexOf(ans), fb:fbSent(ts, en, why), sayAfter:tokKana(ts), words:[ts[0].id || 'particles'] };
}

/* ---------- Past-Tense Time Machine ---------- */
const mk = (k, kj, suf) => T(k + suf, kj ? kj + suf : null, 'adj');
const roSp = k => toRomaji(k).replace(/ja(nai|nakatta)/g, ' ja $1').replace(/([a-zāīūēō])(desu|deshita)\b/g, '$1 $2').replace(/(masen)(deshita)/, '$1 $2').replace(/^ /, '').replace(/ ja /g, ' ja ').replace(/\s+/g, ' ');
const RULES = {
  'i.was':'い-word → <b>drop the last い, add かった</b>, then です. (WAS = かった)', 'i.wasnt':'い-word → <b>drop い, add くなかった</b>, then です. (WASN’T = くなかった)', 'i.not':'い-word → <b>drop い, add くない</b>, then です.',
  'ii.was':'Sneaky! いい is secretly <b>よい</b>, so it becomes <b>よかった</b>. Never いかったです ✗', 'ii.wasnt':'Sneaky! いい becomes <b>よ</b> → よくなかったです.', 'ii.not':'Sneaky! いい becomes <b>よ</b> → よくないです.',
  'na.was':'な-words act like THINGS: です → <b>でした</b>.', 'na.wasnt':'な-words: じゃない → <b>じゃなかった</b>, then です.', 'na.not':'な-words: add <b>じゃないです</b>.',
  'noun.was':'Things: です → <b>でした</b>. (Never がくせいました ✗)', 'noun.wasnt':'Things: じゃない → <b>じゃなかった</b>, then です.', 'noun.not':'Things: add <b>じゃないです</b>.',
  'verb.was':'Actions: ます → <b>ました</b>.', 'verb.wasnt':'Actions: ません + でした = <b>ませんでした</b>. (Never ませんかった ✗)', 'verb.not':'Actions: ます → <b>ません</b>.'
};
function wrongForms(kind, w, target){
  const out = [];
  if (kind === 'adj' && w.team === 'i'){
    const B = s => mk(w.kana, w.kanji, s), St = s => mk(w.stem, w.kstem, s), Naive = s => mk(w.kana.slice(0, -1), null, s);
    if (target === 'was') out.push(B('でした'), B('かったです'), St('くなかったです'), St('かったでした'), ...(w.special ? [Naive('かったです')] : []));
    if (target === 'wasnt') out.push(St('くないでした'), St('かったです'), B('くなかったです'), St('くなかったでした'));
    if (target === 'not') out.push(B('じゃないです'), B('くないです'), St('じゃないです'), St('ないです'), St('かったです'));
  } else if (kind === 'adj' || kind === 'noun'){
    const B = s => mk(w.kana, w.kanji, s);
    if (target === 'was') out.push(B('かったです'), B('ました'), B('じゃなかったです'), B('くなかったです'));
    if (target === 'wasnt') out.push(B('くなかったです'), B('じゃないでした'), B('かったです'), B('じゃなかったでした'));
    if (target === 'not') out.push(B('くないです'), B('ないです'), B('じゃないでした'), B('じゃなかったです'));
  } else {
    const M = s => mk(w.ms, w.msK, s);
    if (target === 'was') out.push(M('でした'), M('ませんかった'), M('かったです'), M('ませんでした'), M('ます'));
    if (target === 'wasnt') out.push(M('ませんかった'), M('ませんした'), M('ました'), M('ません'), M('ないでした'));
    if (target === 'not') out.push(M('くないです'), M('じゃないです'), M('ませんでした'), M('ました'));
  }
  return out;
}
const fItem = ts => ({ html: () => lay({ jp: tokHTML(ts), ro: roSp(tokKana(ts)), en:'' }, ['en'], 'sm') });
function genPast(){
  const v = pick(['make','make','make','fix','fix','when']);
  if (v === 'when'){
    const s = pick(NOT_TIME()), pr = pick(pairsOf(s)), f = pick(['is','not','was','wasnt']), ts = [SUBJ(s), PART('は'), ...adjTokens(pr.a, f)], past = f === 'was' || f === 'wasnt', en = enAdj(s, pr.e1, f);
    const choices = [{ html:() => `<span class="lay"><span class="jp">⏪ BEFORE</span><span class="en">${S.showEn ? 'was / wasn’t' : ''}</span></span>`, ok:past }, { html:() => `<span class="lay"><span class="jp">🌞 NOW</span><span class="en">${S.showEn ? 'is / is not' : ''}</span></span>`, ok:!past }];
    return { kind:'choice', cols:2, game:'past', key:`past|when|${s.id}|${pr.a.id}|${f}`, label:'⏪ Did it happen BEFORE or is it NOW?', big:() => sentHTML(ts), bigCls:'', line:() => S.showEn ? '' : '', hearBtn:tokKana(ts),
      choices, answer:past ? 0 : 1, fb:fbSent(ts, en, past ? 'Ends in <b>かった</b> / <b>でした</b> → it WAS (before).' : 'Ends in <b>です</b> → it IS (now).'), sayAfter:tokKana(ts), words:[pr.a.key] };
  }
  if (v === 'fix'){
    const s = pick(NOT_TIME()), pr = pick(pairsOf(s)), f = pick(['was','wasnt','not']), right = adjTokens(pr.a, f), a = pr.a;
    const kind = 'adj', ws = shuffle(wrongForms(kind, a, f)).filter(t => t.k !== right[0].k + 'です' && tokKana([t]) !== tokKana(right)).slice(0, 3);
    const wrapS = ts => [SUBJ(s), PART('は'), ...ts], en = enAdj(s, pr.e1, f);
    const rightS = wrapS(right);
    const ch = ts => ({ html: () => lay({ jp: tokHTML(ts), ro: tokRo(ts.slice(0, 2)) + ' ' + roSp(tokKana(ts.slice(2))), en:'' }, ['en'], 'sm') });
    return mkChoice({ key:`past|fix|${s.id}|${a.id}|${f}`, game:'past', label:'✅ Which sentence is CORRECT?', big:() => emo(s.emoji) + emo(a.emoji) + emo(FORM_ICON[f]), line:() => S.showEn ? esc(en) : '', cols:1,
      fb:fbSent(rightS, en, RULES[(a.special ? 'ii' : a.team === 'na' ? 'na' : 'i') + '.' + f]), sayAfter:tokKana(rightS), words:[a.key, s.key] },
      ch(rightS), ws.map(t => ch(wrapS([t]))));
  }
  // make: change the present form
  const kind = pick(['adj','adj','adj','noun','verb','verb']);
  let w, base, target, tokensFor, rkey;
  if (kind === 'adj'){ w = pick(ADJ); target = pick(['was','wasnt','not']); base = adjTokens(w, 'is'); tokensFor = f => adjTokens(w, f); rkey = (w.special ? 'ii' : w.team === 'na' ? 'na' : 'i') + '.' + target; }
  else if (kind === 'noun'){ w = N(pick(['gakusei','ame','sensei','tesuto','eiga','hon','inu','tomodachi'])); target = pick(['was','wasnt','not']); base = nounTokens(w, 'is'); tokensFor = f => nounTokens(w, f); rkey = 'noun.' + target; }
  else { w = pick(VERB); target = pick(['was','wasnt','not']); base = verbTokens(w, 'masu'); tokensFor = f => verbTokens(w, { was:'mashita', wasnt:'masendeshita', not:'masen' }[f]); rkey = 'verb.' + target; }
  const right = tokensFor(target), ws = shuffle(wrongForms(kind, w, target)).filter(t => tokKana([t]) !== tokKana(right) && (kind === 'verb' || true)).filter((t, i, arr) => arr.findIndex(u => u.k === t.k) === i).slice(0, 3);
  const tn = { was:'⏪ WAS / DID  (past)', wasnt:'⏪🚫 WASN’T / DIDN’T  (past + not)', not:'🚫 IS NOT / DON’T  (not)' }[target];
  const kn = { adj:'', noun:'', verb:'' };
  const enb = kind === 'verb' ? { was:w.past, wasnt:'did not ' + w.base, not:'do not ' + w.base }[target] : kind === 'noun' ? { was:'was', wasnt:'was not', not:'is not' }[target] + ' …' : { was:'was ' + w.e1, wasnt:'was not ' + w.e1, not:'is not ' + w.e1 }[target];
  return mkChoice({ key:`past|make|${w.key}|${target}`, game:'past', label:'⏪ Time Machine: change the word!', cols:2,
    big:() => `<div>${emo(w.emoji)}</div><div class="sent" style="font-size:1.8rem">${lay({ jp:tokHTML(base), ro:roSp(tokKana(base)), en:'' }, ['en'], 'lg')}</div>`,
    line:() => `<span class="tag" style="background:#ffd54a">Make it →</span> <b>${tn}</b>` + (S.showEn ? `<div class="muted">${esc(cap(enb))}</div>` : ''),
    fb:fbSent(right, null, RULES[rkey] + (ws[0] ? `<br><span class="muted">Common mistake: ✗ ${esc(tokKana([ws[0]]))}</span>` : ''), false), sayAfter:tokKana(right), words:[w.key] },
    fItem(right), ws.map(t => fItem([t])));
}

/* ---------- Team い or Team な ---------- */
function genTeam(){
  const v = pick(['sort','sort','sortf','sortf','which']);
  if (v === 'which'){
    const na = pick(ADJ.filter(a => a.team === 'na')), others = sample(ADJ.filter(a => a.team === 'i'), 3);
    return mkChoice({ key:'team|which|' + na.id + '|' + others.map(a => a.id).sort().join(','), game:'team', label:'🏷️ Which word is Team な?', cols:2, big:() => emo('🟣'),
      fb:() => `<div class="ans">${lay(itemOf(na), [], 'sm')}</div><div class="why">${na.sneaky ? na.sneaky : na.kana + ' does not end in い, so it is Team な.'} Team な: <b>${na.kana}です / ${na.kana}じゃないです</b></div>`, sayAfter:na.kana, words:[na.key] },
      wordChoice(na), others.map(a => wordChoice(a)));
  }
  const a = pick(ADJ), team = a.team, form = v === 'sortf';
  const shown = form ? { jp: tokHTML(adjTokens(a, 'is')), ro: roSp(tokKana(adjTokens(a, 'is'))), en:'' } : itemOf(a);
  const cs = [{ html:() => `<span class="lay"><span class="jp" style="color:#0a8f7e">Team い</span><span class="en">${S.showEn ? 'drop い → くない' : ''}</span></span>`, ok:team === 'i' },
              { html:() => `<span class="lay"><span class="jp" style="color:#6a49e0">Team な</span><span class="en">${S.showEn ? 'add じゃない' : ''}</span></span>`, ok:team === 'na' }];
  return { kind:'choice', cols:2, game:'team', key:'team|' + v + '|' + a.id, label:'🏷️ Which team is this word on?', big:() => emo(a.emoji) + `<div class="qbig txt" style="font-size:2.4rem">${lay(shown, ['en'], 'lg')}</div>`, bigCls:'', hearBtn:a.kana,
    choices:cs, answer:team === 'i' ? 0 : 1, words:[a.key], sayAfter:a.kana,
    fb:() => { const nt = adjTokens(a, 'not'); return `<div class="ans">${lay(itemOf(a), [], 'sm')}</div><div class="why">${a.sneaky ? '⚠️ ' + a.sneaky + '<br>' : ''}${team === 'i' ? 'Ends in い → <b>Team い</b>. Not: <b>' + tokKana(nt) + '</b>' : 'Not an い-word → <b>Team な</b>. Not: <b>' + tokKana(nt) + '</b>'}</div>`; } };
}

/* ---------- Takusan or Sukoshi ---------- */
function genAmount(){
  const v = pick(['pile','pile','fill','fill','say']), [vid, oid] = pick(AMT_COMBOS), vb = V(vid), o = N(oid), amt = pick(['takusan','sukoshi']), isAru = vid === 'aru';
  const cnt = amt === 'takusan' ? 14 + rnd(11) : 2 + rnd(3), pile = () => Array.from({ length:cnt }, (_, i) => `<span style="animation-delay:${i * 25}ms">${o.emoji}</span>`).join('');
  const aItem = k => ({ html:() => lay({ jp:jpFmt(AMT_ITEMS[k].kana, AMT_ITEMS[k].kanji), ro:AMT_ITEMS[k].ro, en:AMT_ITEMS[k].en }, ['en']) , ok:k === amt });
  const other = amt === 'takusan' ? 'sukoshi' : 'takusan', en = amtEnglish(vb, o, amt, isAru), ts = amtSentence(vb, o, amt, false, false);
  if (v === 'pile') return { kind:'choice', cols:2, game:'amount', key:`amount|pile|${oid}|${cnt}`, label:'🧺 How much is there?', big:pile, bigCls:'pile', line:() => '', choices:[aItem('takusan'), aItem('sukoshi')], answer:amt === 'takusan' ? 0 : 1,
    fb:() => `<div class="ans">${lay(itemOf(AMT_ITEMS[amt]), [], 'sm')}</div><div class="why">${amt === 'takusan' ? 'A big pile = <b>たくさん</b> (a lot).' : 'Just a few = <b>すこし</b> (a little).'}</div>`, sayAfter:AMT_ITEMS[amt].kana, words:['misc:' + amt] };
  if (v === 'fill'){
    const blank = ts.map(t => t.role === 'amt' ? { ...t, k:'＿＿＿', kj:null, r:'____' } : t);
    return { kind:'choice', cols:2, game:'amount', key:`amount|fill|${vid}|${oid}|${cnt}`, label:'🍪 Fill the blank: たくさん or すこし?', big:pile, bigCls:'pile', line:() => `<div class="sent" style="font-size:1.6rem">${sentHTML(blank)}</div>` + (S.showEn ? `<div class="muted">${esc(en)}</div>` : ''),
      choices:[aItem('takusan'), aItem('sukoshi')], answer:amt === 'takusan' ? 0 : 1, fb:fbSent(ts, en, 'たくさん = a lot · すこし = a little. It never changes!'), sayAfter:tokKana(ts), words:['misc:' + amt, vb.key] };
  }
  // say: pick the right Japanese sentence for the picture
  const wrongS = [amtSentence(vb, o, other, false, false), amtSentence(vb, o, amt, false, Math.random() < .5).map(t => t.role === 'part' ? PART(t.k === 'を' ? 'が' : 'を') : t)];
  const nv = isAru ? T('ありました', null, 'verb', 'arimashita') : T(vb.ms + 'ます', vb.msK ? vb.msK + 'ます' : null, 'verb'); wrongS.push([...ts.slice(0, -1), nv]);
  const wrongSets = wrongS.filter(w => tokKana(w) !== tokKana(ts)).filter((w, i, arr) => arr.findIndex(u => tokKana(u) === tokKana(w)) === i).slice(0, 3);
  while (wrongSets.length < 3) wrongSets.push(amtSentence(vb, o, other, true, false));
  const ch = ts2 => ({ html:() => lay({ jp:tokHTML(ts2), ro:cap(tokRo(ts2)), en:'' }, ['en'], 'sm') });
  return mkChoice({ key:`amount|say|${vid}|${oid}|${amt}`, game:'amount', label:'🍪 Which sentence matches the picture?', cols:1, big:pile, bigCls:'pile', line:() => S.showEn ? esc(en) : '',
    fb:fbSent(ts, en, 'Check: the thing (を / が), how much, and the action ending!'), sayAfter:tokKana(ts), words:['misc:' + amt, vb.key, o.key] }, ch(ts), wrongSets.map(ch));
}

/* ---------- Verb Dash ---------- */
function genVerb(){
  const v = pick(['tense','tense','tense','form','form']);
  if (v === 'tense'){
    const vb = pick(VERB.filter(x => x.obj)), o = N(pick(vb.obj.split(' '))), t = pick([N('kinou'), N('kyou'), N('ototoi')]), yes = Math.random() < .55, past = t.t === 'past';
    const end = past ? (yes ? 'ました' : 'ませんでした') : (yes ? 'ます' : 'ません');
    const stem = T(vb.ms, vb.msK, 'verb'), timeT = T(t.kana, t.kanji, 'time', t.ro, true), objT = T(o.kana, o.kanji, 'obj', o.ro), full = [timeT, objT, PART('を'), T(vb.ms + end, vb.msK ? vb.msK + end : null, 'verb')];
    const eng = cap(t.en) + ': ' + (past ? (yes ? vb.past : 'did not ' + vb.base) : (yes ? vb.base : 'do not ' + vb.base)) + ' ' + (o.enS.replace(/^the /, 'the ')) + '.';
    const ends = ['ました','ませんでした','ます','ません'], en2 = { 'ました':'did', 'ませんでした':'did not', 'ます':'do', 'ません':'do not' };
    const choices = ends.map(e => ({ html:() => lay({ jp:'〜' + e, ro:'-' + toRomaji(e).replace('masendeshita', 'masen deshita'), en:'' }, ['en']), ok:e === end }));
    const sh = shuffle(choices);
    return { kind:'choice', cols:2, game:'verb', key:`verb|tense|${vb.id}|${o.id}|${t.id}|${yes}`, label:'🏃 Pick the right ending!', big:() => emo(t.emoji) + emo(yes ? '✅' : '❌') + emo(o.emoji) + emo(vb.emoji),
      line:() => `<div class="sent" style="font-size:1.6rem">${tokHTML([timeT, objT, PART('を')])}${jpFmt(vb.ms, vb.msK)}<b style="color:var(--coral)">＿＿</b></div>` + (S.showEn ? `<div class="muted">${esc(eng)}</div>` : ''),
      choices:sh, answer:sh.findIndex(c => c.ok), fb:fbSent(full, eng, past ? (yes ? '<b>きのう / おととい</b> = before → <b>ました</b>.' : 'Before + NOT → <b>ませんでした</b>.') : (yes ? '<b>きょう</b> = now → <b>ます</b>.' : 'Now + NOT → <b>ません</b>.')), sayAfter:tokKana(full), words:[vb.key, o.key] };
  }
  const vb = pick(VERB), target = pick(['mashita','masendeshita','masu','masen']);
  const right = verbTokens(vb, target), M = s => mk(vb.ms, vb.msK, s);
  const others = ['mashita','masendeshita','masu','masen'].filter(x => x !== target).map(x => verbTokens(vb, x)[0]);
  const extra = [M('ませんかった'), M('でした'), M('ませんした')];
  const wr = [...sample(others, 2), pick(extra)];
  const lab = { mashita:'⏪ PAST  (ました)', masendeshita:'⏪🚫 DIDN’T  (ませんでした)', masu:'🌞 NOW  (ます)', masen:'🚫 DON’T  (ません)' }[target];
  return mkChoice({ key:`verb|form|${vb.id}|${target}`, game:'verb', label:'🏃 Say it politely!', cols:2, big:() => emo(vb.emoji) + `<div class="qbig txt" style="font-size:2.4rem">${lay(itemOf(vb), [], 'lg')}</div>`, bigCls:'',
    line:() => `<span class="tag" style="background:#ffd54a">Make it →</span> <b>${lab}</b>`,
    fb:fbSent(right, null, RULES['verb.' + target.replace('mashita', 'was').replace('masendeshita', 'wasnt').replace('masu', 'x').replace('masen', 'not')] || 'ます → ました (past) · ません (not) · ませんでした (didn’t)', false), sayAfter:tokKana(right), words:[vb.key] },
    fItem(right), wr.map(t => fItem([t])));
}

/* ---------- Kanji Quest ---------- */
const KANJI_POOL = () => [...ADJ.filter(a => a.kanji), ...VERB.filter(v => v.kanji), N('kinou'), N('kyou'), N('ototoi'), AMT_ITEMS.sukoshi];
function genKanji(){
  const pool = KANJI_POOL(), w = pick(pool), ds = distract(w, pool, 3), v = pick(['read','read','write','pic']);
  const kj = x => jpFmt(x.kana, x.kanji, 'kanji');
  if (v === 'read') return mkChoice({ key:'kanji|read|' + w.key, game:'kanji', label:'🈶 How do you READ this kanji word?', cols:2, big:() => kj(w), bigCls:'txt',
    fb:() => `<div class="ans">${lay({ jp:rubyOf(w.kana, w.kanji), ro:w.ro, en:w.en }, [], 'sm')}</div>`, sayAfter:w.kana, words:[w.key] },
    { html:() => lay({ jp:esc(w.kana), ro:w.ro, en:'' }, ['en']) }, ds.map(x => ({ html:() => lay({ jp:esc(x.kana), ro:x.ro, en:'' }, ['en']) })));
  if (v === 'write') return mkChoice({ key:'kanji|write|' + w.key, game:'kanji', label:'🈶 Which kanji is this word?', cols:2, big:() => emo(w.emoji) + `<div class="qbig txt" style="font-size:2.4rem">${lay({ jp:esc(w.kana), ro:w.ro, en:w.en }, [], 'lg')}</div>`, bigCls:'', hearBtn:w.kana,
    fb:() => `<div class="ans">${lay({ jp:rubyOf(w.kana, w.kanji), ro:w.ro, en:w.en }, [], 'sm')}</div>`, sayAfter:w.kana, words:[w.key] },
    { html:() => `<span class="lay"><span class="jp">${esc(w.kanji)}</span></span>` }, ds.map(x => ({ html:() => `<span class="lay"><span class="jp">${esc(x.kanji)}</span></span>` })));
  return mkChoice({ key:'kanji|pic|' + w.key, game:'kanji', label:'🈶 What does this kanji word mean?', cols:2, big:() => kj(w), bigCls:'txt', hearBtn:w.kana,
    fb:() => `<div class="ans">${emo(w.emoji)} ${lay({ jp:rubyOf(w.kana, w.kanji), ro:w.ro, en:w.en }, [], 'sm')}</div>`, sayAfter:w.kana, words:[w.key] }, picChoice(w), ds.map(picChoice));
}

/* ---------- Kana Quiz ---------- */
const LOOK = [['さ','ち','き'],['ぬ','め','ね','れ','わ'],['る','ろ'],['は','ほ','ま'],['い','り','こ'],['す','む'],['あ','お','め'],['う','ら'],['シ','ツ','ン','ソ'],['ク','ケ','タ'],['ア','マ','ヤ'],['ウ','フ','ワ'],['コ','ユ'],['ス','ヌ'],['ナ','メ'],['ミ','テ']];
function kanaChoices(ch, pool, n = 3){
  const look = (LOOK.find(g => g.includes(ch)) || []).filter(x => x !== ch && pool.includes(x)), out = [];
  shuffle(look).slice(0, 2).forEach(x => out.push(x));
  for (const x of shuffle(pool)){ if (out.length >= n) break; if (x !== ch && !out.includes(x) && toRomaji(x) !== toRomaji(ch)) out.push(x); }
  return out.slice(0, n);
}
function genKanaQuiz(){
  const kata = Math.random() < .4, easy = Math.random() < .75, base = easy ? QUIZ_HIRA_EASY : QUIZ_HIRA, h = pick(base), ch = kata ? toKata(h) : h;
  const pool = base.map(x => kata ? toKata(x) : x), ro = toRomaji(h), script = kata ? 'katakana' : 'hiragana', v = pick(['ro','ro','hear','match','type']);
  const big = c => () => `<span class="jp" style="font-size:1em">${esc(c)}</span>`;
  const fbK = () => `<div class="ans">${esc(h)} ${esc(toKata(h))} = <b>${ro}</b></div>`;
  if (v === 'ro'){
    const ds = kanaChoices(ch, pool).map(toRomaji).filter((r, i, a) => r !== ro && a.indexOf(r) === i);
    while (ds.length < 3){ const r = toRomaji(pick(pool)); if (r !== ro && !ds.includes(r)) ds.push(r); }
    return mkChoice({ key:`kana|ro|${ch}`, game:'kanaquiz', label:`🔤 How do you say this ${script}?`, cols:2, big:big(ch), bigCls:'txt', fb:fbK, sayAfter:h, words:['kana:' + h] },
      { html:() => `<span class="lay"><span class="jp" style="font-size:1.6em">${ro}</span></span>` }, ds.slice(0, 3).map(r => ({ html:() => `<span class="lay"><span class="jp" style="font-size:1.6em">${r}</span></span>` })));
  }
  if (v === 'hear') return mkChoice({ key:`kana|hear|${ch}`, game:'kanaquiz', label:'🎧 Which kana did you hear?', cols:2, big:() => emo('🎧'), speak:h, hearBtn:h, fb:fbK, sayAfter:h, words:['kana:' + h] },
    { html:() => `<span class="lay"><span class="jp" style="font-size:1.9em">${esc(ch)}</span></span>` }, kanaChoices(ch, pool).map(x => ({ html:() => `<span class="lay"><span class="jp" style="font-size:1.9em">${esc(x)}</span></span>` })));
  if (v === 'match'){
    const toHiraBack = kata, show = kata ? toKata(h) : h, ansC = kata ? h : toKata(h), poolO = (kata ? base : base.map(toKata));
    return mkChoice({ key:`kana|match|${show}`, game:'kanaquiz', label: kata ? '🔤 Which HIRAGANA is the same sound?' : '🔤 Which KATAKANA is the same sound?', cols:2, big:big(show), bigCls:'txt', fb:fbK, sayAfter:h, words:['kana:' + h] },
      { html:() => `<span class="lay"><span class="jp" style="font-size:1.9em">${esc(ansC)}</span></span>` }, kanaChoices(ansC, poolO).map(x => ({ html:() => `<span class="lay"><span class="jp" style="font-size:1.9em">${esc(x)}</span></span>` })));
  }
  return mkChoice({ key:`kana|type|${ch}`, game:'kanaquiz', label:`🔤 Which ${script} says “${ro}”?`, cols:2, big:() => `<span class="jp">${ro}</span>`, bigCls:'txt', fb:fbK, sayAfter:h, words:['kana:' + h] },
    { html:() => `<span class="lay"><span class="jp" style="font-size:1.9em">${esc(ch)}</span></span>` }, kanaChoices(ch, pool).map(x => ({ html:() => `<span class="lay"><span class="jp" style="font-size:1.9em">${esc(x)}</span></span>` })));
}

/* ---------- Sound Rules Quiz (pronunciation) ---------- */
const PARTICLE_Q = [['きのうは','kinō','は','wa',true],['わたしは','watashi','は','wa',true],['せんせいは','sensē','は','wa',true],['ケーキを','kēki','を','o',true],['みずを','mizu','を','o',true],
  ['がっこうへ','gakkō','へ','e',true],['ごはん','go','は','ha',false],['はな','','は','ha',false],['はし','','は','ha',false]];
function genPron(){
  const opts = ['beats','beats','particle','particle','read','read']; if (TTS.can()) opts.push('pair','pair','pair','desu');
  const v = pick(opts);
  if (v === 'pair'){
    const p = pick(SOUND_PAIRS), pickLong = Math.random() < .5, heard = pickLong ? p[1] : p[0];
    const ch = k => ({ html:() => lay({ jp:esc(k), ro:toRomaji(k), en:'' }, ['en']) });
    return mkChoice({ key:'pron|pair|' + p[0] + '|' + pickLong, game:'pron', label:'👂 Which one did you hear?', big:() => emo('🎧'), speak:heard, hearBtn:heard, cols:2,
      fb:() => `<div class="ans">${esc(p[0])} = ${esc(p[2])}<br>${esc(p[1])} = ${esc(p[3])}</div><div class="why">Listen for the <b>${p[4]}</b>!</div>`, sayAfter:heard, words:['pron'] }, ch(heard), [ch(pickLong ? p[0] : p[1])]);
  }
  if (v === 'desu'){
    const w = pick([['です','desu','dess'],['ます','masu','mass'],['あついです','atsui desu','atsui dess'],['たべます','tabemasu','tabemass']]);
    return mkChoice({ key:'pron|desu|' + w[0], game:'pron', label:'🤫 How is it REALLY said?', big:() => `<span class="jp">${esc(w[0])}</span>`, bigCls:'txt', cols:2,
      fb:() => `<div class="ans">${esc(w[0])} → ${w[2]}</div><div class="why">The last “u” is whispered — です sounds like <b>“dess”</b>.</div>`, sayAfter:w[0], words:['pron'] },
      { html:() => `<span class="lay"><span class="jp" style="font-size:1.5em">${w[2]}</span><span class="en">whisper the u</span></span>` }, [{ html:() => `<span class="lay"><span class="jp" style="font-size:1.5em">${w[1].replace(/u\b/, 'oo')}</span><span class="en">say the u loudly</span></span>` }]);
  }
  if (v === 'particle'){
    const [k, r, p, sound, isP] = pick(PARTICLE_Q), opts2 = p === 'は' ? ['wa','ha'] : p === 'を' ? ['o','wo'] : ['e','he'];
    const hl = k.replace(p, `<mark style="background:#ffd54a;border-radius:6px">${p}</mark>`);
    return mkChoice({ key:'pron|particle|' + k, game:'pron', label:`🪄 How do you SAY the highlighted ${p}?`, big:() => `<span class="jp">${hl}</span>`, bigCls:'txt', cols:2,
      fb:() => `<div class="ans">${k.replace(p, '<b>' + p + '</b>')} → ${r} <b>${sound}</b></div><div class="why">${isP ? `As a helper word (particle), <b>${p}</b> sounds like “${sound}”.` : `Inside a word, <b>は</b> is just “ha”.`}</div>`, sayAfter:k, words:['pron'] },
      { html:() => `<span class="lay"><span class="jp" style="font-size:1.8em">${sound}</span></span>` }, [{ html:() => `<span class="lay"><span class="jp" style="font-size:1.8em">${opts2.find(x => x !== sound)}</span></span>` }]);
  }
  if (v === 'beats'){
    const w = pick([...ADJ, ...VERB, ...NOUN.filter(n => !n.kana.includes(' '))]), k = w.kana, n = moraCount(k);
    const set = new Set([n]); [n - 1, n + 1, n + 2, n - 2].forEach(x => { if (x >= 1 && set.size < 4) set.add(x); });
    const arr = [...set].filter(x => x !== n).map(x => ({ html:() => `<span class="lay"><span class="jp" style="font-size:2em">${x}</span></span>` }));
    return mkChoice({ key:'pron|beats|' + w.key, game:'pron', label:'🥁 How many BEATS does it have?', big:() => `<span class="jp">${jpFmt(w.kana, w.kanji)}</span>`, bigCls:'txt', hearBtn:k, cols:2,
      line:() => S.showRo ? esc(w.ro) : '', fb:() => `<div class="beats">${moraSplit(k).map(b => `<div class="beat on" style="background:var(--sun);color:#000">${esc(b)}</div>`).join('')}</div><div class="why">${n} beats! Remember: ん, っ and ー each get a beat, and small ゃゅょ stick to the kana before.</div>`, sayAfter:k, words:['pron'] },
      { html:() => `<span class="lay"><span class="jp" style="font-size:2em">${n}</span></span>` }, arr.slice(0, 3));
  }
  // read: pick the correct romaji for a tricky word
  const cands = [...ADJ, ...VERB, ...NOUN].filter(w => /[ゃゅょっー]|おお|う$|うき|ょう|ゅう|ええ/.test(w.kana) || /[ゃゅょっー]/.test(w.kana)).filter(w => !w.kana.includes(' '));
  const w = pick(cands.length ? cands : ADJ), right = w.ro;
  const mut = new Set(); const bad = r => r.replace(/ō/g, 'o').replace(/ū/g, 'u').replace(/ē/g, 'e').replace(/ī/g, 'i');
  mut.add(bad(right)); mut.add(right.replace(/kk/g, 'k').replace(/tt/g, 't').replace(/ss/g, 's').replace(/pp/g, 'p')); mut.add(right.replace(/ky/g, 'kiy').replace(/sh/g, 'si').replace(/ch/g, 'ti').replace(/j/g, 'zy'));
  mut.add(right.replace(/o/, 'ō')); mut.add(right.replace(/i(?=[^i]*$)/, 'ī'));
  const wr = [...mut].filter(x => x !== right && x.length).slice(0, 3);
  if (wr.length < 2) return genPron();
  return mkChoice({ key:'pron|read|' + w.key, game:'pron', label:'🔤 Which romaji matches the sound?', big:() => `<span class="jp">${jpFmt(w.kana, w.kanji)}</span>`, bigCls:'txt', hearBtn:w.kana, cols:2,
    fb:() => `<div class="ans">${esc(w.kana)} = <b>${esc(right)}</b></div><div class="why">A bar (ō) = hold it long · double letter (kk, tt) = small っ pause.</div>`, sayAfter:w.kana, words:['pron'] },
    { html:() => `<span class="lay"><span class="jp" style="font-size:1.4em">${esc(right)}</span></span>` }, wr.map(x => ({ html:() => `<span class="lay"><span class="jp" style="font-size:1.4em">${esc(x)}</span></span>` })));
}

/* ---------- registry of games ---------- */
const GAMES = [
  { id:'sentence', name:'Sentence Train', emoji:'🚂', color:'#ffd9a8', tag:'Build sentences: SUBJECT + は + describing word', gen:genSentence, quest:true, star:true },
  { id:'subject', name:'Subject Spotlight', emoji:'🔦', color:'#cfe0ff', tag:'Find the subject! Who or what is it about?', gen:genSubject, quest:true, star:true },
  { id:'past', name:'Past-Tense Time Machine', emoji:'⏪', color:'#e3d8ff', tag:'is · is not · was · wasn’t', gen:genPast, quest:true },
  { id:'picture', name:'Picture Pop', emoji:'🫧', color:'#c9f2f0', tag:'See a picture, pop the right word', gen:genPicture, quest:true },
  { id:'read', name:'Reading Rocket', emoji:'🚀', color:'#ffd5ea', tag:'Read the Japanese, find the picture', gen:genRead, quest:true },
  { id:'listen', name:'Sound Detective', emoji:'🎧', color:'#fff0a8', tag:'Listen, then choose', gen:genListen, quest:true, voice:true },
  { id:'spell', name:'Kana Builder', emoji:'🧱', color:'#c9f2c7', tag:'Spell words with kana tiles', gen:genSpell, quest:true },
  { id:'team', name:'Team い or Team な?', emoji:'🏷️', color:'#d9d2ff', tag:'Sort describing words', gen:genTeam, quest:true },
  { id:'amount', name:'Takusan or Sukoshi', emoji:'🍪', color:'#ffe0b8', tag:'A lot or a little?', gen:genAmount, quest:true },
  { id:'verb', name:'Verb Dash', emoji:'🏃', color:'#ffcfc7', tag:'ます · ました · ません · ませんでした', gen:genVerb, quest:true },
  { id:'kanji', name:'Kanji Quest', emoji:'🈶', color:'#f3e0c2', tag:'Read & match kanji', gen:genKanji, quest:true },
  { id:'kanaquiz', name:'Kana Quiz', emoji:'🔤', color:'#d4f0d4', tag:'Hiragana & katakana', gen:genKanaQuiz, quest:true },
  { id:'pron', name:'Sound Rules Quiz', emoji:'🎤', color:'#ffe9a8', tag:'Long vowels, small っ, は=wa…', gen:genPron, quest:true },
  { id:'memory', name:'Memory Match', emoji:'🃏', color:'#cfe9ff', tag:'Flip cards, find pairs', special:true },
  { id:'write', name:'Writing Dojo', emoji:'✍️', color:'#ffd9d9', tag:'Trace & write Japanese', special:true }
];
const gameById = id => GAMES.find(g => g.id === id);

/* ---------- round builder: fresh questions, never the same set twice ---------- */
const avgStrength = ids => { const a = (ids || []).map(strength); return a.length ? a.reduce((x, y) => x + y, 0) / a.length : 2; };
function collect(gen, want){
  const cand = new Map(); let tries = 0;
  while (cand.size < want && tries++ < want * 12){ let q; try { q = gen(); } catch (e) { console.error(e); continue; } if (q && !cand.has(q.key)) cand.set(q.key, q); }
  return [...cand.values()];
}
function buildRound(gen, n = 10, exclude = new Set()){
  const all = collect(gen, Math.max(n * 8, 70)).filter(q => !exclude.has(q.key));
  const fresh = all.filter(q => !ST.seen[q.key]), chosen = [], f = fresh.slice();
  while (chosen.length < n && f.length){
    const ws = f.map(q => 1 + (5 - avgStrength(q.words)) * 0.9), tot = ws.reduce((a, b) => a + b, 0); let r = Math.random() * tot, i = 0;
    while (i < ws.length - 1 && (r -= ws[i]) > 0) i++;
    chosen.push(f.splice(i, 1)[0]);
  }
  if (chosen.length < n){ // pool used up: bring back the questions seen longest ago
    const old = all.filter(q => ST.seen[q.key]).sort((a, b) => ST.seen[a.key] - ST.seen[b.key]);
    chosen.push(...old.slice(0, n - chosen.length));
  }
  return shuffle(chosen);
}
function questGames(){ return GAMES.filter(g => g.quest && (!g.voice || TTS.can())); }
function buildQuest(n = 10){
  const gs = shuffle(questGames()), qs = [], used = new Set();
  for (let i = 0; i < n; i++){
    const g = gs[i % gs.length], q = buildRound(g.gen, 1, used)[0]; if (!q) continue; used.add(q.key); qs.push(q);
  }
  return qs;
}

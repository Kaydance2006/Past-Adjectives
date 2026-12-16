'use strict';
/* =====================================================================
   DATA: kana tables, romaji, words (adjectives / things / verbs), phrases
   ===================================================================== */

// ---------- romaji ----------
const SYL = {あ:'a',い:'i',う:'u',え:'e',お:'o',か:'ka',き:'ki',く:'ku',け:'ke',こ:'ko',さ:'sa',し:'shi',す:'su',せ:'se',そ:'so',
  た:'ta',ち:'chi',つ:'tsu',て:'te',と:'to',な:'na',に:'ni',ぬ:'nu',ね:'ne',の:'no',は:'ha',ひ:'hi',ふ:'fu',へ:'he',ほ:'ho',
  ま:'ma',み:'mi',む:'mu',め:'me',も:'mo',や:'ya',ゆ:'yu',よ:'yo',ら:'ra',り:'ri',る:'ru',れ:'re',ろ:'ro',わ:'wa',を:'o',ん:'n',
  が:'ga',ぎ:'gi',ぐ:'gu',げ:'ge',ご:'go',ざ:'za',じ:'ji',ず:'zu',ぜ:'ze',ぞ:'zo',だ:'da',ぢ:'ji',づ:'zu',で:'de',ど:'do',
  ば:'ba',び:'bi',ぶ:'bu',べ:'be',ぼ:'bo',ぱ:'pa',ぴ:'pi',ぷ:'pu',ぺ:'pe',ぽ:'po'};
const SMALLY = {'ゃ':'ya','ゅ':'yu','ょ':'yo'};
const MACRON = {a:'ā',i:'ī',u:'ū',e:'ē',o:'ō'};
const toHira = s => s.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));
const toKata = s => s.replace(/[ぁ-ゖ]/g, c => String.fromCharCode(c.charCodeAt(0) + 0x60));

function toRomaji(str){
  const s = toHira(str); let out = '', i = 0, dbl = false;
  while (i < s.length){
    const c = s[i], nx = s[i+1];
    if (c === ' ' ){ out += ' '; i++; continue; }
    if (c === '、'){ out += ','; i++; continue; }
    if (c === '。'){ out += '.'; i++; continue; }
    if (c === 'っ'){ dbl = true; i++; continue; }
    if (c === 'ー'){ out = out.replace(/([aiueo])$/, (m,v) => MACRON[v]); i++; continue; }
    let syl = SYL[c], adv = 1;
    if (!syl){ out += c; i++; continue; }
    if (nx && SMALLY[nx]){
      const y = SMALLY[nx];
      syl = /^(shi|chi|ji)$/.test(syl) ? syl.slice(0,-1) + y.slice(1) : syl.slice(0,-1) + y; adv = 2;
    }
    if (c === 'ん' && nx && /[あいうえおやゆよ]/.test(nx)) syl = "n'";
    // long vowels: おお おう うう ああ
    if (!dbl && ((c==='お'||c==='う') && /o$/.test(out) || (c==='う') && /u$/.test(out) || (c==='あ') && /a$/.test(out))){
      out = out.replace(/([aiueo])$/, (m,v) => MACRON[v]); i += adv; continue;
    }
    if (dbl){ syl = (syl.startsWith('ch') ? 't' : syl[0]) + syl; dbl = false; }
    out += syl; i += adv;
  }
  return out;
}
const MORA_SKIP = /[ゃゅょぁぃぅぇぉャュョァィゥェォ]/;
const moraCount = s => [...s].filter(c => !MORA_SKIP.test(c) && c !== ' ' && c !== '、' && c !== '。').length;
function moraSplit(s){ // ['べ','ん','きょ','う'] — each item is one beat
  const out = []; for (const c of s){ if (MORA_SKIP.test(c) && out.length) out[out.length-1] += c; else out.push(c); } return out;
}

// ---------- Kana tables ----------
const KANA_BASIC = [['あ','い','う','え','お'],['か','き','く','け','こ'],['さ','し','す','せ','そ'],['た','ち','つ','て','と'],
  ['な','に','ぬ','ね','の'],['は','ひ','ふ','へ','ほ'],['ま','み','む','め','も'],['や',null,'ゆ',null,'よ'],
  ['ら','り','る','れ','ろ'],['わ',null,null,null,'を'],['ん']];
const KANA_VOICED = [['が','ぎ','ぐ','げ','ご'],['ざ','じ','ず','ぜ','ぞ'],['だ','ぢ','づ','で','ど'],['ば','び','ぶ','べ','ぼ'],['ぱ','ぴ','ぷ','ぺ','ぽ']];
const KANA_BLEND = [['きゃ','きゅ','きょ'],['しゃ','しゅ','しょ'],['ちゃ','ちゅ','ちょ'],['にゃ','にゅ','にょ'],['ひゃ','ひゅ','ひょ'],
  ['みゃ','みゅ','みょ'],['りゃ','りゅ','りょ'],['ぎゃ','ぎゅ','ぎょ'],['じゃ','じゅ','じょ'],['びゃ','びゅ','びょ'],['ぴゃ','ぴゅ','ぴょ']];
const flat = rows => rows.flat().filter(Boolean);
const QUIZ_HIRA = [...flat(KANA_BASIC), ...flat(KANA_VOICED).filter(k => k !== 'ぢ' && k !== 'づ'), ...flat(KANA_BLEND)];
const QUIZ_HIRA_EASY = [...flat(KANA_BASIC), ...flat(KANA_VOICED).filter(k => k !== 'ぢ' && k !== 'づ')];

// ---------- registry ----------
const ADJ = [], NOUN = [], VERB = [], BYKEY = {};
const reg = o => (BYKEY[o.key] = o);
const CLASH = [['yasashii','kantan'],['taihen','muzukashii'],['omoshiroi','tanoshii'],['ureshii','tanoshii'],['kirei','ii'],['hima','genki']];

function adj(id, kana, kanji, en, e1, team, emoji, x = {}){
  const special = id === 'ii' ? 'よ' : id === 'kakkoii' ? 'かっこよ' : null;
  const o = { key:'adj:'+id, id, cat:'adj', kana, kanji, en, e1, team, emoji, ro: x.ro || toRomaji(kana),
    stem: team === 'i' ? (special || kana.slice(0,-1)) : kana,
    kstem: kanji ? (team === 'i' ? kanji.slice(0,-1) : kanji) : null, special: !!special, base: team === 'i' ? kana.slice(0,-1) : kana, ...x };
  if (id === 'ii'){ o.kstem = null; }
  ADJ.push(o); reg(o); return o;
}
function noun(id, kana, kanji, en, emoji, x = {}){
  const gl = x.gloss || en.replace(/^(the|my) /,'');
  const o = { key:'noun:'+id, id, cat:'noun', kana, kanji, en: gl, gloss: gl, enS: en, emoji, ro: x.ro || toRomaji(kana), ...x };
  NOUN.push(o); reg(o); return o;
}
function verb(id, kana, kanji, en, emoji, ms, msK, base, past, x = {}){
  const o = { key:'verb:'+id, id, cat:'verb', kana, kanji, en, emoji, ro: x.ro || toRomaji(kana), ms, msK, base, past, ...x };
  VERB.push(o); reg(o); return o;
}

// ---- Describing words (adjectives) ----
adj('takai','たかい','高い','expensive / tall','expensive','i','💰');
adj('yasui','やすい','安い','cheap','cheap','i','🏷️');
adj('atarashii','あたらしい','新しい','new','new','i','✨');
adj('furui','ふるい','古い','old','old','i','🏚️');
adj('atsui','あつい','暑い','hot (weather)','hot','i','🥵');
adj('samui','さむい','寒い','cold (weather)','cold','i','🥶');
adj('ookii','おおきい','大きい','big','big','i','🐘');
adj('chiisai','ちいさい','小さい','small','small','i','🐭');
adj('tanoshii','たのしい','楽しい','fun','fun','i','🎢');
adj('omoshiroi','おもしろい','面白い','interesting / funny','interesting','i','🤣');
adj('tsumaranai','つまらない',null,'boring','boring','i','🥱');
adj('muzukashii','むずかしい','難しい','difficult','difficult','i','🤯');
adj('yasashii','やさしい',null,'easy / kind','kind','i','🤗');
adj('kowai','こわい',null,'scary','scary','i','👻');
adj('ii','いい',null,'good','good','i','👍',{sneaky:'いい is secretly よい — it turns into よ!'});
adj('kakkoii','かっこいい',null,'cool','cool','i','😎',{sneaky:'かっこいい hides いい inside — it turns into かっこよ!'});
adj('isogashii','いそがしい','忙しい','busy','busy','i','🏃');
adj('ureshii','うれしい','嬉しい','happy / glad','happy','i','😄');
adj('kanashii','かなしい','悲しい','sad','sad','i','😢');
adj('itai','いたい','痛い','painful / it hurts','painful','i','🤕');
adj('oishii','おいしい',null,'tasty','tasty','i','😋');
adj('hima','ひま',null,'free (not busy)','free','na','🏖️');
adj('kirei','きれい',null,'pretty / clean','pretty','na','🌸',{sneaky:'きれい ends in い but it is a な-word!'});
adj('shizuka','しずか','静か','quiet','quiet','na','🤫');
adj('nigiyaka','にぎやか',null,'lively','lively','na','🎉');
adj('kantan','かんたん','簡単','easy / simple','easy','na','🧩');
adj('taihen','たいへん','大変','tough / hard work','tough','na','😫');
adj('genki','げんき','元気','energetic / well','energetic','na','💪');
const A = id => BYKEY['adj:'+id];

// ---- Things / people / places (SUBJECTS) ----
// en = how it reads in an English sentence. t = only used with this time (past/now)
noun('zou','ぞう',null,'the elephant','🐘',{kind:'animal'});
noun('nezumi','ねずみ',null,'the mouse','🐭',{kind:'animal'});
noun('inu','いぬ',null,'the dog','🐶',{kind:'animal'});
noun('kuruma','くるま',null,'the car','🚗',{kind:'thing'});
noun('tokei','とけい',null,'the watch','⌚',{kind:'thing',ro:'tokē'});
noun('kutsu','くつ',null,'the shoes','👟',{kind:'thing',plural:true});
noun('hon','ほん',null,'the book','📖',{kind:'thing',pl:'books',count:true});
noun('gohan','ごはん',null,'the meal','🍚',{kind:'food',gloss:'meal / rice'});
noun('keeki','ケーキ',null,'the cake','🍰',{kind:'food',mass:'cake'});
noun('kukkii','クッキー',null,'the cookie','🍪',{kind:'food',pl:'cookies',count:true});
noun('ringo','りんご',null,'the apple','🍎',{kind:'food',pl:'apples',count:true});
noun('mizu','みず',null,'the water','💧',{kind:'food',mass:'water'});
noun('tabemono','にほんの たべもの',null,'Japanese food','🍣',{kind:'food',ro:'nihon no tabemono',nospace:true,gloss:'Japanese food'});
noun('sensei','せんせい',null,'the teacher','👩‍🏫',{kind:'person',ro:'sensē'});
noun('gakkou','がっこう',null,'the school','🏫',{kind:'place'});
noun('heya','へや',null,'the room','🛏️',{kind:'place'});
noun('kurasu','クラス',null,'the class','🎒',{kind:'place'});
noun('shukudai','しゅくだい',null,'the homework','📒',{kind:'thing'});
noun('tesuto','テスト',null,'the test','📝',{kind:'thing'});
noun('eiga','えいが',null,'the movie','🎬',{kind:'thing',ro:'eiga'});
noun('machi','まち',null,'the town','🏘️',{kind:'place'});
noun('tomodachi','ともだち',null,'my friend','🧑‍🤝‍🧑',{kind:'person'});
noun('watashi','わたし',null,'I','🙋',{kind:'person',i:true,gloss:'me / I'});
noun('tonari','となりの ひと',null,'my neighbor','🏡',{kind:'person',ro:'tonari no hito',gloss:'neighbor'});
noun('hawai','ハワイ',null,'Hawaii','🌺',{kind:'place'});
noun('toukyou','とうきょう',null,'Tokyo','🗼',{kind:'place'});
noun('kinou','きのう','昨日','yesterday','📅',{kind:'time',t:'past',ro:'kinō'});
noun('kyou','きょう','今日','today','🌞',{kind:'time',t:'now'});
noun('ototoi','おととい','一昨日','the day before yesterday','🗓️',{kind:'time',t:'past',gloss:'day before yesterday'});
noun('gakusei','がくせい',null,'the student','🎓',{kind:'person',noSubj:true});
noun('ame','あめ',null,'the rain','🌧️',{kind:'thing',noSubj:true});
const N = id => BYKEY['noun:'+id];
// The "who/what is it about?" words used for sentences (each with sensible describing words).
// "adj:english" = use that English word in the translation.
const PAIRS = {
  zou:'ookii kowai yasashii:kind ii kakkoii', nezumi:'chiisai kowai yasashii:kind ii', inu:'kowai ookii chiisai genki yasashii:kind kakkoii ii',
  kuruma:'atarashii furui takai yasui ookii chiisai kakkoii ii', tokei:'takai yasui atarashii furui ookii chiisai kakkoii ii',
  kutsu:'atarashii furui takai yasui ookii chiisai kakkoii ii', hon:'omoshiroi tsumaranai muzukashii kantan yasashii:easy atarashii furui takai yasui ii',
  gohan:'oishii takai yasui ii', keeki:'oishii takai yasui ookii chiisai ii', ringo:'oishii yasui takai ookii chiisai',
  tabemono:'oishii takai yasui ii', sensei:'yasashii:kind kowai isogashii genki kakkoii omoshiroi:funny hima ii',
  gakkou:'ookii chiisai atarashii furui kirei:clean shizuka nigiyaka tanoshii ii', heya:'kirei:clean ookii chiisai atarashii furui shizuka atsui samui',
  kurasu:'omoshiroi tanoshii tsumaranai nigiyaka shizuka muzukashii kantan taihen ii', shukudai:'muzukashii yasashii:easy kantan taihen tsumaranai omoshiroi',
  tesuto:'muzukashii yasashii:easy kantan taihen', eiga:'omoshiroi tsumaranai kowai ii kanashii tanoshii',
  machi:'shizuka nigiyaka kirei ookii chiisai atarashii furui ii', tomodachi:'genki hima isogashii yasashii:kind omoshiroi:funny kakkoii ureshii kanashii ii',
  watashi:'genki hima isogashii ureshii kanashii', tonari:'yasashii:kind genki shizuka isogashii kowai omoshiroi:funny',
  hawai:'atsui kirei nigiyaka shizuka ii tanoshii', toukyou:'nigiyaka ookii takai kirei isogashii ii omoshiroi',
  kinou:'atsui samui tanoshii isogashii taihen ii omoshiroi tsumaranai', ototoi:'atsui samui tanoshii isogashii taihen ii omoshiroi tsumaranai',
  kyou:'atsui samui tanoshii isogashii taihen ii omoshiroi hima'
};
const SUBJECTS = Object.keys(PAIRS).map(id => N(id));

// ---- Verbs (from the picture cards) ----  verb(id, kana, kanji, en, emoji, masuStem, masuStemKanji, englishBase, englishPast)
verb('hanasu','はなす','話す','to talk','🗣️','はなし','話し','talk','talked');
verb('kau','かう','買う','to buy','🛒','かい','買い','buy','bought',{obj:'hon kutsu kuruma tokei keeki ringo kukkii'});
verb('yomu','よむ','読む','to read','📖','よみ','読み','read','read',{obj:'hon'});
verb('kaku','かく','書く','to write','✏️','かき','書き','write','wrote',{obj:'hon'});
verb('kuru','くる','来る','to come','🚪','き','来','come','came');
verb('matsu','まつ','待つ','to wait','⏳','まち','待ち','wait','waited');
verb('okiru','おきる','起きる','to wake up','⏰','おき','起き','wake up','woke up');
verb('wakaru','わかる',null,'to understand','💡','わかり',null,'understand','understood');
verb('suru','する',null,'to do','💻','し',null,'do','did',{obj:'shukudai tesuto'});
verb('toru','とる',null,'to take a photo','📷','とり',null,'take a photo','took a photo');
verb('aru','ある',null,'to have / there is','📚','あり',null,'have','had');
verb('neru','ねる','寝る','to sleep','😴','ね','寝','sleep','slept');
verb('kiku','きく','聞く','to listen','🎧','きき','聞き','listen','listened');
verb('kaeru','かえる','帰る','to go home','🏠','かえり','帰り','go home','went home');
verb('nomu','のむ','飲む','to drink','🥤','のみ','飲み','drink','drank',{obj:'mizu'});
verb('au','あう','会う','to meet','🤝','あい','会い','meet','met');
verb('taberu','たべる','食べる','to eat','🍽️','たべ','食べ','eat','ate',{obj:'keeki kukkii ringo gohan'});
verb('iku','いく','行く','to go','🚌','いき','行き','go','went');
verb('miru','みる','見る','to watch','👀','み','見','watch','watched',{obj:'eiga'});
verb('benkyou','べんきょうする','勉強する','to study','🧠','べんきょうし','勉強し','study','studied');
const V = id => BYKEY['verb:'+id];

ADJ.forEach(a => { a.clash = CLASH.filter(p => p.includes(a.id)).flat().filter(x => x !== a.id); });

// ---------- Phrases (listen & say) ----------
const PHRASES = [
 ['きのうは あつかったです。','Yesterday was hot.','🥵'],['おとといは たのしかったです。','The day before yesterday was fun.','🎢'],
 ['きのうは さむかったです。','Yesterday was cold.','🥶'],['テストは むずかしくなかったです。','The test was not difficult.','📝'],
 ['えいがは よくなかったです。','The movie was not good.','🎬'],['ぞうは おおきかったです。','The elephant was big.','🐘'],
 ['ねずみは おおきくなかったです。','The mouse was not big.','🐭'],['とけいは たかかったです。','The watch was expensive.','⌚'],
 ['きょうは ひまですか。','Are you free today?','🏖️'],['ええ、ひまです。','Yes, I am free.','👍'],['いいえ、ひまじゃないです。','No, I am not free.','🙅'],
 ['せんせいは やさしいですか。','Is the teacher kind?','👩‍🏫'],['がっこうは おおきいですか。','Is the school big?','🏫'],
 ['へやは きれいですか。','Is your room clean?','🛏️'],['にほんの たべものは おいしいですか。','Is Japanese food tasty?','🍣'],
 ['クラスは おもしろいですか。','Is the class interesting?','🎒'],['しゅくだいは むずかしいですか。','Is the homework hard?','📒'],
 ['あなたの まちは しずかですか。','Is your town quiet?','🏘️'],
 ['ともだちの へやは きれいです。でも、わたしの へやは きれいじゃないです。',"My friend's room is clean. But my room is not clean.",'🧑‍🤝‍🧑'],
 ['ともだちの くるまは いいです。でも、わたしの くるまは よくないです。',"My friend's car is good. But my car is not good.",'🚗'],
 ['テストは むずかしくないです。やさしいです。','The test is not hard. It is easy.','🧩'],
 ['ハワイは あつくないです。きれいです。','Hawaii is not hot. It is pretty.','🌺'],['とうきょうは にぎやかです。','Tokyo is lively.','🗼'],
 ['わたしの まちは しずかです。','My town is quiet.','🤫'],['クッキーを たくさん たべました。','I ate a lot of cookies.','🍪'],
 ['ケーキを すこし たべました。','I ate a little cake.','🍰'],['みずを すこし のみました。','I drank a little water.','💧'],
 ['りんごが たくさん あります。','There are a lot of apples.','🍎'],['ほんが すこし あります。','There are a few books.','📖'],
 ['とても きれいです。','It is very pretty.','🌸'],['すこし あついです。','It is a little hot.','🥵'],
 ['べんきょうしました。','I studied.','🧠'],['べんきょうしませんでした。',"I didn't study.",'🧠']
].map(([k,en,emoji]) => ({ kana:k, en, emoji, ro: phraseRomaji(k), key:'phrase:'+k }));
PHRASES.forEach(p => reg(p));
function phraseRomaji(k){
  const chunks = k.match(/[^ 、。]+[、。]*/g) || [];
  const words = chunks.map(ch => {
    const tail = (ch.match(/[、。]+$/) || [''])[0], body = ch.slice(0, ch.length - tail.length);
    const m = body.match(/^(.+)(は|を|が|の)$/);
    let r;
    if (body === 'いいえ') r = 'īe';
    else if (m) r = toRomaji(m[1]) + ' ' + ({は:'wa',を:'o',が:'ga',の:'no'})[m[2]];
    else r = toRomaji(body);
    return r + tail.replace(/、/g, ',').replace(/。/g, '.');
  });
  let r = words.join(' ');
  r = r.replace(/ja(nai|nakatta)/g, 'ja $1').replace(/([a-zāīūēō])(desuka)/g, '$1 desu ka').replace(/([a-zāīūēō])(desu|deshita)\b/g, '$1 $2')
       .replace(/([a-zāīūēō])ja (nai|nakatta)/g, '$1 ja $2').replace(/(enkyō)shi/g, '$1 shi').replace(/tokei/g, 'tokē').replace(/sensei/g, 'sensē');
  r = r.replace(/(^|[.] )([a-zāīūēō])/g, (m, a, b) => a + b.toUpperCase());
  return r;
}

// ---------- Pronunciation lessons ----------
const LESSONS = [
 { id:'vowels', emoji:'🅰️', title:'The 5 Vowel Sounds', kid:'Japanese has only 5 vowel sounds. They are short, crisp and NEVER change!',
   tip:'あ = "ah" (like father) · い = "ee" (like see) · う = "oo" (like food, lips relaxed) · え = "eh" (like pet) · お = "oh" (like go, but short)',
   ex:[['あ','a','ah'],['い','i','ee'],['う','u','oo'],['え','e','eh'],['お','o','oh'],['あい','ai','love'],['いえ','ie','house']] },
 { id:'beats', emoji:'🥁', title:'Every Beat is the Same Length', kid:'Say each little kana like one clap. In English we stretch some sounds — in Japanese every beat gets the SAME time. Tap the word to see the beats!',
   tip:'たかい = 3 beats (ta · ka · i). おおきい = 4 beats (o · o · ki · i). べんきょう = 4 beats (be · n · kyo · u). Little ゃゅょ stick to the kana before them. ん, っ and ー each get a full beat!',
   beat:true, ex:[['たかい','takai','expensive'],['おおきい','ōkii','big'],['がっこう','gakkō','school'],['べんきょう','benkyō','study'],['クッキー','kukkī','cookie'],['ありがとう','arigatō','thank you']] },
 { id:'long', emoji:'↔️', title:'Long Vowels — Hold It!', kid:'When you see a vowel twice (おお, おう, ええ, ああ, うう) or a katakana ー, hold the sound for TWO beats. A short vowel and a long vowel can be totally different words!',
   tip:'おおきい (ōkii) = hold the "o"! きょう (kyō) = today, きょ (kyo) is NOT a word. In romaji a bar on top (ō, ū, ē, ā, ī) means "hold it".',
   ex:[['おおきい','ōkii','big','おお'],['きのう','kinō','yesterday','う'],['きょう','kyō','today','う'],['とうきょう','Tōkyō','Tokyo','う'],['ケーキ','kēki','cake','ー'],['クッキー','kukkī','cookie','ー'],['せんせい','sensē','teacher','い'],['とけい','tokē','watch','い']] },
 { id:'small-tsu', emoji:'⏸️', title:'Small っ — The Tiny Pause', kid:'A small っ is a silent beat. Stop your mouth for a tiny moment, then say the next sound. Past tense is full of it: かった!',
   tip:'かた (kata) = shoulder, かった (katta) = won / was. Feel the stop before "ta": ka·(pause)·ta. つ is "tsu", but the SMALL っ is silent.',
   ex:[['かった','katta','won / bought','っ'],['あつかった','atsukatta','was hot','っ'],['おもしろかった','omoshirokatta','was fun','っ'],['がっこう','gakkō','school','っ'],['クッキー','kukkī','cookie','ッ'],['かっこいい','kakkoii','cool','っ']] },
 { id:'blends', emoji:'🔗', title:'Small ゃ ゅ ょ — Blends', kid:'Small ゃ ゅ ょ squish into the kana before them to make ONE beat: き + ょ = きょ (kyo).',
   tip:'Big や (ya) = 1 beat, small ゃ = joins the kana. きや = ki·ya (2 beats), きゃ = kya (1 beat). じゃない = "ja nai". しゅくだい = "shu·ku·da·i".',
   ex:[['きょう','kyō','today','ょ'],['しゅくだい','shukudai','homework','ゅ'],['じゃない','ja nai','is not','ゃ'],['じゃなかった','ja nakatta','was not','ゃ'],['べんきょう','benkyō','study','ょ'],['ちゃ','cha','cha!','ゃ']] },
 { id:'voiced', emoji:'🔸', title:'Dots ゛ and Circles ゜', kid:'Two little dots (てんてん) make a sound "buzzy": か → が, さ → ざ, た → だ, は → ば. A circle (まる) on は-row makes it "pop": は → ぱ.',
   tip:'Put your hand on your throat: か (ka) is quiet, が (ga) buzzes! ぱ (pa) pops a puff of air.',
   ex:[['か → が','ka → ga','',''],['た → だ','ta → da','',''],['は → ば → ぱ','ha → ba → pa','',''],['ともだち','tomodachi','friend','だ'],['ごはん','gohan','meal / rice','ご'],['ぞう','zō','elephant','ぞ']] },
 { id:'n', emoji:'🐝', title:'ん — Its Own Beat', kid:'ん is the only kana that is just a consonant. It is a full beat: hum "n" like a bee for one clap.',
   tip:'ほん = ho·n (2 beats), せんせい = se·n·se·i (4 beats). Before p, b, m it sounds like "m" — don’t worry, your mouth does it by itself!',
   ex:[['ほん','hon','book','ん'],['ごはん','gohan','meal / rice','ん'],['せんせい','sensē','teacher','ん'],['べんきょう','benkyō','study','ん'],['にほん','nihon','Japan','ん']] },
 { id:'particles', emoji:'🪄', title:'Magic Helper Words: は を へ', kid:'Three kana change their sound when they are helper words (particles)! は says "wa", を says "o", へ says "e".',
   tip:'Subject marker: きのうは = "kinō WA" (not "ha"). Object marker: ケーキを = "kēki O". Everywhere else は is "ha": はな (hana), ごはん (gohan).',
   ex:[['きのうは','kinō wa','yesterday (subject)','は'],['わたしは','watashi wa','I (subject)','は'],['ケーキを','kēki o','cake (object)','を'],['りんごが','ringo ga','apple (subject)','が'],['はな','hana','flower (normal は!)','は']] },
 { id:'desu', emoji:'🤫', title:'Whispered Vowels: です and ます', kid:'Japanese people whisper the "u" at the end of です and ます. It sounds like "dess" and "mass"!',
   tip:'です = "dess" · ます = "mass" · たべました = "tabemashta". The vowel i/u almost disappears between quiet sounds: すき = "ski".',
   ex:[['です','desu','is  (say "dess")','す'],['たべます','tabemasu','eat  (say "tabemass")','す'],['あついです','atsui desu','is hot','す'],['たかかったです','takakatta desu','was expensive','す']] },
 { id:'r', emoji:'🌀', title:'The Japanese R, and Friends', kid:'Japanese ら り る れ ろ is a quick flip of the tongue — like the "tt" in "butter" or a soft "d". つ = "tsu" (like "cats"), ふ = "fu" (blow softly, between f and h), し = "shi", ち = "chi".',
   tip:'ら = "la/da/ra" mixed. Say "butter" fast, then stop before the "b"… that tongue-tap is the Japanese R!',
   ex:[['ありがとう','arigatō','thank you','ら'],['つまらない','tsumaranai','boring','つ'],['ふるい','furui','old','ふ'],['あたらしい','atarashii','new','ら'],['むずかしい','muzukashii','difficult','ず']] }
];
const SOUND_PAIRS = [ // minimal pairs for listening quiz: [short, long/pause, meaning-short, meaning-long, rule]
 ['かた','かった','shoulder','won / was','small っ (pause)'],['おばさん','おばあさん','aunt','grandmother','long vowel'],
 ['おじさん','おじいさん','uncle','grandfather','long vowel'],['ゆき','ゆうき','snow','courage','long vowel'],
 ['ビル','ビール','building','beer','long ー'],['きて','きって','come!','stamp','small っ (pause)'],
 ['さか','さっか','slope','writer','small っ (pause)'],['ここ','こうこう','here','high school','long vowel']
];

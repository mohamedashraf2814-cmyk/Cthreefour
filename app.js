const app = document.getElementById('app');
const KEY = 'iot-alaa-quiz-v1';
const LETTERS = 'ABCDEFGHIJ';
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const store = {
  get() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } },
  set(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch {} }
};
const byId = Object.fromEntries(QUESTIONS.map(q => [q.id, q]));

// opts: اختيارات البداية. run: الاختبار الشغال (ids, i, picks, shown)
let opts = { sheet: 'all', type: 'all', mode: 'learn', order: 'shuffle', count: 'all', ...(store.get().opts || {}) };
let run = store.get().run || null;
if (run && !run.ids.every(id => byId[id])) run = null;
if (run && !run.steps) { run.steps = [...run.ids]; run.ans = run.ids.map(id => run.picks[id] || null); }
let picked = [], showAr = false, showAns = false, draft = '';
const TYPES = { mcq: 'اختياري', tf: 'صح وغلط', essay: 'تعريف' };

const save = () => store.set({ opts, run });
const pool = () => QUESTIONS.filter(q => (opts.sheet === 'all' || q.s == opts.sheet) && (opts.type === 'all' || q.t === opts.type || (opts.type === 'obj' && q.t !== 'essay')));
const size = () => opts.count === 'all' ? pool().length : Math.min(+opts.count, pool().length);
// التعريفات بتتصحح بتقييمك: [1] عرفتها، [0] لسه
const right = (q, p) => q.t === 'essay' ? !!p && p[0] === 1 : !!p && p.length === q.a.length && q.a.every(x => p.includes(x));
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const label = q => `${BANKS[q.s]} · ${TYPES[q.t]} · سؤال ${q.n}`;

function begin(ids, limit = ids.length, topic = null) {
  run = { ids: (opts.order === 'shuffle' ? shuffle([...ids]) : [...ids]).slice(0, limit), i: 0, picks: {}, ans: [], mode: topic ? 'learn' : opts.mode, topic, done: false };
  run.steps = [...run.ids];
  clear(); save(); render();
}
// بيسجّل الإجابة. في المذاكرة، السؤال الغلط بيرجع بعد 3 أسئلة لحد ما يتحل صح
function record(q, p) {
  const first = !run.picks[q.id] || run.mode === 'exam';
  if (first) run.picks[q.id] = p;
  const fresh = !run.ans[run.i];
  run.ans[run.i] = p;
  if (run.mode === 'learn' && fresh && !right(q, p)) run.steps.splice(Math.min(run.i + 4, run.steps.length), 0, q.id);
}
const isRepeat = () => run.steps.indexOf(run.steps[run.i]) < run.i;
// جمل زيادة لما نفس السؤال يتغلط فيه تاني، عشان الجملة ماتتكررش
const AGAIN = ['تاني؟ أنا نفسي مش مصدق. خدي وردة كمان.', 'المرة دي حلفت على المذاكرة، ومحلفتش على قلبي لأنه مضمون.', 'غلطتين في نفس المكان، وقلبي واقع في نفس المكان برضه: عندك.', 'لو الاعتذار بيتباع، كنت فلست النهارده عشانك.', 'هكتبها على السبورة مية مرة: مش هزعّل آلاء.', 'قوليلي أعمل إيه وأنا أعمله، بس ماتسكتيش.', 'التالتة تابتة، والرضا منك أحلى تابتة.', 'أنا والسؤال ده بينا تار، وإنتي القاضي.', 'سيبيني أغلط في الأسئلة وأصيب في حبك.', 'دمعة منك أغلى من مية سؤال، ماتزعليش.', 'هقعد أذاكر الجزء ده لحد ما تقولي كفاية.', 'أنا عنيد في الغلط، وعنيد أكتر في مصالحتك.', 'السؤال ده بيغير منك عشان بفكر فيكي وأنا بحله.', 'هات لي ملحق يا دكتور، قصدي يا آلاء.', 'كل ما أغلط أقول معلش، وكل ما أشوفك أقول الحمد لله.', 'لو زعلك له باب، أنا واقف قدامه بشوكولاتة.', 'هعمل خطة مذاكرة أول سطر فيها: راضي آلاء.', 'الذاكرة خانت مرتين، والقلب ولا مرة.', 'اعتبريها نكتة بايخة واضحكي.', 'إيدي سبقت دماغي، وقلبي سابق الاتنين عندك.', 'هصوم عن الغلط من بكرة، وأفطر على ابتسامتك.', 'ليكي عليا عزومة كشري عن كل غلطة.', 'اسندي عليا وأنا أسند على الكتاب، ونعدّيها سوا.', 'شكلي محتاج مدرسة خصوصي عينيها حلوة.', 'رفعت الراية البيضا، ومكتوب عليها اسمك.', 'مش هنام غير لما السؤال ده يتحل وإنتي ترضي.', 'لو العناد مادة، كنت جبت فيها امتياز، سامحي الطالب المتفوق.', 'بوّظت الحل ومابوّظتش الحب.', 'عديها المرة دي وخصميها من الآيس كريم بتاعي.', 'يا ريت الندم عليه درجات، كنت قفّلت المادة.'];
// رقم الغلطة المكررة في الاختبار كله، فكل واحدة تاخد جملة جديدة
const repeats = () => { const seen = new Set(); let n = 0; run.steps.slice(0, run.i + 1).forEach((id, i) => { const q = byId[id]; if (run.ans[i] && !right(q, run.ans[i])) { if (seen.has(id)) n++; seen.add(id); } }); return n; };
const missedBefore = q => run.steps.slice(0, run.i).some((id, i) => id === q.id && !right(q, run.ans[i]));
const sorry = q => run && !run.done && missedBefore(q) ? AGAIN[(repeats() - 1) % AGAIN.length] : q.g;
const folk = (q, ok) => `<div class="folk ${ok ? 'fok' : 'fno'}"><b>${ok ? '♥ يا آلاء' : 'سامحيني يا آلاء'}</b><p>${esc(ok ? q.f : sorry(q))}</p></div>`;
const clear = () => { picked = []; showAr = false; showAns = false; draft = ''; };

function home() {
  const group = (key, items) => `<div class="row">${items.map(([v, t]) => `<button data-opt="${key}" data-v="${v}" aria-pressed="${opts[key] == v}">${t}</button>`).join('')}</div>`;
  const n = size();
  const resume = run && !run.done;
  app.innerHTML = `<h1>اختبار IoT لعيون آلاء</h1><p>${QUESTIONS.length} سؤال من الأربع بنوك (ITN702) بالترجمة والشرح. كل إجابة صح كلمة حب لآلاء، وكل غلطة اعتذار ليها.</p>
  ${resume ? `<div class="card"><p><b>عندك اختبار ما خلصش:</b> وصلت لسؤال ${run.i + 1} من ${run.steps.length}.</p><button class="main" id="resume">كمّل</button></div>` : ''}
  <div class="card learn"><b>احفظ الأول</b><p>البنوك الأربعة متقسمة ${TOPICS.length} أجزاء، كل جزء بطريقة حفظ وجدول وأسئلته.</p><div class="row"><button class="main" data-study>افتح أجزاء الحفظ</button></div></div>
  <h2>البنك</h2>${group('sheet', [['all', 'الكل'], ...Object.entries(BANKS)])}
  <h2>نوع الأسئلة</h2>${group('type', [['all', 'الكل'], ['obj', 'اختياري + صح وغلط'], ['mcq', 'اختياري'], ['tf', 'صح وغلط'], ['essay', 'تعريفات']])}
  <h2>عدد الأسئلة</h2>${group('count', [['all', 'كلها'], ['10', '10'], ['20', '20'], ['40', '40']])}
  <h2>الطريقة</h2>${group('mode', [['learn', 'حفّظني: الغلط يرجعلك لحد ما يثبت'], ['exam', 'امتحان: النتيجة في الآخر']])}
  <h2>الترتيب</h2>${group('order', [['shuffle', 'عشوائي'], ['sheet', 'زي البنك']])}
  <div class="end"><button class="main" id="start">ابدأ (${n} سؤال)</button></div>`;
  app.querySelectorAll('[data-opt]').forEach(b => b.onclick = () => { opts[b.dataset.opt] = b.dataset.v; save(); home(); });
  app.querySelectorAll('[data-study]').forEach(b => b.onclick = () => { study(); scrollTo(0, 0); });
  document.getElementById('start').onclick = () => begin(pool().map(q => q.id), n);
  if (resume) document.getElementById('resume').onclick = () => { clear(); quiz(); };
}

function study() {
  const ts = TOPICS;
  app.innerHTML = `<div class="top"><button class="link" id="quit">الرئيسية</button></div>
  <h1>أجزاء الحفظ</h1><ol class="how"><li>جزء واحد في المرة: اقرا طريقة الحفظ والجدول.</li><li>دوس «غطّي المعاني» وقولها من دماغك.</li><li>اختبر نفسك في الجزء، وأعد الغلط بس.</li></ol>
  ${ts.map((t, i) => {
    const qs = QUESTIONS.filter(q => q.c === t.k), obj = qs.filter(q => q.t !== 'essay');
    return `<section class="card topic"><div class="tag">الجزء ${i + 1} من ${ts.length}</div><h2>${esc(t.t)}</h2><p class="story"><b>طريقة الحفظ:</b> ${esc(t.m)}</p>
    <dl>${t.r.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>
    <div class="end"><button class="main" data-quiz="${t.k}">اختبر نفسك (${obj.length} سؤال)</button><button data-hide aria-pressed="false">غطّي المعاني</button></div>
    <details><summary>أسئلة الجزء بإجاباتها</summary>${qs.map(q => `<div class="mini"><div class="tag">${label(q)}</div><div class="en">${esc(q.q)}</div>${q.t === 'essay' ? essayAnswer(q) : `<div class="res">${q.t === 'tf' ? q.o[q.a[0]][0] : q.a.map(i => LETTERS[i] + '. ' + esc(q.o[i][0])).join('<br>')}</div>`}<p><b>الشرح:</b> ${q.w}</p></div>`).join('')}</details></section>`;
  }).join('')}`;
  document.getElementById('quit').onclick = () => { home(); scrollTo(0, 0); };
  app.querySelectorAll('[data-quiz]').forEach(b => b.onclick = () => { const ids = QUESTIONS.filter(q => q.c === b.dataset.quiz && q.t !== 'essay').map(q => q.id); begin(ids, ids.length, b.dataset.quiz); scrollTo(0, 0); });
  app.querySelectorAll('[data-hide]').forEach(b => b.onclick = () => { const on = b.closest('.topic').classList.toggle('hidden'); b.setAttribute('aria-pressed', on); b.textContent = on ? 'اظهر المعاني' : 'غطّي المعاني'; });
  app.querySelectorAll('.topic dl > div').forEach(d => d.onclick = () => d.classList.toggle('peek'));
}

const essayAnswer = q => `<div class="ans">${q.k.map(([en, ar]) => (en[0] === '>' ? `<pre>${esc(en.slice(1))}</pre>` : `<div class="en">${esc(en)}</div>`) + (ar ? `<div class="trl">${esc(ar)}</div>` : '')).join('')}</div>${q.x ? `<p class="note"><b>خد بالك:</b> ${esc(q.x)}</p>` : ''}`;
const options = (q, p, reveal, ar) => q.o.map((o, i) => {
  const on = p.includes(i);
  const cls = reveal ? (q.a.includes(i) ? 'ok' : on ? 'no' : '') : '';
  return `<button data-i="${i}" class="${cls}" aria-pressed="${on}" ${reveal ? 'disabled' : ''}><span>${q.t === 'tf' ? (i ? '✗' : '✓') : LETTERS[i]}</span><span>${esc(o[0])}${ar ? `<small>${esc(o[1])}</small>` : ''}</span></button>`;
}).join('');
const answerText = q => q.t === 'tf' ? q.o[q.a[0]][0] : q.a.map(i => LETTERS[i]).join(', ');
// الشرح المفصّل بيظهر لما الحل يبقى غلط بس
const names = (q, xs) => xs.map(i => `<bdi>${esc(q.o[i][0])}</bdi>`).join('، ');
const detail = (q, p) => {
  const miss = q.t === 'mcq' && p ? q.a.filter(i => !p.includes(i)) : [], extra = q.t === 'mcq' && p ? p.filter(i => !q.a.includes(i)) : [];
  return `<div class="detail"><b>الشرح بالتفصيل</b>${extra.length ? `<p>اخترت غلط: ${names(q, extra)}</p>` : ''}${miss.length ? `<p>${q.ms ? 'فاتك' : 'الصح'}: ${names(q, miss)}</p>` : ''}<p>${esc(q.d)}</p></div>`;
};
// ترجمة السؤال مستخبية ورا زرار
const trans = q => `<details class="trans"${showAr ? ' open' : ''}><summary>ترجمة السؤال</summary><p class="tr">${esc(q.ar)}</p></details>`;
const explain = q => `<p><b>الشرح:</b> ${q.w}</p>`;

function essay(q) {
  const saved = run.ans[run.i], open = showAns || !!saved;
  app.innerHTML = `${head(q, saved)}
  <div class="card"><div class="tag">${label(q)}</div><div class="q">${esc(q.q)}</div>
  ${trans(q)}
  ${open && !draft ? '' : `<label for="draft">اكتب إجابتك الأول (اختياري)</label><textarea id="draft" dir="ltr" rows="5"></textarea>`}
  ${open ? `<h2>الإجابة</h2>${essayAnswer(q)}${explain(q)}${saved ? (right(q, saved) ? '' : detail(q)) + folk(q, right(q, saved)) : '<div class="v">قيّم نفسك بصراحة: كنت عارفها؟</div>'}
  <div class="end">${saved ? '<button class="main" id="next">اللي بعده</button>' : '<button class="main" id="knew">عرفتها</button><button id="notyet">لسه محتاجة مراجعة</button>'}${run.i ? '<button id="prev">السابق</button>' : ''}</div>`
  : `<div class="end"><button class="main" id="show">اعرض الإجابة</button>${run.i ? '<button id="prev">السابق</button>' : ''}</div>`}</div>`;
  const on = (id, f) => { const el = document.getElementById(id); if (el) el.onclick = f; };
  const ta = document.getElementById('draft');
  if (ta) { ta.value = draft; ta.oninput = () => { draft = ta.value; }; }
  on('quit', home); keepTrans(); on('show', () => { showAns = true; quiz(); });
  const grade = v => { record(q, [v]); save(); quiz(); const nx = document.getElementById('next'); nx.scrollIntoView({ block: 'nearest' }); nx.focus({ preventScroll: true }); };
  on('knew', () => grade(1)); on('notyet', () => grade(0)); on('next', () => move(1)); on('prev', () => move(-1));
}

// لو فتح الترجمة تفضل مفتوحة لحد السؤال اللي بعده
function keepTrans() { const t = app.querySelector('.trans'); t.ontoggle = () => { showAr = t.open; }; }

function head(q, saved) {
  const score = run.ids.filter(id => right(byId[id], run.picks[id])).length;
  return `<div class="top"><button class="link" id="quit">الرئيسية</button><span>${run.i + 1} من ${run.steps.length}</span>${run.mode === 'learn' ? `<span class="good">من أول مرة: ${score}</span>` : '<span>امتحان</span>'}</div>
  <div class="bar"><i style="width:${(run.i + (saved ? 1 : 0)) / run.steps.length * 100}%"></i></div>`;
}

function quiz() {
  if (byId[run.steps[run.i]].t === 'essay') return essay(byId[run.steps[run.i]]);
  const q = byId[run.steps[run.i]], saved = run.ans[run.i], reveal = run.mode === 'learn' && !!saved;
  const p = saved || picked, last = run.i === run.steps.length - 1, multi = q.ms || q.a.length > 1;
  app.innerHTML = `${head(q, saved)}
  <div class="card"><div class="tag">${label(q)}${multi ? ' · اختار كل الصح' : ''}${isRepeat() ? ' · <span class="bad">رجعتلك تاني</span>' : ''}</div><div class="q">${esc(q.q)}</div>
  ${trans(q)}
  <div class="op">${options(q, p, reveal, reveal)}</div>
  <div aria-live="polite">${reveal ? `<div class="v ${right(q, saved) ? 'good' : 'bad'}">${right(q, saved) ? 'إجابة صح' : `الصح: <bdi>${answerText(q)}</bdi>`}</div>${folk(q, right(q, saved))}<p><b>الشرح:</b> ${q.w}</p>${right(q, saved) ? '' : detail(q, saved) + '<p class="note">السؤال ده هيرجعلك بعد شوية لحد ما تحله صح.</p>'}` : ''}</div>
  <div class="end"><button class="main" id="next" ${reveal || p.length ? '' : 'disabled'}>${run.mode === 'learn' && !reveal ? 'تأكيد' : last ? 'النتيجة' : 'السؤال اللي بعده'}</button>
  ${run.i ? '<button id="prev">السابق</button>' : ''}</div></div>`;
  document.getElementById('quit').onclick = home;
  keepTrans();
  app.querySelectorAll('.op button').forEach(b => b.onclick = () => {
    const i = +b.dataset.i;
    let sel = [...p];
    if (!multi) sel = [i];
    else if (sel.includes(i)) sel = sel.filter(x => x !== i);
    else sel.push(i);
    picked = sel;
    if (run.mode === 'exam') { delete run.picks[q.id]; run.ans[run.i] = null; }
    if (run.mode === 'learn' && !multi) { record(q, sel); picked = []; save(); }
    quiz();
    const f = app.querySelector(run.ans[run.i] ? '#next' : `.op [data-i="${i}"]`); if (f) f.focus({ preventScroll: true });
  });
  document.getElementById('next').onclick = () => {
    if (!reveal) { record(q, p); picked = []; save(); if (run.mode === 'learn') return quiz(); }
    move(1);
  };
  const prev = document.getElementById('prev');
  if (prev) prev.onclick = () => { if (run.mode === 'exam' && picked.length) record(q, picked); move(-1); };
}

function move(d) {
  clear();
  if (run.i + d >= run.steps.length) run.done = true; else run.i += d;
  save(); render(); scrollTo(0, 0);
}

function result() {
  const qs = run.ids.map(id => byId[id]), ok = qs.filter(q => right(q, run.picks[q.id])), wrong = qs.filter(q => !ok.includes(q));
  const groups = Object.keys(BANKS).map(Number).flatMap(s => Object.keys(TYPES).map(t => [s, t])).map(([s, t]) => { const g = qs.filter(q => q.s === s && q.t === t); return [`${BANKS[s]} ${TYPES[t]}`, g.filter(q => ok.includes(q)).length, g.length]; }).filter(g => g[2]);
  app.innerHTML = `<h1>النتيجة</h1><div class="card"><div class="score">${ok.length}/${qs.length}</div><p>${Math.round(ok.length / qs.length * 100)}%${run.mode === 'learn' ? ' من أول مرة' : ''}${wrong.length ? (run.mode === 'learn' ? `. وباقي الـ ${wrong.length} رجعوا لحد ما ثبتوا، راجعهم تحت.` : `. راجع ${wrong.length} سؤال تحت.`) : '. كله صح!'}</p>${qs.some(q => q.t === 'essay') ? '<p class="note">درجة التعريفات حسب تقييمك لنفسك.</p>' : ''}
  ${groups.map(([n, a, b]) => `<div class="stat"><span>${n}</span><div class="bar"><i style="width:${a / b * 100}%"></i></div><bdi>${a}/${b}</bdi></div>`).join('')}
  <div class="end">${wrong.length ? '<button class="main" id="redo">أعد الغلط بس</button>' : ''}${run.topic ? '<button id="back">ارجع للحفظ</button>' : ''}<button id="home">اختبار جديد</button></div></div>
  ${ok.length ? `<details class="card rev"><summary>${ok.length} كلمة حب كسبتهم آلاء</summary>${ok.map(q => `<p class="love">♥ ${esc(q.f)}</p>`).join('')}</details>` : ''}
  ${wrong.length ? '<h2>الأسئلة الغلط</h2>' : ''}${wrong.map(q => `<div class="card rev"><div class="tag">${label(q)}</div><div class="q">${esc(q.q)}</div>${trans(q)}${q.t === 'essay' ? essayAnswer(q) : `<div class="op">${options(q, run.picks[q.id] || [], true, true)}</div>`}${folk(q, false)}<p><b>الشرح:</b> ${q.w}</p>${detail(q, run.picks[q.id])}</div>`).join('')}`;
  document.getElementById('home').onclick = () => { run = null; save(); home(); };
  const r = document.getElementById('redo'); if (r) r.onclick = () => begin(wrong.map(q => q.id), wrong.length, run.topic);
  const bk = document.getElementById('back'); if (bk) bk.onclick = () => { study(); scrollTo(0, 0); };
}

function render() { !run ? home() : run.done ? result() : quiz(); }
run && run.done ? result() : home();

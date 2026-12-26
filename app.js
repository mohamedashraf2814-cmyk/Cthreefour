const app = document.getElementById('app');
const KEY = 'ccna2-quiz-v1';
const LETTERS = 'ABCDEF';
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
const TYPES = { mcq: 'اختياري', tf: 'صح وغلط', essay: 'مقالي' };

const save = () => store.set({ opts, run });
const pool = () => QUESTIONS.filter(q => (opts.sheet === 'all' || q.s == opts.sheet) && (opts.type === 'all' || q.t === opts.type || (opts.type === 'obj' && q.t !== 'essay')));
const size = () => opts.count === 'all' ? pool().length : Math.min(+opts.count, pool().length);
// المقالي بيتصحح بتقييمك: [1] عرفتها، [0] لسه
const right = (q, p) => q.t === 'essay' ? !!p && p[0] === 1 : !!p && p.length === q.a.length && q.a.every(x => p.includes(x));
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const label = q => `شيت ${q.s} · ${TYPES[q.t]} · سؤال ${q.n}`;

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
const PRAISE = ['الله ينوّر!', 'عاش!', 'تمام أوي!', 'حلاوتك!', 'كده تسلم إيدك!'];
const folk = (q, ok) => `<div class="folk ${ok ? 'fok' : 'fno'}"><b>${ok ? 'ثبّتها في دماغك:' : 'ولا يهمك، احفظها كده:'}</b><p>${q.f ? esc(q.f) : q.h}</p></div>`;
const clear = () => { picked = []; showAr = false; showAns = false; draft = ''; };

function home() {
  const group = (key, items) => `<div class="row">${items.map(([v, t]) => `<button data-opt="${key}" data-v="${v}" aria-pressed="${opts[key] == v}">${t}</button>`).join('')}</div>`;
  const n = size();
  const resume = run && !run.done;
  app.innerHTML = `<h1>اختبار CCNA 2</h1><p>${QUESTIONS.length} سؤال على شيت 1 و2 و3 و4: اختياري وصح وغلط ومقالي، بالترجمة والشرح.</p>
  ${resume ? `<div class="card"><p><b>عندك اختبار ما خلصش:</b> وصلت لسؤال ${run.i + 1} من ${run.steps.length}.</p><button class="main" id="resume">كمّل</button></div>` : ''}
  <div class="card learn"><b>احفظ الأول</b><p>الشيت متقسم أجزاء صغيرة، كل جزء بطريقة حفظ وجدول وأسئلته.</p><div class="row"><button class="main" data-study="1">احفظ شيت 1</button><button class="main" data-study="2">احفظ شيت 2</button></div></div>
  <h2>الشيت</h2>${group('sheet', [['all', 'الكل'], ['1', 'شيت 1'], ['2', 'شيت 2'], ['3', 'شيت 3'], ['4', 'شيت 4']])}
  <h2>نوع الأسئلة</h2>${group('type', [['all', 'الكل'], ['obj', 'اختياري + صح وغلط'], ['mcq', 'اختياري'], ['tf', 'صح وغلط'], ['essay', 'مقالي']])}
  <h2>عدد الأسئلة</h2>${group('count', [['all', 'كلها'], ['10', '10'], ['20', '20'], ['40', '40']])}
  <h2>الطريقة</h2>${group('mode', [['learn', 'حفّظني: الغلط يرجعلك لحد ما يثبت'], ['exam', 'امتحان: النتيجة في الآخر']])}
  <h2>الترتيب</h2>${group('order', [['shuffle', 'عشوائي'], ['sheet', 'زي الشيت']])}
  <div class="end"><button class="main" id="start">ابدأ (${n} سؤال)</button></div>`;
  app.querySelectorAll('[data-opt]').forEach(b => b.onclick = () => { opts[b.dataset.opt] = b.dataset.v; save(); home(); });
  app.querySelectorAll('[data-study]').forEach(b => b.onclick = () => { study(+b.dataset.study); scrollTo(0, 0); });
  document.getElementById('start').onclick = () => begin(pool().map(q => q.id), n);
  if (resume) document.getElementById('resume').onclick = () => { clear(); quiz(); };
}

function study(s) {
  const ts = TOPICS.filter(t => t.s === s);
  app.innerHTML = `<div class="top"><button class="link" id="quit">الرئيسية</button><div class="row">${[1, 2].map(x => `<button data-study="${x}" aria-pressed="${x === s}">شيت ${x}</button>`).join('')}</div></div>
  <h1>احفظ شيت ${s}</h1><ol class="how"><li>جزء واحد في المرة: اقرا طريقة الحفظ والجدول.</li><li>دوس «غطّي المعاني» وقولها من دماغك.</li><li>اختبر نفسك في الجزء، وأعد الغلط بس.</li></ol>
  ${ts.map((t, i) => {
    const qs = QUESTIONS.filter(q => q.c === t.k), obj = qs.filter(q => q.t !== 'essay');
    return `<section class="card topic"><div class="tag">الجزء ${i + 1} من ${ts.length}</div><h2>${esc(t.t)}</h2><p class="story"><b>طريقة الحفظ:</b> ${esc(t.m)}</p>
    <dl>${t.r.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>
    <div class="end"><button class="main" data-quiz="${t.k}">اختبر نفسك (${obj.length} سؤال)</button><button data-hide aria-pressed="false">غطّي المعاني</button></div>
    <details><summary>أسئلة الجزء بإجاباتها</summary>${qs.map(q => `<div class="mini"><div class="tag">${TYPES[q.t]} ${q.n}</div><div class="en">${esc(q.q)}</div>${q.t === 'essay' ? essayAnswer(q) : `<div class="res">${q.t === 'tf' ? q.o[q.a[0]][0] : q.a.map(i => LETTERS[i] + '. ' + esc(q.o[i][0])).join('<br>')}</div>`}<p><b>احفظها:</b> ${q.f ? esc(q.f) : q.h}</p></div>`).join('')}</details></section>`;
  }).join('')}`;
  document.getElementById('quit').onclick = () => { home(); scrollTo(0, 0); };
  app.querySelectorAll('[data-study]').forEach(b => b.onclick = () => study(+b.dataset.study));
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
const explain = q => `<p><b>الشرح:</b> ${q.w}</p><p class="hint"><b>احفظها:</b> ${q.h}</p>`;

function essay(q) {
  const saved = run.ans[run.i], open = showAns || !!saved;
  app.innerHTML = `${head(q, saved)}
  <div class="card"><div class="tag">${label(q)}</div><div class="q">${esc(q.q)}</div>
  ${showAr || open ? `<p class="tr">${esc(q.ar)}</p>` : '<button class="link" id="ar">اعرض الترجمة</button>'}
  ${open && !draft ? '' : `<label for="draft">اكتب إجابتك الأول (اختياري)</label><textarea id="draft" dir="ltr" rows="5"></textarea>`}
  ${open ? `<h2>الإجابة</h2>${essayAnswer(q)}${explain(q)}<div class="v">قيّم نفسك بصراحة: كنت عارفها؟</div>
  <div class="end"><button class="main" id="knew" aria-pressed="${!!saved && saved[0] === 1}">عرفتها</button><button id="notyet" aria-pressed="${!!saved && saved[0] === 0}">لسه محتاجة مراجعة</button>${run.i ? '<button id="prev">السابق</button>' : ''}</div>`
  : `<div class="end"><button class="main" id="show">اعرض الإجابة</button>${run.i ? '<button id="prev">السابق</button>' : ''}</div>`}</div>`;
  const on = (id, f) => { const el = document.getElementById(id); if (el) el.onclick = f; };
  const ta = document.getElementById('draft');
  if (ta) { ta.value = draft; ta.oninput = () => { draft = ta.value; }; }
  on('quit', home); on('ar', () => { showAr = true; quiz(); }); on('show', () => { showAns = true; quiz(); });
  on('knew', () => { record(q, [1]); move(1); }); on('notyet', () => { record(q, [0]); move(1); }); on('prev', () => move(-1));
}

function head(q, saved) {
  const score = run.ids.filter(id => right(byId[id], run.picks[id])).length;
  return `<div class="top"><button class="link" id="quit">الرئيسية</button><span>${run.i + 1} من ${run.steps.length}</span>${run.mode === 'learn' ? `<span class="good">من أول مرة: ${score}</span>` : '<span>امتحان</span>'}</div>
  <div class="bar"><i style="width:${(run.i + (saved ? 1 : 0)) / run.steps.length * 100}%"></i></div>`;
}

function quiz() {
  if (byId[run.steps[run.i]].t === 'essay') return essay(byId[run.steps[run.i]]);
  const q = byId[run.steps[run.i]], saved = run.ans[run.i], reveal = run.mode === 'learn' && !!saved;
  const p = saved || picked, last = run.i === run.steps.length - 1, multi = q.a.length > 1;
  const ar = showAr || reveal;
  app.innerHTML = `${head(q, saved)}
  <div class="card"><div class="tag">${label(q)}${multi ? ` · اختار ${q.a.length}` : ''}${isRepeat() ? ' · <span class="bad">رجعتلك تاني</span>' : ''}</div><div class="q">${esc(q.q)}</div>
  ${ar ? `<p class="tr">${esc(q.ar)}</p>` : '<button class="link" id="ar">اعرض الترجمة</button>'}
  <div class="op">${options(q, p, reveal, reveal)}</div>
  <div aria-live="polite">${reveal ? `<div class="v ${right(q, saved) ? 'good' : 'bad'}">${right(q, saved) ? PRAISE[run.i % PRAISE.length] : `الصح: <bdi>${answerText(q)}</bdi>`}</div>${folk(q, right(q, saved))}<p><b>الشرح:</b> ${q.w}</p>${right(q, saved) ? '' : '<p class="note">السؤال ده هيرجعلك بعد شوية لحد ما تحله صح.</p>'}` : ''}</div>
  <div class="end"><button class="main" id="next" ${reveal || p.length === q.a.length ? '' : 'disabled'}>${run.mode === 'learn' && !reveal ? 'تأكيد' : last ? 'النتيجة' : 'السؤال اللي بعده'}</button>
  ${run.i ? '<button id="prev">السابق</button>' : ''}</div></div>`;
  document.getElementById('quit').onclick = home;
  const arb = document.getElementById('ar'); if (arb) arb.onclick = () => { showAr = true; quiz(); };
  app.querySelectorAll('.op button').forEach(b => b.onclick = () => {
    const i = +b.dataset.i;
    let sel = [...p];
    if (!multi) sel = [i];
    else if (sel.includes(i)) sel = sel.filter(x => x !== i);
    else if (sel.length < q.a.length) sel.push(i);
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
  if (prev) prev.onclick = () => { if (run.mode === 'exam' && picked.length === q.a.length) record(q, picked); move(-1); };
}

function move(d) {
  clear();
  if (run.i + d >= run.steps.length) run.done = true; else run.i += d;
  save(); render(); scrollTo(0, 0);
}

function result() {
  const qs = run.ids.map(id => byId[id]), ok = qs.filter(q => right(q, run.picks[q.id])), wrong = qs.filter(q => !ok.includes(q));
  const groups = [1, 2, 3, 4].flatMap(s => Object.keys(TYPES).map(t => [s, t])).map(([s, t]) => { const g = qs.filter(q => q.s === s && q.t === t); return [`شيت ${s} ${TYPES[t]}`, g.filter(q => ok.includes(q)).length, g.length]; }).filter(g => g[2]);
  app.innerHTML = `<h1>النتيجة</h1><div class="card"><div class="score">${ok.length}/${qs.length}</div><p>${Math.round(ok.length / qs.length * 100)}%${run.mode === 'learn' ? ' من أول مرة' : ''}${wrong.length ? (run.mode === 'learn' ? `. وباقي الـ ${wrong.length} رجعوا لحد ما ثبتوا، راجعهم تحت.` : `. راجع ${wrong.length} سؤال تحت.`) : '. كله صح!'}</p>${qs.some(q => q.t === 'essay') ? '<p class="note">درجة المقالي حسب تقييمك لنفسك.</p>' : ''}
  ${groups.map(([n, a, b]) => `<div class="stat"><span>${n}</span><div class="bar"><i style="width:${a / b * 100}%"></i></div><bdi>${a}/${b}</bdi></div>`).join('')}
  <div class="end">${wrong.length ? '<button class="main" id="redo">أعد الغلط بس</button>' : ''}${run.topic ? '<button id="back">ارجع للحفظ</button>' : ''}<button id="home">اختبار جديد</button></div></div>
  ${wrong.length ? '<h2>الأسئلة الغلط</h2>' : ''}${wrong.map(q => `<div class="card rev"><div class="tag">${label(q)}</div><div class="q">${esc(q.q)}</div><p>${esc(q.ar)}</p>${q.t === 'essay' ? essayAnswer(q) : `<div class="op">${options(q, run.picks[q.id] || [], true, true)}</div>`}${folk(q, false)}<p><b>الشرح:</b> ${q.w}</p></div>`).join('')}`;
  document.getElementById('home').onclick = () => { run = null; save(); home(); };
  const r = document.getElementById('redo'); if (r) r.onclick = () => begin(wrong.map(q => q.id), wrong.length, run.topic);
  const bk = document.getElementById('back'); if (bk) bk.onclick = () => { study(TOPICS.find(t => t.k === run.topic).s); scrollTo(0, 0); };
}

function render() { !run ? home() : run.done ? result() : quiz(); }
run && run.done ? result() : home();

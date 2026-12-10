// ---------- study: set page, flashcards, learn, test, match ----------
// Shares globals with app.js (state, save, planHtml, planNextLesson, recordLesson, ...).
let session = null; // null on the set page; otherwise { kind: 'drill' | 'test' | 'match', ... }
let viewer = null; // the browsable flashcard deck on the set page
let matchTimer = null;

const byId = (id) => state.words.find((w) => w.id === id);
const STAR_PATH = 'M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3 6.1 20.6l1.3-6.6L2.5 9.4l6.6-.8z';
const starBtn = (w, cls = '') => `<button type="button" class="star-btn ${cls}${w.star ? ' on' : ''}" data-id="${w.id}" title="Star this term" aria-label="Star this term"><svg viewBox="0 0 24 24" width="22" height="22"><path d="${STAR_PATH}"/></svg></button>`;
const ARROW_L = '<svg viewBox="0 0 24 24" width="22" height="22"><path d="M15 5l-7 7 7 7"/></svg>';
const ARROW_R = '<svg viewBox="0 0 24 24" width="22" height="22"><path d="M9 5l7 7-7 7"/></svg>';
const SHUFFLE = '<svg viewBox="0 0 24 24" width="22" height="22"><path d="M3 7h4l10 10h4M3 17h4l3-3M14 10l3-3h4M18 4l3 3-3 3M18 14l3 3-3 3"/></svg>';

const MODE_TILES = [
  { m: 'cards', name: 'Flashcards', text: 'Flip each card and sort what you know from what you are still learning.' },
  { m: 'learn', name: 'Learn', text: 'Multiple choice first, then typing, until each term sticks.' },
  { m: 'test', name: 'Test', text: 'A practice test with true or false, multiple choice and written questions.' },
  { m: 'match', name: 'Match', text: 'Race the clock to pair every term with its meaning.' },
];

// ---------- selecting words ----------
function poolWords() {
  const s = state.study;
  return state.words.filter((w) => w.stage >= s.from && w.stage <= s.to && (!s.starred || w.star));
}

// Due and weakest words first; `focus` words (from the AI plan) go before everything else.
function pickWords(count, focus = []) {
  const now = Date.now(), pool = poolWords();
  const byBox = (a, b) => (a.box || 0) - (b.box || 0) || (a.due || 0) - (b.due || 0);
  const rest = [
    ...pool.filter((w) => (w.due || 0) <= now).sort(byBox),
    ...pool.filter((w) => (w.due || 0) > now).sort((a, b) => a.due - b.due),
  ].filter((w) => !focus.includes(w));
  return [...shuffle(focus.slice(0, count)), ...shuffle(rest.slice(0, Math.max(0, count - focus.length)))];
}

const pickDir = () => (state.study.dir === 'mixed' ? (Math.random() < 0.5 ? 'la-en' : 'en-la') : state.study.dir);

function makeOptions(w, dir) {
  const key = dir === 'la-en' ? 'meaning' : 'latin';
  const correct = w[key];
  const others = shuffle(state.words.filter((x) => x.id !== w.id && x[key] !== correct).map((x) => x[key]));
  return shuffle([correct, ...[...new Set(others)].slice(0, 3)]);
}

function grade(w, ok) {
  w.seen = (w.seen || 0) + 1;
  if (ok) { w.correct = (w.correct || 0) + 1; w.box = Math.min(5, (w.box || 0) + 1); } else w.box = 0;
  w.due = Date.now() + INTERVALS[w.box] * DAY;
  save();
}

function toggleStar(id) {
  const w = byId(id);
  if (!w) return;
  w.star = !w.star;
  save();
  document.querySelectorAll(`.star-btn[data-id="${id}"]`).forEach((b) => b.classList.toggle('on', !!w.star));
  const n = $('#star-n');
  if (n) n.textContent = state.words.filter((x) => x.star && x.stage >= state.study.from && x.stage <= state.study.to).length;
}

function wireStars(root) {
  root.querySelectorAll('.star-btn').forEach((b) => {
    b.onmousedown = (e) => e.preventDefault();
    b.onclick = (e) => { e.stopPropagation(); toggleStar(b.dataset.id); };
  });
}

// ---------- router ----------
function renderStudy() {
  clearInterval(matchTimer);
  if (!session) return renderHome();
  if (session.kind === 'match') return renderMatch();
  if (session.kind === 'test' && !session.submitted) return renderTest();
  renderQuestion();
}

// ---------- set page ----------
const flipHtml = (id, w, front, back) => `<div class="flip" id="${id}">${starBtn(w, 'card-star')}
  <div class="flip-inner"><div class="face"><div class="face-text">${esc(front)}</div><div class="face-sub">Click to flip</div></div>
  <div class="face back"><div class="face-text">${esc(back)}</div><div class="face-sub">Stage ${w.stage}</div></div></div></div>`;

function viewerList(pool) {
  const s = state.study;
  const key = [s.from, s.to, !!s.starred, pool.length].join('-');
  if (!viewer || viewer.key !== key) {
    const base = [...pool].sort((a, b) => a.stage - b.stage || a.latin.localeCompare(b.latin));
    const shuffled = !!viewer?.shuffled;
    viewer = { key, base, shuffled, list: shuffled ? shuffle([...base]) : base, i: Math.min(viewer?.i || 0, Math.max(0, base.length - 1)) };
  }
  return viewer.list;
}

function showViewerCard() {
  const w = viewer.list[viewer.i];
  const card = $('#v-card');
  const inner = $('.flip-inner', card);
  const la = state.study.dir !== 'en-la';
  inner.style.transition = 'none';
  card.classList.remove('flipped');
  $('.face:not(.back) .face-text', card).textContent = la ? w.latin : w.meaning;
  $('.face.back .face-text', card).textContent = la ? w.meaning : w.latin;
  $('.face.back .face-sub', card).textContent = `Stage ${w.stage}`;
  void inner.offsetWidth;
  inner.style.transition = '';
  $('#v-count').textContent = `${viewer.i + 1} / ${viewer.list.length}`;
  const star = $('.card-star', card);
  star.dataset.id = w.id;
  star.classList.toggle('on', !!w.star);
}
const moveViewer = (d) => {
  if (!viewer || !$('#v-card')) return;
  viewer.i = (viewer.i + d + viewer.list.length) % viewer.list.length;
  showViewerCard();
};
const flipViewer = () => $('#v-card')?.classList.toggle('flipped');

function renderHome() {
  const root = $('#tab-study');
  if (!state.words.length) {
    root.innerHTML = `<h2>No words yet</h2><p>Go to the <b>Import</b> tab to add your vocabulary list.</p>`;
    return;
  }
  const s = state.study, now = Date.now();
  const pool = poolWords();
  const list = viewerList(pool);
  const due = pool.filter((w) => (w.due || 0) <= now).length;
  const known = pool.filter((w) => (w.box || 0) >= 4).length;
  const stars = state.words.filter((w) => w.star && w.stage >= s.from && w.stage <= s.to).length;
  const w0 = list[viewer.i];
  const la = s.dir !== 'en-la';
  root.innerHTML = `
    <div class="setbar"><h2 class="set-title">${s.from === s.to ? `Stage ${s.from}` : `Stages ${s.from} to ${s.to}`}</h2>
      <div class="muted">${pool.length} terms &middot; ${due} due now &middot; ${known} well known</div></div>
    <div class="row">
      Stages <input id="s-from" type="number" min="1" value="${s.from}" style="width:64px"> to
      <input id="s-to" type="number" min="1" value="${s.to}" style="width:64px">
      <button class="btn secondary" id="s-current">Just stage ${state.currentStage}</button>
      <button class="btn secondary" id="s-upto">Stages 1 to ${state.currentStage}</button>
      <label class="check"><input type="checkbox" id="s-starred" ${s.starred ? 'checked' : ''}><span>Starred only (<span id="star-n">${stars}</span>)</span></label>
    </div>
    ${state.plan ? `<div class="plan"><h2>Plan for your next lesson</h2>${planHtml(state.plan)}</div>` : ''}
    <div class="modes">${MODE_TILES.map((t) => `<button class="mode" data-m="${t.m}" ${pool.length ? '' : 'disabled'}><b>${t.name}</b><span>${t.text}</span></button>`).join('')}</div>
    ${w0 ? `<div class="viewer">${flipHtml('v-card', w0, la ? w0.latin : w0.meaning, la ? w0.meaning : w0.latin)}
      <div class="vbar"><button class="icon-btn ${viewer.shuffled ? 'on' : ''}" id="v-shuffle" title="Shuffle">${SHUFFLE}</button>
        <div class="vnav"><button class="round" id="v-prev" aria-label="Previous">${ARROW_L}</button><span id="v-count">${viewer.i + 1} / ${list.length}</span><button class="round" id="v-next" aria-label="Next">${ARROW_R}</button></div>
        <span class="muted hint">Space flips, arrow keys move</span></div></div>`
      : `<p class="muted">${s.starred ? 'No starred terms in these stages. Star terms below or turn off Starred only.' : 'No terms in these stages.'}</p>`}
    <div class="row">
      <label>Direction <select id="s-dir">
        <option value="mixed">Both ways</option><option value="la-en">Latin to English</option><option value="en-la">English to Latin</option>
      </select></label>
      <label>Words per round <select id="s-count">
        <option value="10">10</option><option value="20">20</option><option value="40">40</option><option value="9999">all</option>
      </select></label>
      <span class="muted">Words you miss come back sooner; words you get right come back after longer gaps.</span>
    </div>
    <h2>Terms in this set</h2>
    <div class="terms">${viewer.base.map((w) => `<div class="term"><div class="t-latin">${esc(w.latin)}</div><div class="t-mean">${esc(w.meaning)}</div><span class="chip">stage ${w.stage}</span>${starBtn(w)}</div>`).join('')}</div>
    ${aiSettingsHtml()}`;
  wireAiSettings();
  wireStars(root);
  if (state.plan) $('#start-plan').onclick = startPlanned;
  $('#s-dir').value = s.dir; $('#s-count').value = String(s.count);
  $('#s-dir').onchange = (e) => { s.dir = e.target.value; save(); if (viewer.list.length) showViewerCard(); };
  $('#s-count').onchange = (e) => { s.count = +e.target.value; save(); };
  const readRange = () => { s.from = +$('#s-from').value || 1; s.to = +$('#s-to').value || s.from; };
  for (const id of ['s-from', 's-to']) $('#' + id).onchange = () => { readRange(); save(); renderStudy(); };
  $('#s-current').onclick = () => { s.from = s.to = state.currentStage; save(); renderStudy(); };
  $('#s-upto').onclick = () => { s.from = 1; s.to = state.currentStage; save(); renderStudy(); };
  $('#s-starred').onchange = (e) => { s.starred = e.target.checked; save(); renderStudy(); };
  root.querySelectorAll('.mode').forEach((b) => { b.onclick = () => startMode(b.dataset.m); });
  if (w0) {
    $('#v-card').onclick = flipViewer;
    for (const id of ['v-prev', 'v-next', 'v-shuffle']) $('#' + id).onmousedown = (e) => e.preventDefault();
    $('#v-prev').onclick = () => moveViewer(-1);
    $('#v-next').onclick = () => moveViewer(1);
    $('#v-shuffle').onclick = (e) => {
      viewer.shuffled = !viewer.shuffled;
      viewer.list = viewer.shuffled ? shuffle([...viewer.base]) : viewer.base;
      viewer.i = 0;
      e.currentTarget.classList.toggle('on', viewer.shuffled);
      showViewerCard();
    };
  }
}

function startMode(m) {
  const s = state.study;
  if (m === 'match') return startMatch();
  s.mode = m; save();
  if (m === 'test') return startTest();
  startSession();
}

// ---------- flashcards, learn, and the older multiple choice / typing drills ----------
function startSession() {
  const s = state.study;
  const focus = (state.plan?.focusIds || []).map(byId).filter(Boolean);
  const queue = pickWords(s.count, focus);
  if (state.plan) { state.plan = null; save(); }
  if (!queue.length) return renderStudy();
  session = {
    kind: 'drill', learn: s.mode === 'learn', queue, total: queue.length, done: 0, right: 0, wrong: [], retried: new Set(),
    i: 0, answered: false, flipped: false, results: new Map(), planned: false, qid: 0, step: new Map(), missed: new Set(),
    unit: s.mode === 'learn' ? 'terms learned without a miss' : 'answers correct',
  };
  renderStudy();
}

const curMode = () => (session.learn ? (session.step.get(session.queue[session.i].id) ? 'typed' : 'choice') : state.study.mode);
const proceed = (ok) => (session.learn ? learnAdvance(ok) : advance(ok));

function nextQuestion() {
  session.i++;
  session.answered = false; session.flipped = false; session.prompt = null; session.qid++;
  renderStudy();
}

function advance(ok) {
  const w = session.queue[session.i];
  grade(w, ok);
  session.results.set(w.id, ok && session.results.get(w.id) !== 'wrong' ? 'right' : 'wrong');
  session.done++;
  if (ok) session.right++;
  else {
    if (!session.wrong.includes(w)) session.wrong.push(w);
    if (!session.retried.has(w.id)) { session.retried.add(w.id); session.queue.push(w); session.total++; }
  }
  nextQuestion();
}

// Learn: each term is asked as multiple choice, then typed. A miss sends it back to the start and it comes up again soon.
function learnAdvance(ok) {
  const w = session.queue[session.i];
  const requeue = (gap) => session.queue.splice(Math.min(session.queue.length, session.i + 1 + gap), 0, w);
  if (!ok) {
    session.missed.add(w.id); session.step.set(w.id, 0);
    if (!session.wrong.includes(w)) session.wrong.push(w);
    requeue(3);
  } else if (!session.step.get(w.id)) {
    session.step.set(w.id, 1);
    requeue(4);
  } else {
    const clean = !session.missed.has(w.id);
    grade(w, clean);
    session.results.set(w.id, clean ? 'right' : 'wrong');
    session.done++;
    if (clean) session.right++;
  }
  nextQuestion();
}

function flipCard() {
  const c = $('#card');
  if (c) session.flipped = c.classList.toggle('flipped');
}

function renderQuestion() {
  if (session.i >= session.queue.length) return renderSummary();
  const w = session.queue[session.i];
  const mode = curMode();
  if (!session.prompt) {
    const dir = pickDir();
    session.prompt = { dir, options: mode === 'choice' ? makeOptions(w, dir) : null };
  }
  const { dir, options } = session.prompt;
  const q = dir === 'la-en' ? w.latin : w.meaning;
  const a = dir === 'la-en' ? w.meaning : w.latin;
  const pct = Math.round(((session.learn ? session.done : session.i) / (session.learn ? session.total : session.queue.length)) * 100);
  const label = session.learn ? `${session.done} of ${session.total} learned` : `${session.i + 1} of ${session.queue.length}`;
  $('#tab-study').innerHTML = `<div class="progress"><div style="width:${pct}%"></div></div>
    <div class="row"><span class="muted">${label} (stage ${w.stage})</span><button class="btn secondary" id="q-quit" style="margin-left:auto">End session</button></div>
    <div id="q-body"></div>`;
  $('#q-quit').onclick = () => { session = null; renderStudy(); };
  const body = $('#q-body');
  const qid = session.qid;
  const later = (fn) => setTimeout(() => { if (session && session.qid === qid && session.answered) fn(); }, 900);

  if (mode === 'cards') {
    body.innerHTML = `${flipHtml('card', w, q, a)}
      <div class="row grade-row"><button class="btn bad" id="miss">Still learning (left arrow)</button>
      <button class="btn good" id="got">Know (right arrow)</button></div>`;
    $('#card').onclick = flipCard;
    $('#miss').onclick = () => proceed(false);
    $('#got').onclick = () => proceed(true);
  } else if (mode === 'choice') {
    body.innerHTML = `<div class="qcard">${starBtn(w, 'card-star')}<div class="qprompt">${dir === 'la-en' ? 'Choose the meaning' : 'Choose the Latin'}</div><div class="big">${esc(q)}</div></div>
      <div class="choices">${options.map((o, n) => `<button data-n="${n}"><span class="num">${n + 1}</span>${esc(o)}</button>`).join('')}</div>
      <div id="fb"></div>`;
    body.querySelectorAll('.choices button').forEach((b) => {
      b.onclick = () => {
        if (session.answered) return;
        session.answered = true;
        const ok = options[+b.dataset.n] === a;
        session.lastOk = ok;
        b.classList.add(ok ? 'right' : 'wrong');
        if (!ok) body.querySelectorAll('.choices button').forEach((x) => { if (options[+x.dataset.n] === a) x.classList.add('right'); });
        if (ok) { $('#fb').innerHTML = '<div class="result ok">Correct</div>'; later(() => proceed(true)); }
        else { $('#fb').innerHTML = '<div class="result no">Not quite</div><div class="row"><button class="btn" id="next">Continue (Enter)</button></div>'; $('#next').onclick = () => proceed(false); }
      };
    });
  } else {
    body.innerHTML = `<div class="qcard">${starBtn(w, 'card-star')}<div class="qprompt">${dir === 'la-en' ? 'Type the English meaning' : 'Type the Latin (macrons optional)'}</div><div class="big">${esc(q)}</div></div>
      <input class="typed" id="typed" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Your answer">
      <div id="t-out"></div>`;
    const input = $('#typed');
    input.focus();
    input.onkeydown = (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      if (session.answered) return proceed(session.lastOk);
      const ok = dir === 'la-en' ? checkMeaning(input.value, a) : checkLatin(input.value, a);
      session.answered = true; session.lastOk = ok;
      input.readOnly = true;
      if (ok) { $('#t-out').innerHTML = `<div class="result ok">Correct: ${esc(a)}</div>`; later(() => proceed(true)); return; }
      $('#t-out').innerHTML = `<div class="result no">Not quite: ${esc(a)}</div>
        <div class="row"><button class="btn secondary" id="override">I was right</button><button class="btn" id="next">Continue (Enter)</button></div>`;
      $('#next').onclick = () => proceed(false);
      $('#override').onclick = () => proceed(true);
    };
  }
  wireStars(body);
}

// ---------- test ----------
const TEST_PATTERN = ['choice', 'written', 'tf', 'choice', 'written'];
const TEST_LABEL = { choice: 'Multiple choice', written: 'Written', tf: 'True or false' };

function startTest() {
  const words = pickWords(Math.min(state.study.count, 30));
  if (!words.length) return renderStudy();
  const qs = words.map((w, k) => {
    const dir = pickDir();
    const key = dir === 'la-en' ? 'meaning' : 'latin';
    let type = TEST_PATTERN[k % TEST_PATTERN.length];
    const others = [...new Set(state.words.filter((x) => x.id !== w.id && x[key] !== w[key]).map((x) => x[key]))];
    if (type === 'tf' && !others.length) type = 'written';
    const q = { w, dir, type, answer: undefined };
    if (type === 'choice') q.options = makeOptions(w, dir);
    if (type === 'tf') { q.truth = Math.random() < 0.5; q.shown = q.truth ? w[key] : others[Math.floor(Math.random() * others.length)]; }
    return q;
  });
  session = {
    kind: 'test', queue: words, qs, total: words.length, done: 0, right: 0, wrong: [], results: new Map(),
    i: 0, planned: false, submitted: false, restart: startTest, unit: 'questions correct',
  };
  renderStudy();
}

function renderTest() {
  const termOf = (q) => (q.dir === 'la-en' ? q.w.latin : q.w.meaning);
  $('#tab-study').innerHTML = `<div class="setbar"><h2 class="set-title">Test</h2><div class="muted">${session.qs.length} questions</div></div>
    ${session.qs.map((q, i) => `<div class="tq" data-i="${i}">
      <div class="muted">${i + 1} of ${session.qs.length} &middot; ${TEST_LABEL[q.type]}</div>
      ${q.type === 'tf'
        ? `<div class="tf"><div><div class="qprompt">Term</div><div class="big">${esc(termOf(q))}</div></div><div><div class="qprompt">Definition</div><div class="big">${esc(q.shown)}</div></div></div>
           <div class="choices"><button data-v="1">True</button><button data-v="0">False</button></div>`
        : `<div class="qprompt">${q.dir === 'la-en' ? 'What does it mean?' : 'What is the Latin?'}</div><div class="big">${esc(termOf(q))}</div>
           ${q.type === 'choice'
             ? `<div class="choices">${q.options.map((o, n) => `<button data-n="${n}">${esc(o)}</button>`).join('')}</div>`
             : '<input class="typed" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Your answer">'}`}
    </div>`).join('')}
    <div class="row"><button class="btn" id="t-submit">Submit test</button><button class="btn secondary" id="t-quit">Cancel</button></div>`;
  $('#t-quit').onclick = () => { session = null; renderStudy(); };
  document.querySelectorAll('.tq').forEach((box) => {
    const q = session.qs[+box.dataset.i];
    box.querySelectorAll('.choices button').forEach((b) => {
      b.onclick = () => {
        box.querySelectorAll('.choices button').forEach((x) => x.classList.remove('picked'));
        b.classList.add('picked');
        q.answer = q.type === 'tf' ? b.dataset.v === '1' : q.options[+b.dataset.n];
      };
    });
    const input = $('input', box);
    if (input) input.oninput = () => { q.answer = input.value; };
  });
  $('#t-submit').onclick = submitTest;
}

function submitTest() {
  const s = session;
  const rows = s.qs.map((q) => {
    const a = q.dir === 'la-en' ? q.w.meaning : q.w.latin;
    const term = q.dir === 'la-en' ? q.w.latin : q.w.meaning;
    let ok, said;
    if (q.type === 'tf') { ok = q.answer === q.truth; said = q.answer === undefined ? '' : q.answer ? 'True' : 'False'; }
    else if (q.type === 'choice') { ok = q.answer === a; said = q.answer || ''; }
    else { ok = !!q.answer && (q.dir === 'la-en' ? checkMeaning(q.answer, a) : checkLatin(q.answer, a)); said = q.answer || ''; }
    grade(q.w, ok);
    s.results.set(q.w.id, ok ? 'right' : 'wrong');
    s.done++;
    if (ok) s.right++; else s.wrong.push(q.w);
    const fix = q.type === 'tf' ? `${esc(term)} = ${esc(a)}` : esc(a);
    return `<div class="review ${ok ? 'ok' : 'no'}"><b>${esc(term)}</b> &middot; ${ok ? esc(q.type === 'tf' ? (q.truth ? 'true' : 'false') : a) : `answer: ${fix}`}${ok ? '' : `<span class="muted"> (you put: ${esc(said || 'nothing')})</span>`}</div>`;
  });
  s.review = `<div>${rows.join('')}</div>`;
  s.submitted = true; s.i = s.queue.length;
  renderStudy();
}

// ---------- match ----------
function startMatch() {
  if (poolWords().length < 2) return;
  session = { kind: 'match', phase: 'intro' };
  renderStudy();
}

const matchElapsed = (m) => (performance.now() - m.t0) / 1000 + m.penalty;

function renderMatch() {
  const m = session, root = $('#tab-study');
  if (m.phase === 'intro' || m.phase === 'done') {
    const best = state.matchBest;
    root.innerHTML = m.phase === 'intro'
      ? `<div class="match-card"><h2 class="set-title">Match</h2><p>Pair every term with its meaning as fast as you can. A wrong pick adds half a second.</p>
          ${best ? `<p class="muted">Your best time: ${best.toFixed(1)} seconds</p>` : ''}
          <div class="row"><button class="btn" id="m-start">Start game</button><button class="btn secondary" id="m-quit">Back</button></div></div>`
      : `<div class="match-card"><h2 class="set-title">${m.time.toFixed(1)} seconds</h2>
          <p>${m.record ? 'New best time!' : `Your best time: ${best.toFixed(1)} seconds`}</p>
          <div class="row"><button class="btn" id="m-start">Play again</button><button class="btn secondary" id="m-quit">Back</button></div></div>`;
    $('#m-quit').onclick = () => { session = null; renderStudy(); };
    $('#m-start').onclick = () => {
      const words = pickWords(6);
      const tiles = shuffle(words.flatMap((w) => [{ id: w.id, side: 'la', text: w.latin }, { id: w.id, side: 'en', text: w.meaning }]));
      Object.assign(m, { phase: 'play', tiles, left: words.length, sel: null, locked: false, penalty: 0, t0: performance.now() });
      renderStudy();
    };
    return;
  }
  root.innerHTML = `<div class="row"><span class="timer" id="m-time">0.0</span><span class="muted">${m.left} pairs left</span><button class="btn secondary" id="m-quit" style="margin-left:auto">Quit</button></div>
    <div class="match-grid">${m.tiles.map((t, k) => `<button class="tile${t.done ? ' gone' : ''}" data-k="${k}">${esc(t.text)}</button>`).join('')}</div>`;
  $('#m-quit').onclick = () => { session = null; renderStudy(); };
  matchTimer = setInterval(() => { const el = $('#m-time'); if (el) el.textContent = matchElapsed(m).toFixed(1); }, 100);
  root.querySelectorAll('.tile').forEach((b) => { b.onclick = () => matchClick(m, +b.dataset.k); });
}

function matchClick(m, k) {
  if (session !== m || m.locked || m.tiles[k].done) return;
  const grid = $('.match-grid');
  const el = (n) => grid.querySelector(`[data-k="${n}"]`);
  if (m.sel === null) { m.sel = k; el(k).classList.add('sel'); return; }
  if (m.sel === k) { el(k).classList.remove('sel'); m.sel = null; return; }
  const a = m.tiles[m.sel], b = m.tiles[k], first = m.sel;
  if (a.id === b.id && a.side !== b.side) {
    a.done = b.done = true; m.sel = null; m.left--;
    el(first).classList.add('gone'); el(k).classList.add('gone');
    const left = $('.row .muted'); if (left) left.textContent = `${m.left} pairs left`;
    if (!m.left) {
      clearInterval(matchTimer);
      m.time = matchElapsed(m);
      m.record = !state.matchBest || m.time < state.matchBest;
      if (m.record) { state.matchBest = m.time; save(); }
      setTimeout(() => { if (session === m) { m.phase = 'done'; renderStudy(); } }, 450);
    }
    return;
  }
  m.penalty += 0.5; m.locked = true;
  el(first).classList.add('bad'); el(k).classList.add('bad');
  setTimeout(() => {
    if (session !== m) return;
    for (const n of [first, k]) el(n)?.classList.remove('bad', 'sel');
    m.sel = null; m.locked = false;
  }, 450);
}

// ---------- summary ----------
function renderSummary() {
  const s = session;
  if (!s.recorded) { s.recorded = true; recordLesson(s); }
  const wrong = s.wrong;
  $('#tab-study').innerHTML = `<h2 class="set-title">Done</h2>
    <p>${s.right} of ${s.done} ${s.unit}.</p>
    ${s.review || (wrong.length ? `<p>Words to look at again:</p><table>${wrong.map((w) => `<tr><td>${esc(w.latin)}</td><td>${esc(w.meaning)}</td></tr>`).join('')}</table>` : '<p>No misses.</p>')}
    <div class="row"><button class="btn secondary" id="again">Another round</button><button class="btn secondary" id="back">Back</button></div>
    <div id="plan-out"></div>`;
  if (aiEnabled && !s.planned) {
    s.planned = true;
    $('#plan-out').innerHTML = '<p class="muted">Claude is planning your next lesson...</p>';
    planNextLesson(s.results).then((p) => {
      if (session !== s || !$('#plan-out')) return;
      $('#plan-out').innerHTML = p ? `<h2>Next lesson</h2>${planHtml(p)}` : '';
      if (p) $('#start-plan').onclick = startPlanned;
    }).catch((e) => {
      if (session === s && $('#plan-out')) $('#plan-out').innerHTML = `<p class="warn">Couldn't plan the next lesson: ${esc(e.message)}</p>`;
    });
  } else if (state.plan) {
    $('#plan-out').innerHTML = `<h2>Next lesson</h2>${planHtml(state.plan)}`;
    $('#start-plan').onclick = startPlanned;
  }
  $('#again').onclick = () => (s.restart || startSession)();
  $('#back').onclick = () => { session = null; renderStudy(); };
}

// ---------- keyboard ----------
document.addEventListener('keydown', (e) => {
  if (currentTab() !== 'study' || e.metaKey || e.ctrlKey || e.altKey) return;
  const tag = e.target.tagName;
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) return;
  if (tag === 'BUTTON' && (e.key === ' ' || e.key === 'Enter')) return;
  const flipKey = e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowUp' || e.key === 'ArrowDown';
  if (!session) {
    if (flipKey && $('#v-card')) { e.preventDefault(); flipViewer(); }
    else if (e.key === 'ArrowLeft') moveViewer(-1);
    else if (e.key === 'ArrowRight') moveViewer(1);
    return;
  }
  if (session.kind !== 'drill' || session.i >= session.queue.length) return;
  const mode = curMode();
  if (mode === 'cards') {
    if (flipKey) { e.preventDefault(); flipCard(); }
    else if (e.key === 'ArrowRight') proceed(true);
    else if (e.key === 'ArrowLeft') proceed(false);
  } else if (mode === 'choice') {
    if (/^[1-4]$/.test(e.key) && !session.answered) { const b = document.querySelector(`.choices button[data-n="${+e.key - 1}"]`); if (b) b.click(); }
    else if (e.key === 'Enter' && session.answered && !session.lastOk) proceed(false);
  }
});

const { norm, parseVocab, checkMeaning, checkLatin, meaningAnswers } = LV;
const $ = (sel, root = document) => root.querySelector(sel);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const DAY = 864e5;
const INTERVALS = [0, 1, 2, 4, 8, 16]; // days until a word is due again, by box

let state = { words: [], lessons: [], planLog: [], grammarProgress: {}, notes: '', currentStage: 14, study: { from: 1, to: 14, mode: 'cards', dir: 'mixed', count: 20 } };
let saveTimer;

async function load() {
  try {
    const saved = await (await fetch('/api/data')).json();
    if (saved.words) state = { ...state, ...saved, study: { ...state.study, ...saved.study } };
  } catch (_) {}
}
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => api('/api/data', 'PUT', state).catch(() => {}), 300);
}
async function api(url, method, body) {
  const res = await fetch(url, { method, headers: { 'x-requested-with': 'latin-vocab', 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const data = res.headers.get('content-type')?.includes('json') ? await res.json() : null;
  if (!res.ok) throw new Error(data?.error || `Request failed (${res.status})`);
  return data;
}
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ---------- AI help ----------
let aiEnabled = false;
const MAX_AI_WORDS = 800;
const daysAgo = (t) => Math.max(0, Math.round((Date.now() - t) / DAY));

const FORMAT_LABEL = { 'memory hook': 'Memory hook', 'mini story': 'Mini story', pattern: 'Pattern to notice', 'english derivatives': 'English derivatives', 'example sentences': 'Example sentences' };

// Every word he has, numbered for the model, with its history. Everything fits in a request
// (about 25 tokens a word); past MAX_AI_WORDS the words furthest from his current stage are left out.
function allWordsForAi(results) {
  const dist = (w) => Math.abs(w.stage - state.currentStage);
  let list = [...state.words].sort((a, b) => a.stage - b.stage || a.latin.localeCompare(b.latin));
  if (list.length > MAX_AI_WORDS) {
    const keep = new Set([...list].sort((a, b) => (results.has(b.id) - results.has(a.id)) || dist(a) - dist(b)).slice(0, MAX_AI_WORDS).map((w) => w.id));
    list = list.filter((w) => keep.has(w.id));
  }
  return list.map((w, k) => ({
    n: k + 1, id: w.id, latin: w.latin, meaning: w.meaning, stage: w.stage, box: w.box || 0,
    seen: w.seen || 0, missed: (w.seen || 0) - (w.correct || 0), result: results.get(w.id) || null,
  }));
}

// Everything besides the word list that the model should know about his learning.
function learnerContext() {
  const grammarDone = GRAMMAR.filter((t) => t.stage <= state.currentStage);
  return {
    notes: state.notes || '',
    lessons: (state.lessons || []).slice(-15).reverse().map((l) => ({ ...l, daysAgo: daysAgo(l.at) })),
    plans: (state.planLog || []).slice(-6).reverse().map((p) => ({ ...p, daysAgo: daysAgo(p.at) })),
    syllabus: SYLLABUS.filter((s) => s.stage <= state.currentStage).map((s) => `stage ${s.stage}: ${s.text}`),
    grammarCovered: grammarDone.map((t) => t.title),
    grammarPractice: Object.entries(state.grammarProgress || {}).map(([title, g]) => ({ title, ...g })),
  };
}

// Records a finished lesson so later plans can see how his sessions have gone over time.
function recordLesson(s) {
  const heads = (ws) => ws.map((w) => w.latin.split(',')[0]);
  state.lessons = [...(state.lessons || []), {
    at: Date.now(), from: state.study.from, to: state.study.to, mode: state.study.mode,
    right: s.right, total: s.done, missed: heads(s.wrong).slice(0, 12),
  }].slice(-30);
  save();
}

// Runs automatically when a lesson ends. Stores the model's plan for the next lesson in state.plan.
async function planNextLesson(results) {
  const words = allWordsForAi(results);
  if (!words.length) return null;
  const stages = state.words.map((w) => w.stage);
  const r = await api('/api/ai/lesson', 'POST', {
    words: words.map(({ id, ...rest }) => rest), stage: state.currentStage,
    stageMin: Math.min(...stages), stageMax: Math.max(...stages), context: learnerContext(),
  });
  const byN = new Map(words.map((w) => [w.n, w]));
  const p = r.plan;
  state.planLog = [...(state.planLog || []), {
    at: Date.now(), feedback: p.feedback,
    teach: p.teach.map((t) => ({ format: t.format, words: t.words.map((n) => byN.get(n).latin.split(',')[0]) })),
  }].slice(-10);
  state.plan = {
    feedback: p.feedback, stageFrom: p.stageFrom, stageTo: p.stageTo, mode: p.mode, direction: p.direction, count: p.count,
    focusIds: p.focus.map((n) => byN.get(n).id),
    teach: p.teach.map((t) => ({ format: t.format, text: t.text, words: t.words.map((n) => byN.get(n).latin.split(',')[0]) })),
  };
  save();
  return state.plan;
}

function planHtml(p) {
  const modeName = { cards: 'flashcards', choice: 'multiple choice', typed: 'typing' }[p.mode];
  return `<div class="banner"><div style="white-space:pre-wrap">${esc(p.feedback)}</div></div>
    ${p.teach.map((t) => `<div class="banner"><b>${esc(FORMAT_LABEL[t.format] || t.format)}</b>${t.words.length ? ` <span class="muted">(${esc(t.words.join(', '))})</span>` : ''}
      <div style="white-space:pre-wrap;margin-top:4px">${esc(t.text)}</div></div>`).join('')}
    <p class="muted">Next lesson: stages ${p.stageFrom} to ${p.stageTo}, ${modeName}, ${p.count} words. Written by AI; check forms against your book.</p>
    <button class="btn" id="start-plan">Start next lesson</button>`;
}

function startPlanned() {
  const p = state.plan, s = state.study;
  s.from = p.stageFrom; s.to = p.stageTo; s.mode = p.mode; s.dir = p.direction; s.count = p.count;
  save();
  startSession();
}

function aiSettingsHtml() {
  return `<details style="margin-top:32px"><summary class="muted">AI help ${aiEnabled ? '(on)' : '(off)'}</summary>
    <p class="muted">After every lesson the app asks Claude how it went and lets it plan the next lesson: which words and stages, which mode, and a short teaching note (memory hook, story, pattern or sentences) for the words he keeps missing. Uses the Claude API (your credits; roughly a fraction of a cent per lesson). The key is stored only on this computer, in <code>~/.latin-vocab/config.json</code>, or set <code>ANTHROPIC_API_KEY</code>.</p>
    <div class="row"><input id="ai-key" type="password" placeholder="${aiEnabled ? 'Key saved (paste a new one to replace)' : 'sk-ant-...'}" style="width:320px" autocomplete="off">
      <button class="btn" id="ai-save">Save key</button>${aiEnabled ? '<button class="btn secondary" id="ai-clear">Remove key</button>' : ''}</div>
    <p class="muted" style="margin-bottom:4px">Tell Claude about him and the book (optional). It also sees every word and how he has done on each, his recent lessons, the grammar charts he has available and how his chart practice went, and the teaching notes it already gave.</p>
    <textarea id="ai-notes" style="min-height:70px;font-family:inherit" placeholder="e.g. Cambridge Latin Course, North American edition, Unit 2. Finds verbs harder than nouns.">${esc(state.notes || '')}</textarea>
    <div class="warn" id="ai-msg"></div></details>`;
}
function wireAiSettings() {
  $('#ai-notes').onchange = (e) => { state.notes = e.target.value.trim().slice(0, 1500); save(); };
  const setKey = async (key) => {
    try { aiEnabled = (await api('/api/ai/key', 'PUT', { key })).enabled; renderStudy(); }
    catch (e) { $('#ai-msg').textContent = e.message; }
  };
  $('#ai-save').onclick = () => { const k = $('#ai-key').value.trim(); if (k) setKey(k); };
  const clear = $('#ai-clear');
  if (clear) clear.onclick = () => setKey('');
}

// ---------- tabs ----------
function showTab(name) {
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('active', b.dataset.tab === name));
  document.querySelectorAll('main > section').forEach((s) => { s.hidden = s.id !== 'tab-' + name; });
  ({ study: renderStudy, grammar: renderGrammar, words: renderWords, import: renderImport })[name]();
  try { localStorage.setItem('latin-vocab.tab', name); } catch (_) {}
}
function currentTab() { return $('#tabs .active').dataset.tab; }

// ---------- study (see study.js) ----------

// ---------- grammar ----------
function renderGrammar() {
  const root = $('#tab-grammar');
  const stage = state.grammarStage || state.currentStage;
  const groups = {};
  for (const t of GRAMMAR.filter((t) => t.stage <= stage)) (groups[t.group] ||= []).push(t);
  const next = GRAMMAR.filter((t) => t.stage > stage).length;
  root.innerHTML = `
    <div class="banner">Charts are cumulative: everything introduced up to the stage you pick, and rows or columns appear at the stage they were taught (for example dative at stage 9, plural at stage 5). Stages come from the stage-by-stage list you gave; charts marked "stage unconfirmed" weren't in it, so their stage is a guess. Genitive and ablative weren't in it either and show from stage 14. Edit <code>public/grammar.js</code> to change any of this.</div>
    <div class="row">Show grammar up to stage <input id="g-stage" type="number" min="1" value="${stage}" style="width:64px">
      <span class="muted">${next ? next + ' more chart(s) at later stages' : 'all charts shown'}</span>
      <button class="btn secondary" id="g-quiz-all" style="margin-left:auto">Quiz on all charts</button></div>
    ${Object.entries(groups).map(([g, ts]) => `<h2>${g}</h2>${ts.map((t) => tableHtml(t, GRAMMAR.indexOf(t))).join('')}`).join('')}`;
  $('#g-stage').onchange = (e) => { state.grammarStage = +e.target.value || 1; save(); renderGrammar(); };
  let quizAll = false;
  $('#g-quiz-all').onclick = () => { quizAll = !quizAll; root.querySelectorAll('.g-toggle').forEach((b) => { if ((b.dataset.on === '1') !== quizAll) b.click(); }); };
  root.querySelectorAll('.g-toggle').forEach((b) => { b.onclick = () => toggleQuiz(+b.dataset.i, b); });
}

// Only the rows and columns introduced by the chosen stage are drawn (data-r / data-c keep the real indexes).
function tableHtml(t, i) {
  const stage = state.grammarStage || state.currentStage;
  const rows = t.rows.map((_, r) => r).filter((r) => (t.rowStage?.[r] ?? 0) <= stage);
  const cols = t.cols.map((_, c) => c).filter((c) => (t.colStage?.[c] ?? 0) <= stage);
  return `<div class="gtable" data-i="${i}"><div class="row"><b>${esc(t.title)}</b>
    ${t.confirmed ? '' : '<span class="muted" style="font-size:13px">stage unconfirmed</span>'}
    ${t.reference ? '' : `<button class="btn secondary g-toggle" data-i="${i}" data-on="0">Quiz me</button>`}</div>
    ${t.note ? `<div class="muted" style="margin-bottom:6px">${esc(t.note)}</div>` : ''}
    <table><tr><th></th>${cols.map((c) => `<th>${esc(t.cols[c])}</th>`).join('')}</tr>
    ${rows.map((r) => `<tr><th>${esc(t.rows[r])}</th>${cols.map((c) => `<td data-r="${r}" data-c="${c}"${t.fixedCols?.includes(c) ? ' data-fixed="1"' : ''}>${esc(t.cells[r][c])}</td>`).join('')}</tr>`).join('')}
    </table></div>`;
}

function toggleQuiz(i, btn) {
  const t = GRAMMAR[i];
  const box = btn.closest('.gtable');
  const on = btn.dataset.on === '1';
  if (on) { box.outerHTML = tableHtml(t, i); const nb = $(`.g-toggle[data-i="${i}"]`); nb.onclick = () => toggleQuiz(i, nb); return; }
  btn.dataset.on = '1'; btn.textContent = 'Show answers';
  box.querySelectorAll('td:not([data-fixed])').forEach((td) => { td.innerHTML = '<input autocomplete="off" autocapitalize="off" spellcheck="false">'; });
  const check = document.createElement('button');
  check.className = 'btn'; check.textContent = 'Check';
  btn.after(check);
  check.onclick = () => {
    let right = 0, total = 0;
    box.querySelectorAll('td').forEach((td) => {
      const inp = td.querySelector('input'); if (!inp) return;
      const want = t.cells[+td.dataset.r][+td.dataset.c];
      const ok = norm(inp.value) === norm(want);
      total++; if (ok) right++;
      inp.classList.toggle('ok', ok); inp.classList.toggle('no', !ok);
      inp.title = ok ? '' : want;
    });
    check.textContent = `Check (${right}/${total})`;
    const prev = state.grammarProgress[t.title] || {};
    state.grammarProgress[t.title] = { right, total, attempts: (prev.attempts || 0) + 1, at: Date.now() };
    save();
  };
  btn.onclick = () => {
    box.querySelectorAll('td').forEach((td) => {
      const inp = td.querySelector('input'); if (!inp) return;
      const want = t.cells[+td.dataset.r][+td.dataset.c];
      if (norm(inp.value) !== norm(want)) { inp.value = want; inp.classList.add('no'); inp.classList.remove('ok'); }
    });
  };
  const first = box.querySelector('input'); if (first) first.focus();
}

// ---------- words ----------
function renderWords() {
  const root = $('#tab-words');
  const filter = root.dataset.filter || '';
  const rows = state.words
    .filter((w) => !filter || norm(w.latin + ' ' + w.meaning).includes(norm(filter)))
    .sort((a, b) => a.stage - b.stage || norm(a.latin).localeCompare(norm(b.latin)));
  root.innerHTML = `<div class="row"><input id="w-filter" placeholder="Search" value="${esc(filter)}">
    <span class="muted">${rows.length} of ${state.words.length} words</span>
    <button class="btn secondary" id="w-export" style="margin-left:auto">Export CSV</button></div>
    <table class="wordlist"><tr><th>Latin</th><th>Meaning</th><th>Stage</th><th>Box</th><th></th></tr>
    ${rows.map((w) => `<tr data-id="${w.id}"><td><input data-f="latin" value="${esc(w.latin)}"></td><td><input data-f="meaning" value="${esc(w.meaning)}"></td>
      <td style="width:70px"><input data-f="stage" type="number" value="${w.stage}"></td><td>${w.box || 0}</td><td><button class="btn secondary del">Delete</button></td></tr>`).join('')}
    </table>`;
  $('#w-filter').oninput = (e) => { root.dataset.filter = e.target.value; const pos = e.target.selectionStart; renderWords(); const f = $('#w-filter'); f.focus(); f.setSelectionRange(pos, pos); };
  root.querySelectorAll('tr[data-id]').forEach((tr) => {
    const w = state.words.find((x) => x.id === tr.dataset.id);
    tr.querySelectorAll('input').forEach((inp) => {
      inp.onchange = () => { w[inp.dataset.f] = inp.dataset.f === 'stage' ? (+inp.value || 1) : inp.value.trim(); save(); };
    });
    $('.del', tr).onclick = () => { state.words = state.words.filter((x) => x !== w); save(); renderWords(); };
  });
  $('#w-export').onclick = () => {
    const q = (s) => '"' + String(s).replace(/"/g, '""') + '"';
    const csv = 'latin,meaning,stage\n' + state.words.map((w) => [q(w.latin), q(w.meaning), w.stage].join(',')).join('\n') + '\n';
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = 'latin-vocab.csv'; a.click();
  };
}

// ---------- import ----------
let importRows = [];
function renderImport() {
  const root = $('#tab-import');
  root.innerHTML = `
    <p>Paste your vocabulary list, or choose a text/CSV file. One word per line, with the Latin and the meaning separated by a tab, a dash, a semicolon or two spaces. A line like <code>Stage 13</code> sets the stage for the words below it.</p>
    <div class="row"><input type="file" id="i-file" accept=".txt,.csv,.tsv,text/*">
      <label>Stage for lines without one <input id="i-stage" type="number" min="1" value="${state.currentStage}" style="width:64px"></label></div>
    <textarea id="i-text" placeholder="Stage 13&#10;puella, puellae f. - girl&#10;portō, portāre, portāvī, portātus - carry"></textarea>
    <div class="row"><button class="btn" id="i-parse">Preview</button></div>
    <div id="i-preview"></div>`;
  $('#i-file').onchange = async (e) => { const f = e.target.files[0]; if (f) { $('#i-text').value = await f.text(); $('#i-parse').click(); } };
  $('#i-parse').onclick = () => {
    importRows = parseVocab($('#i-text').value, +$('#i-stage').value || 1).map((r) => ({ ...r, use: !r.problem }));
    renderPreview();
  };
  if (importRows.length) renderPreview();
}

function renderPreview() {
  const box = $('#i-preview');
  const have = new Set(state.words.map((w) => norm(w.latin)));
  const dup = (r) => have.has(norm(r.latin));
  const picked = importRows.filter((r) => r.use && r.latin && r.meaning && !dup(r)).length;
  box.innerHTML = `<h2>${importRows.length} lines read</h2>
    <p class="muted">Fix anything that looks wrong before adding. Rows marked as duplicates are already in your list and are skipped.</p>
    <table><tr><th></th><th>Latin</th><th>Meaning</th><th>Stage</th><th></th></tr>
    ${importRows.map((r, i) => `<tr data-i="${i}"><td><input type="checkbox" ${r.use ? 'checked' : ''}></td>
      <td><input data-f="latin" value="${esc(r.latin)}"></td><td><input data-f="meaning" value="${esc(r.meaning)}"></td>
      <td style="width:70px"><input data-f="stage" type="number" value="${r.stage}"></td>
      <td class="warn">${dup(r) ? 'duplicate' : r.problem && !(r.latin && r.meaning) ? esc(r.problem) : ''}</td></tr>`).join('')}</table>
    <div class="row"><button class="btn" id="i-add" ${picked ? '' : 'disabled'}>Add ${picked} words</button></div>`;
  box.querySelectorAll('tr[data-i]').forEach((tr) => {
    const r = importRows[+tr.dataset.i];
    tr.querySelector('input[type=checkbox]').onchange = (e) => { r.use = e.target.checked; renderPreview(); };
    tr.querySelectorAll('input[data-f]').forEach((inp) => {
      inp.onchange = () => { r[inp.dataset.f] = inp.dataset.f === 'stage' ? (+inp.value || 1) : inp.value.trim(); if (r.latin && r.meaning) r.use = true; renderPreview(); };
    });
  });
  $('#i-add').onclick = () => {
    const seen = new Set(have);
    let added = 0;
    for (const r of importRows) {
      if (!r.use || !r.latin || !r.meaning || seen.has(norm(r.latin))) continue;
      seen.add(norm(r.latin));
      state.words.push({ id: newId(), latin: r.latin, meaning: r.meaning, stage: r.stage, box: 0, due: 0 });
      added++;
    }
    importRows = [];
    save();
    $('#tab-import').innerHTML = `<h2>Added ${added} words</h2><div class="row"><button class="btn" id="go-study">Start studying</button><button class="btn secondary" id="more">Import more</button></div>`;
    $('#go-study').onclick = () => showTab('study');
    $('#more').onclick = renderImport;
  };
}

// ---------- boot ----------
document.querySelectorAll('#tabs button').forEach((b) => { b.onclick = () => showTab(b.dataset.tab); });
$('#current-stage').onchange = (e) => { state.currentStage = +e.target.value || 1; state.grammarStage = null; state.study.to = state.currentStage; save(); showTab(currentTab()); };
load().then(async () => {
  try { aiEnabled = (await (await fetch('/api/ai/status')).json()).enabled; } catch (_) {}
  $('#current-stage').value = state.currentStage;
  let tab = 'study';
  try { tab = localStorage.getItem('latin-vocab.tab') || tab; } catch (_) {}
  showTab(state.words.length ? tab : 'import');
});

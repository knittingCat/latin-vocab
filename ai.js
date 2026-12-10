const fs = require('fs');
const os = require('os');
const path = require('path');
const Anthropic = require('@anthropic-ai/sdk');

const CONFIG_FILE = path.join(os.homedir(), '.latin-vocab', 'config.json');
// Haiku is plenty for short Latin explanations and keeps a few dollars of credit going a long way.
// Override with LATIN_VOCAB_MODEL (or "model" in config.json) to try a stronger one.
const DEFAULT_MODEL = 'claude-haiku-5-5';

const SYSTEM = `You are a friendly Latin tutor helping a student with the Cambridge Latin Course (North American edition).
The student is a capable learner who has fallen behind on older vocabulary and wants to actually remember it.
After each lesson you plan the next one and choose how the material is presented.
Rules:
- Be short and concrete. Plain text only: no markdown, no bullet symbols, no emojis.
- Prefer memory hooks that work: English derivatives, a vivid mnemonic, a link to a word they already know, or a tiny example sentence.
- Example sentences must be simple and use only vocabulary from the list of known words you are given, plus the word being taught. Give an English translation after each Latin sentence.
- Use macrons on long vowels. If you are not sure of a form, say so instead of guessing.
- Never invent what the textbook says; do not claim a word appears in a particular stage.`;

function readConfig() {
  try { return JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8')); } catch (_) { return {}; }
}

function saveApiKey(key) {
  const cfg = readConfig();
  if (key) cfg.apiKey = key; else delete cfg.apiKey;
  fs.mkdirSync(path.dirname(CONFIG_FILE), { recursive: true });
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(cfg), { mode: 0o600 });
  fs.chmodSync(CONFIG_FILE, 0o600);
}

function apiKey() { return process.env.ANTHROPIC_API_KEY || readConfig().apiKey || ''; }
const enabled = () => !!apiKey();

async function ask(prompt, maxTokens, schema) {
  const cfg = readConfig();
  const client = new Anthropic({ apiKey: apiKey() });
  const response = await client.messages.create({
    model: process.env.LATIN_VOCAB_MODEL || cfg.model || DEFAULT_MODEL,
    max_tokens: maxTokens,
    output_config: schema ? { effort: 'low', format: { type: 'json_schema', schema } } : { effort: 'low' },
    system: SYSTEM,
    messages: [{ role: 'user', content: prompt }],
  });
  if (response.stop_reason === 'refusal') throw new Error('The model declined to answer that one.');
  if (response.stop_reason === 'max_tokens') throw new Error('The model ran out of room. It will try again after the next lesson.');
  const text = response.content.filter((b) => b.type === 'text').map((b) => b.text).join('').trim();
  if (!text) throw new Error('The model returned no text. Try again.');
  return text;
}

const clip = (s, n) => String(s || '').slice(0, n);
const knownLine = (known) => (Array.isArray(known) && known.length
  ? `Words the student already knows (use only these in examples): ${known.slice(0, 60).map((k) => clip(k, 40)).join('; ')}`
  : 'The student has no known-word list yet, so keep example sentences extremely simple.');

const MODES = ['cards', 'choice', 'typed'];
const DIRS = ['mixed', 'la-en', 'en-la'];
const COUNTS = [10, 20, 40];
const FORMATS = ['memory hook', 'mini story', 'pattern', 'english derivatives', 'example sentences'];

const LESSON_SCHEMA = {
  type: 'object',
  properties: {
    feedback: { type: 'string' },
    stageFrom: { type: 'integer' },
    stageTo: { type: 'integer' },
    mode: { type: 'string', enum: MODES },
    direction: { type: 'string', enum: DIRS },
    count: { type: 'integer', enum: COUNTS },
    focus: { type: 'array', items: { type: 'integer' } },
    teach: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          format: { type: 'string', enum: FORMATS },
          words: { type: 'array', items: { type: 'integer' } },
          text: { type: 'string' },
        },
        required: ['format', 'words', 'text'],
        additionalProperties: false,
      },
    },
  },
  required: ['feedback', 'stageFrom', 'stageTo', 'mode', 'direction', 'count', 'focus', 'teach'],
  additionalProperties: false,
};

// Called automatically after every lesson. `words` are numbered by the client: the lesson's words
// plus his other weak words. Returns a plan for the next lesson with indexes validated against `words`.
async function nextLesson({ words, stage, stageMin, stageMax, context }) {
  const list = (Array.isArray(words) ? words : []).slice(0, 800);
  const ctx = context || {};
  const arr = (a, n) => (Array.isArray(a) ? a.slice(0, n) : []);
  const cur = Number(stage) || 0;
  const boxName = (w) => {
    if (!(Number(w.seen) > 0)) return Number(w.stage) <= cur ? 'taught in class, not practiced here yet' : 'not taught yet';
    return ['just missed', 'learning', 'learning', 'getting there', 'known', 'well known'][Math.min(5, Math.max(0, Number(w.box) || 0))];
  };
  const lines = list.map((w) => `${w.n}. ${clip(w.latin, 80)} = ${clip(w.meaning, 80)} | stage ${Number(w.stage) || '?'} | ${boxName(w)} | right ${(Number(w.seen) || 0) - (Number(w.missed) || 0)} of ${Number(w.seen) || 0}${w.result ? ` | this lesson: ${w.result}` : ''}`);
  const known = list.filter((w) => (Number(w.box) || 0) >= 3).slice(0, 60).map((w) => `${clip(String(w.latin).split(',')[0], 40)} = ${clip(w.meaning, 40)}`);
  const lo = Number(stageMin) || 1, hi = Number(stageMax) || lo;
  const section = (tag, rows) => (rows.length ? `<${tag}>\n${rows.join('\n')}\n</${tag}>\n` : '');
  const notes = clip(ctx.notes, 1500);
  const lessons = arr(ctx.lessons, 15).map((l) => `${Number(l.daysAgo) || 0} days ago: stages ${Number(l.from) || '?'}-${Number(l.to) || '?'}, ${clip(l.mode, 10)}, ${Number(l.right) || 0} of ${Number(l.total) || 0} right${arr(l.missed, 12).length ? `; missed: ${arr(l.missed, 12).map((m) => clip(m, 30)).join(', ')}` : ''}`);
  const plans = arr(ctx.plans, 6).map((p) => `${Number(p.daysAgo) || 0} days ago you taught: ${arr(p.teach, 4).map((t) => `${clip(t.format, 30)} (${arr(t.words, 8).map((m) => clip(m, 30)).join(', ')})`).join('; ') || 'nothing'}`);
  const grammarCovered = arr(ctx.grammarCovered, 40).map((g) => clip(g, 90));
  const grammarPractice = arr(ctx.grammarPractice, 40).map((g) => `${clip(g.title, 90)}: ${Number(g.right) || 0} of ${Number(g.total) || 0} on the last try (${Number(g.attempts) || 0} tries)`);
  const prompt = `A lesson just ended. Here is everything known about the student, so plan with the whole picture, not just this lesson.
${notes ? `<about_the_student>\n${notes}\n</about_the_student>\n` : ''}Current stage: ${Number(stage) || '?'}. He is NOT a beginner: he is partway through the book and has already been taught everything in the earlier stages, including their vocabulary and grammar. This app only knows what he has practiced in it, so a word with no practice here is rusty or forgotten, not new, and words from stages after ${Number(stage) || '?'} are not taught yet (the app holds ${list.length} words across stages ${lo} to ${hi}). Never explain things as if he were meeting basic Latin for the first time; assume the basics of earlier stages and build on them. His class has NOT taught grammatical gender yet: do not mention masculine, feminine, neuter, or gender-agreement endings (-a, -um) in any note.
${section('what_each_stage_taught_in_the_parents_words', arr(ctx.syllabus, 30).map((s) => clip(s, 300)))}${section('grammar_already_taught_in_class_up_to_his_stage', grammarCovered)}${section('grammar_chart_practice', grammarPractice)}${section('recent_lessons_oldest_last', lessons)}${section('teaching_notes_you_already_gave', plans)}<words>
${lines.join('\n')}
</words>
${knownLine(known)}
Use the whole history: do not repeat a teaching note you already gave unless the words are still being missed (then use a different format), notice words that were learned and then slipped, and say so if grammar practice looks weak.
Plan the NEXT lesson and choose how the content is presented:
- feedback: two short sentences to the student on how that lesson went and what to focus on. Encouraging but honest.
- stageFrom/stageTo: the stage range to study, between ${lo} and ${hi}.
- mode: cards (flip and self-grade), choice (multiple choice), or typed (type the answer; best for words he almost knows). Pick what fits how he did.
- direction: mixed, la-en, or en-la.
- count: 10, 20 or 40 words.
- focus: numbers of the words to drill first (at most 15).
- teach: up to 4 short teaching notes shown before the lesson, each covering a related group of his weak words (same declension or conjugation, look-alikes, opposites, shared roots). Choose the format that suits each group: memory hook, mini story (2 to 3 sentences linking the words), pattern (the shared form to notice), english derivatives, or example sentences. Each note under 70 words, referring to words by number in "words" and by Latin in the text.`;
  const raw = await ask(prompt, 2000, LESSON_SCHEMA);
  let plan;
  try { plan = JSON.parse(raw); } catch (_) { throw new Error('The model returned an unreadable plan. It will try again after the next lesson.'); }
  const valid = new Set(list.map((w) => w.n));
  const ints = (a) => [...new Set((Array.isArray(a) ? a : []).filter((n) => valid.has(n)))];
  const clamp = (n) => Math.min(hi, Math.max(lo, Number(n) || lo));
  let from = clamp(plan.stageFrom), to = clamp(plan.stageTo);
  if (from > to) [from, to] = [to, from];
  return {
    feedback: clip(plan.feedback, 400),
    stageFrom: from, stageTo: to,
    mode: MODES.includes(plan.mode) ? plan.mode : 'cards',
    direction: DIRS.includes(plan.direction) ? plan.direction : 'mixed',
    count: COUNTS.includes(plan.count) ? plan.count : 20,
    focus: ints(plan.focus).slice(0, 15),
    teach: (Array.isArray(plan.teach) ? plan.teach : []).slice(0, 4).map((t) => ({
      format: FORMATS.includes(t.format) ? t.format : 'memory hook',
      words: ints(t.words),
      text: clip(t.text, 600),
    })).filter((t) => t.text),
  };
}

function describeError(err) {
  if (err instanceof Anthropic.AuthenticationError) return [401, 'The API key was rejected. Check it in the AI help settings.'];
  if (err instanceof Anthropic.PermissionDeniedError) return [403, 'This API key is not allowed to use that model.'];
  if (err instanceof Anthropic.RateLimitError) return [429, 'Rate limited. Wait a moment and try again.'];
  if (err instanceof Anthropic.BadRequestError && /credit|balance/i.test(err.message)) return [402, 'The account is out of API credits.'];
  if (err instanceof Anthropic.APIConnectionError) return [502, 'Could not reach the Anthropic API. Check the internet connection.'];
  if (err instanceof Anthropic.APIError) return [502, `API error ${err.status}: ${err.message}`];
  return [500, err.message || 'Something went wrong.'];
}

module.exports = { enabled, saveApiKey, nextLesson, describeError };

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

async function ask(prompt, maxTokens) {
  const cfg = readConfig();
  const client = new Anthropic({ apiKey: apiKey() });
  const response = await client.messages.create({
    model: process.env.LATIN_VOCAB_MODEL || cfg.model || DEFAULT_MODEL,
    max_tokens: maxTokens,
    output_config: { effort: 'low' },
    system: SYSTEM,
    messages: [{ role: 'user', content: prompt }],
  });
  if (response.stop_reason === 'refusal') throw new Error('The model declined to answer that one.');
  const text = response.content.filter((b) => b.type === 'text').map((b) => b.text).join('').trim();
  if (!text) throw new Error('The model returned no text. Try again.');
  return text;
}

const clip = (s, n) => String(s || '').slice(0, n);
const knownLine = (known) => (Array.isArray(known) && known.length
  ? `Words the student already knows (use only these in examples): ${known.slice(0, 60).map((k) => clip(k, 40)).join('; ')}`
  : 'The student has no known-word list yet, so keep example sentences extremely simple.');

function explainWord({ word, known, stage }) {
  const w = word || {};
  return ask(`The student keeps forgetting this word.
<word>
Latin: ${clip(w.latin, 120)}
Meaning: ${clip(w.meaning, 120)}
Stage: ${Number(w.stage) || '?'}
</word>
The student is currently on stage ${Number(stage) || '?'}.
${knownLine(known)}
Help them remember it: one memory hook, then if it is a noun or verb the key forms to notice (in one line), then one simple example sentence with translation. Under 110 words.`, 700);
}

function studyPlan({ misses, stage, known }) {
  const lines = (Array.isArray(misses) ? misses : []).slice(0, 40)
    .map((m) => `${clip(m.latin, 80)} = ${clip(m.meaning, 80)} (stage ${Number(m.stage) || '?'}, missed ${Number(m.missed) || 0} of ${Number(m.seen) || 0})`);
  return ask(`These are the words the student gets wrong most often. They are currently on stage ${Number(stage) || '?'}.
<misses>
${lines.join('\n')}
</misses>
${knownLine(known)}
Look for patterns (same declension or conjugation, look-alike words, opposites, shared roots) and group the words accordingly. Then suggest a short practical plan: which groups to study first, one trick for each group, and what to do in the app (for example drill a stage range, typed mode for the stubborn ones). Under 220 words.`, 1200);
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

module.exports = { enabled, saveApiKey, explainWord, studyPlan, describeError };

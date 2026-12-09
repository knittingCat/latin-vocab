// Pure helpers (importing and answer checking). Works in the browser and in node tests.
(function (root) {
  const norm = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’‘]/g, "'").toLowerCase().replace(/\s+/g, ' ').trim();

  function parseCSV(text) {
    const rows = [];
    let row = [], field = '', quoted = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (quoted) {
        if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
        else if (ch === '"') quoted = false;
        else field += ch;
      } else if (ch === '"') quoted = true;
      else if (ch === ',') { row.push(field); field = ''; }
      else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && text[i + 1] === '\n') i++;
        row.push(field); field = '';
        if (row.some((f) => f.trim())) rows.push(row);
        row = [];
      } else field += ch;
    }
    row.push(field);
    if (row.some((f) => f.trim())) rows.push(row);
    return rows;
  }

  // "Stage 13", "St. 13" or just "s13:" on a line of its own
  const STAGE_LINE = /^\s*(?:(?:stage|st\.?)\s*(\d+)\b|s\s*(\d+)\s*:?\s*$)/i;
  // COLON splits on the LAST colon, so "aeger: aegrum: sick, ill" is Latin "aeger, aegrum" and meaning "sick, ill"
  const COLON = 'colon';
  const SEPARATORS = [/\t+/, /\s+[|]\s+/, /\s+[–—]\s+/, /\s+-\s+/, COLON, /\s*;\s*/, /\s+=\s+/, /\s{2,}/];
  // "puella, puellae f. girl": split after the gender marker
  const GENDER_SPLIT = /^(.+?,\s*\S+\s*\(?(?:m|f|n|m\/f|c)\.?\)?)\s+(\S.*)$/;

  // Returns [{latin, meaning, stage, problem?}]. defaultStage is used until a "Stage N" line appears.
  function parseVocab(text, defaultStage) {
    const out = [];
    let stage = defaultStage;
    const first = text.split(/\r?\n/).find((l) => l.trim()) || '';
    if (/^\s*"?(latin|word|vocab)"?\s*[,\t]/i.test(first)) {
      const rows = parseCSV(text);
      const head = rows.shift().map((h) => norm(h));
      const col = (names) => head.findIndex((h) => names.includes(h));
      const li = Math.max(col(['latin', 'word', 'vocab']), 0);
      let mi = col(['meaning', 'english', 'definition', 'translation']);
      if (mi < 0) mi = li === 0 ? 1 : 0;
      const si = col(['stage']);
      for (const r of rows) {
        const st = si >= 0 ? parseInt(r[si], 10) : NaN;
        out.push(entry(r[li], r[mi], Number.isFinite(st) ? st : stage));
      }
      return out;
    }
    for (const raw of text.split(/\r?\n/)) {
      const line = raw.trim();
      if (!line) continue;
      const sm = line.match(STAGE_LINE);
      if (sm && line.length < 30) { stage = parseInt(sm[1] || sm[2], 10); continue; }
      let parts = null;
      for (const sep of SEPARATORS) {
        let p;
        if (sep === COLON) {
          const i = line.lastIndexOf(':');
          p = i > 0 && i < line.length - 1 ? [line.slice(0, i).replace(/\s*:\s*/g, ', '), line.slice(i + 1)] : [line];
        } else p = line.split(sep);
        if (p.length >= 2) {
          // a trailing numeric column is a stage: "latin<TAB>meaning<TAB>13"
          parts = p;
          break;
        }
      }
      if (!parts) {
        const g = line.match(GENDER_SPLIT);
        if (g) parts = [g[1], g[2]];
      }
      if (!parts) { out.push({ latin: line, meaning: '', stage, problem: "couldn't split into Latin and meaning" }); continue; }
      let st = stage;
      if (parts.length >= 3 && /^\d{1,2}$/.test(parts[parts.length - 1].trim())) st = parseInt(parts.pop(), 10);
      out.push(entry(parts[0], parts.slice(1).join(' - '), st));
    }
    return out;
  }

  function entry(latin, meaning, stage) {
    latin = (latin || '').trim();
    meaning = (meaning || '').trim();
    const e = { latin, meaning, stage };
    if (!latin || !meaning) e.problem = 'missing Latin or meaning';
    return e;
  }

  const cleanMeaning = (s) => norm(s.replace(/\([^)]*\)/g, ' ')).replace(/^(to|the|a|an) /, '').trim();

  // All acceptable English answers for a meaning like "to carry; to bring" or "girl / maiden"
  function meaningAnswers(meaning) {
    const set = new Set([cleanMeaning(meaning), norm(meaning)]);
    for (const part of meaning.split(/\s*(?:;|\/|,|\bor\b)\s*/)) {
      const c = cleanMeaning(part);
      if (c) set.add(c);
    }
    return set;
  }
  const checkMeaning = (typed, meaning) => {
    const t = norm(typed);
    return !!t && (meaningAnswers(meaning).has(t) || meaningAnswers(meaning).has(cleanMeaning(typed)));
  };

  // Accept the headword alone ("puella") or the whole entry, ignoring macrons.
  function checkLatin(typed, latin) {
    const t = norm(typed).replace(/\s*,\s*/g, ', ');
    if (!t) return false;
    const full = norm(latin).replace(/\s*,\s*/g, ', ');
    const head = norm(latin.split(',')[0]);
    return t === full || t === head;
  }

  const api = { norm, parseCSV, parseVocab, checkMeaning, checkLatin, meaningAnswers };
  if (typeof module !== 'undefined') module.exports = api;
  else root.LV = api;
})(typeof window !== 'undefined' ? window : globalThis);

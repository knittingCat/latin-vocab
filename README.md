# latin-vocab

Local web app for learning Cambridge Latin Course vocabulary and grammar.

- **Import** a word list (paste text or load a .txt/.csv). Lines like `puella, puellae f. - girl`; a `Stage 13` line sets the stage for the words below it. Preview and fix rows before adding.
- **Study** works like Quizlet. Pick a stage range and you get a set page: a flip-through flashcard deck (Space flips, arrow keys move, shuffle, star terms) and the full term list. From there start **Flashcards** (Know / Still learning), **Learn** (multiple choice, then typing, missed terms repeat), **Test** (true or false, multiple choice and written questions, graded at the end) or **Match** (timed pairing game with a best time). Latin to English, English to Latin, or both; macrons optional when typing; "Starred only" limits everything to starred terms. Missed words come back sooner (Leitner boxes).
- **Grammar** charts (noun declensions, verb tenses, adjectives, pronouns) for everything up to the stage you are on, each with a fill-in quiz mode. Rows and columns appear at the stage they were taught (for example nominative at stage 1, accusative at 2, plural at 5, dative at 9), taken from a stage-by-stage list; charts not in that list are labelled "stage unconfirmed". Edit `public/grammar.js` to change any stage, add charts, or correct `SYLLABUS`, which is also sent to the AI planner.
- **AI lesson planning (optional)**: when a lesson ends, the app automatically sends Claude his whole learning picture (no button): every word with its stage and how he has done on it, his recent lessons, the grammar charts he has available and how his chart practice went, the teaching notes it already gave (so it doesn't repeat itself), and an optional note from you about him and the book (*AI help* on the Study tab). Claude replies with feedback and plans the next lesson: the stage range, mode (flashcards, multiple choice or typing), direction, number of words, which words to drill first, and short teaching notes for the words he keeps missing in whatever format suits them (memory hook, mini story, pattern, English derivatives, example sentences). He sees the plan and starts the next lesson with one click. Uses the Claude API (default model `claude-haiku-5-5`, a fraction of a cent per lesson). Add an API key under *AI help* on the Study tab, or set `ANTHROPIC_API_KEY`; the key is kept in `~/.latin-vocab/config.json` (owner-only). Set `LATIN_VOCAB_MODEL` to use a different model. Without a key the app works as before. AI output can contain Latin mistakes, so the grammar tables remain the reference.
- **Words** to edit, delete or export to CSV.

Progress is saved to `~/.latin-vocab/data.json`.

## Install and run

    tlib install knittingCat/latin-vocab
    latin-vocab          # opens on http://localhost:3100 (next free port if busy)
    latin-vocab-stop

Or from a checkout: `node server.js [--port 8080]`. One dependency (`@anthropic-ai/sdk`, installed by tlib). `npm test` runs the parser/answer-check tests.

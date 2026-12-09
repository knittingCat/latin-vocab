# latin-vocab

Local web app for learning Cambridge Latin Course vocabulary and grammar.

- **Import** a word list (paste text or load a .txt/.csv). Lines like `puella, puellae f. - girl`; a `Stage 13` line sets the stage for the words below it. Preview and fix rows before adding.
- **Study** a stage range with flashcards, multiple choice, or typed answers (macrons optional), Latin to English, English to Latin, or both. Missed words come back sooner (Leitner boxes).
- **Grammar** charts (noun declensions, verb tenses, adjectives, pronouns) for everything up to the stage you are on, each with a fill-in quiz mode. The stage each chart appears at is a best guess: check it against the book's Language information and edit `public/grammar.js`.
- **Words** to edit, delete or export to CSV.

Progress is saved to `~/.latin-vocab/data.json`.

## Install and run

    tlib install knittingCat/latin-vocab
    latin-vocab          # opens on http://localhost:3100 (next free port if busy)
    latin-vocab-stop

Or from a checkout: `node server.js [--port 8080]`. No npm dependencies. `npm test` runs the parser/answer-check tests.

latin-vocab - learn Cambridge Latin Course vocabulary and grammar

USAGE
  latin-vocab [--port N]

  Starts a local web app and prints its address (default http://localhost:3100,
  the next free port if that one is busy). Open it in a browser. Stop it with
  latin-vocab-stop or Ctrl+C.

OPTIONS
  --port N      Port to listen on (or set PORT).

FILES
  ~/.latin-vocab/data.json     words and progress
  ~/.latin-vocab/config.json   optional API key for AI lesson planning (owner-only)

ENVIRONMENT
  ANTHROPIC_API_KEY    Turns on AI lesson planning (instead of config.json).
  LATIN_VOCAB_MODEL    Model used for planning (default claude-haiku-5-5).

IMPORT FORMAT
  s13:
  puella, puellae f.: girl
  aeger: aegrum: sick, ill

  "s13:" or "Stage 13" sets the stage for the lines below it. The last colon
  (or a tab, dash, semicolon) separates the Latin from the meaning.

See the Import, Study, Grammar and Words tabs in the app. Full notes: tlib docs latin-vocab (package README).

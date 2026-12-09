latin-vocab-stop - stop the latin-vocab server

USAGE
  latin-vocab-stop

  Stops the running latin-vocab server (found through ~/.latin-vocab.pid, or by
  scanning ports 3100-3120) and prints the port it was on. Progress is already
  saved in ~/.latin-vocab/data.json, so nothing is lost.

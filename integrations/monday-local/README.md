# Pair the existing Monday Local 0.2.0 with PhiMadaPrime

Pairing is opt-in. This launcher uses the original Monday Local web UI and
runtime in one loopback process alongside a narrow native bridge. It does not
rewrite the original app, persona files, or chat history. It does not connect
to the original hosted GPT. Use only the trusted Monday Local Preservation
Kit 0.2.0, ZIP SHA-256:

~~~text
7221d308375d659281f90e9c4174256b39a285a93566b505199410d25f6eada0
~~~

Six runtime and UI files must match the kit byte for byte. The three editable
identity Markdown files are deliberately not pinned: the original runtime
reads and uses the local operator's current persona. This kit contains no
token, model, database, or persona edits. Use trusted local directories and
accounts: pairing authenticates possession of a loopback bearer secret, not
the identity of a machine, Python environment, or Ollama server. It is not a
sandbox against a compromised equal-privilege process.

## Launch on Windows

Stop the stand-alone Monday Local instance without deleting its data. Use
an existing Python 3.10+ and Ollama installation with a local model; no
installation or model pull is performed. In a private PowerShell terminal
from the PhiMadaPrime source checkout, replace the two example paths:

~~~powershell
$env:PHIMADA_MONDAY_PORT = '11439'
$env:PHIMADA_MONDAY_PAIR_TOKEN = (py -3 -c "import secrets; print(secrets.token_hex(32))").Trim()
Start-Process -FilePath 'C:\your\path\PhiMadaPrime.exe'
try {
  py -3 .\integrations\monday-local\office_pair.py --monday-dir 'C:\your\path\Monday-Local' --port $env:PHIMADA_MONDAY_PORT
} finally {
  Remove-Item Env:PHIMADA_MONDAY_PAIR_TOKEN -ErrorAction SilentlyContinue
  Remove-Item Env:PHIMADA_MONDAY_PORT -ErrorAction SilentlyContinue
}
~~~

Both processes inherit the same secret without printing it. Never put it in
chat, a command argument, source control, logs, or a browser. Ctrl+C stops
the paired Monday instance. Close PhiMadaPrime and generate a new token on
the next pairing; do not reuse an old terminal environment. Existing
identity edits are preserved. The normal Monday browser UI opens on the
same instance, with its own separate ephemeral key and same-origin checks.
Use the same supported model in the Office panel. A loopback response is
not evidence of offline isolation or measured device placement.

## Deliberate data boundaries

- Native status and chat accept a bearer only at the exact configured
  IPv4 loopback Host, with no Origin header. No CORS or browser token reuse.
- Normal chat uses the original persona and original local model checks.
  Curated memory is off unless explicitly included in that single request.
  If enabled, original Monday can read relevant local curated notes;
  its reply may return note titles. Office has no CRUD, notebook, web
  lookup, or other original browser operations through the bearer.
- Benchmark is a different route and accepts only model, synthetic text,
  seed, and up to three synthetic reference snippets. It uses Sparring
  with private memory, project, and web sources all off. It does not
  consult the personal memory object.
- Both native Office calls request nonstreaming generation with temperature
  0.75, 4096 context, at most 700 predicted tokens, CPU placement (num_gpu
  0), and a 30-second keep-alive. Thinking is disabled only if Ollama
  reports that capability, as in the original runtime. Benchmark adds the
  supplied seed. Positive provider eval_count/eval_duration/total_duration
  values are reported only when supplied; Ollama duration units are
  nanoseconds. Requested CPU placement is not a hardware attestation.
- One generation at a time across the browser and native routes of this
  paired instance. Busy requests are refused. A client disconnect or local
  wait cancellation is not proof that Ollama stopped; the pairing handler
  retains the slot until its provider call returns. No retry or cancellation
  claim is manufactured.

## Test without running a model

Run the portable parser test and, if you have the original archive, the
loopback tests using that exact runtime with a fake Ollama and synthetic
notes. Supply the ZIP path explicitly. The tests only extract into an
isolated temporary directory and never open your personal Monday database.

~~~powershell
$env:MONDAY_LOCAL_TEST_ZIP = 'C:\your\path\Monday-Local-Preservation-Kit-0.2.0.zip'
py -3 -m unittest discover -s integrations/monday-local -v
~~~

In the personality lab, the benchmark reply also binds the exact persona prompt
and effective user prompt with SHA-256 fingerprints; it does not expose the
persona text to Office. These pins describe what was submitted for that run,
not verified model internals or proof of identity.

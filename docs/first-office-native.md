# Operation First Office — native Windows foundation

This additive Windows x64 desktop target packages the existing React/Vite office
in Tauri 2 (WebView2), not the remote Pages site. Existing floors, desk
assignments, Crew Deck, evidence contracts and Agentora ordered mission
review stay intact. Pages retains its review-only boundary; the new Dream Desk
appears only in the native app.

## Operator build / installation

The Windows workflow builds a standalone application executable and NSIS setup
EXE into an Actions artifact, with SHA-256 hashes. It publishes no release,
signs no executable and installs nothing on WaveLab. Download the artifact
from the exact trusted successful run, verify the hashes, then install/run it.
Unsigned builds may prompt SmartScreen; don't bypass an unexpected security
warning. The installer requires WebView2 (included with most modern Windows).
For a local build: install Rust stable with the MSVC toolchain, Microsoft C++
Build Tools, Windows SDK, Node 22 and WebView2; then run `npm ci` and
`npm run desktop:build` from the repository root. Output is under
`src-tauri/target/release/` (EXE and `bundle/nsis`).

## First native round trip

Open ThinkTank → Dream Desk. Start your existing Ollama service on
127.0.0.1:11434; refresh models and choose an installed model (prefer a small
local model such as qwen3:4b on WaveLab). Select one of the four existing
ThinkTank roles, write a sample idea and click Generate planning proposal.
Choose an output budget: Quick (2,048), Standard (4,096; default), or
Extended (8,192, with a 16,384-token context rather than 8,192). Thinking
models may consume generation tokens before returning visible text.
The app reports Ollama's stop reason as normal stop, token-limit/partial, or
completion unconfirmed, plus its reported evaluation count when available.
A normal stop is not proof of completeness or accuracy. A token-limit result,
including an empty visible response, remains an unverified partial proposal.
Select a larger budget or narrow the prompt and regenerate explicitly;
regeneration starts a new proposal, not a continuation. Larger budgets may
require more RAM/VRAM and time. Each generation request is bounded to 300
seconds.

The Rust core uses a fixed loopback endpoint without proxy or redirects,
rechecks installed model metadata, rejects known cloud model markers, bounds
input/output, sets a context/output token cap, permits one planning request at
a time, and returns non-executable text. No automatic model pull or install.
A loopback API response is not proof that inference is local or that the
role is an independently running SI; configure Ollama for local-only
operation and test actual GPU usage on WaveLab. Do not submit secrets.
A request that times out may still be running in Ollama; inspect Ollama
before retrying if necessary. No background queue, persistent memory,
tool execution or repository writes are added.

## Acceptance

- Existing Node tests and Vite build.
- Rust transport unit tests with a simulated loopback HTTP server; not real
  model inference. Windows build workflow validates actual EXE and installer.
- Check the budget selector and normal-stop, partial and unknown completion
  states; no result grants dispatch or merge authority.
- On WaveLab: launch the downloaded candidate, navigate multiple floors,
  inspect a real desk, exercise existing browser-only observations and
  external links, stop Ollama and confirm unavailable state, start Ollama,
  generate a real proposal, close and reopen. Verify no GitHub mutations.
- Existing Pages snapshot data is generated separately by Pages CI and
  is not bundled with the desktop; the desktop can still use the public
  catalog and explicitly imported evidence. Offline inventory fallback is
  the existing clearly labeled example catalog.

## Next integration, not implemented or authorized by this build

1. Durable dream inbox and local journaling/recovery without auto-dispatch.
2. Reuse the existing PhiBot queue (R35) and Agentora ordered mission protocol
   (Living Armada R3) through an authenticated local read adapter.
3. Add bounded, explicitly authorized isolated workers plus Vibe/JoyVein369
   mission authority, resource scheduling, independent evidence checking
   and exception-only review. Keep Agentora as dispatcher; no duplicate
   orchestrator. Never translate a model's free-form output into a grant.
4. Enable additional repos in cohorts only after real local acceptance.
5. Optional Relay handoff via a supported authenticated contract; no
   assumption of unlimited use or machine access.
6. Preserve the PhiOS VM with Trellis as a later governed development target.

No merge or deployment authority, unattended worker process, or verified
functional release is claimed. The native executable is the first rung.

# First Office R1.2 — Model Foundry Lab

Source: MichaelWave369/phibot commit cd5c5f5c406e5788b8ad9fa34ab20aeaab4353bd.
The reference archive contains original MIT source, licensed archive copy,
nine original checkpoint/manifest pairs, example briefs and archived evidence
from the December 5 0.1.0 bundle. The build checks the archive fingerprint
and the worker checks independently pinned original checkpoint hashes.
Archived comparisons are not new tests or release authority.

## Windows operation

Use the matching unsigned NSIS installer or keep PhiMadaPrime.exe and
foundry-worker.exe together from the same Windows build artifact.
Open ThinkTank → Model Foundry → Load Foundry checkpoints. Select any
of the nine specialists, edit its validated JSON brief or restore its
example, run it explicitly, and inspect the resulting proposal and metrics.
Download the review packet or available domain export. SVG/MIDI/OBJ/SPICE/diff
are inert downloads; no rendering or execution of supplied code occurs.
Designer uses the learned critic for its metrics; no iterative refinement UI yet.

The fixed Rust IPC bridge runs the packaged Python/NumPy worker with only
catalog or infer requests, bounded input and output, one active request,
no shell, fixed resource path, and a 45-second process deadline. Model
weights are verified each time they are loaded. No arbitrary filesystem
path is accepted from the UI. The worker does not contact Ollama or the
network. The public Pages UI exposes no Foundry room or IPC command.
Native Rust numerical inference from upstream is not used in this increment;
the Rust host transports requests and the unchanged NumPy backend computes.

## Handoffs

Monday Local and ORI may manually consume the exported review packet:
source SHA, exact checkpoint hash, normalized brief, proposal envelope,
metrics and optional artifact bytes. Treat the artifact as a proposal,
not independent evidence, observation, verified belief or approved job.
Do not promote it to semantic memory or dispatch repository work.
No automatic Monday/ORI adapter, tool router, retraining, persistent
memory, or autonomous fleet execution is implemented here.

## Build and qualification

On the Windows CI runner, Python 3.12, NumPy 2.3.5 and PyInstaller 6.16.0
package the worker. The workflow exercises all nine models against real
bundled weights before and after packaging, then builds the Tauri installer.
The existing desktop planning behavior is retained. Native Windows GUI
launch, resource resolution in the installed app, and download behavior
still require field acceptance on WaveLab. No signed release is claimed.

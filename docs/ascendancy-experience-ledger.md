# ΦAscendancy R07: Experience Ledger
Baseline: R06 merge `33af862c3e1b4cac4e99ca2eb235b6ee103578a9`.

Open Working Office → Personnel → worker → Open ΦAscendancy → Professional History → Review retained experience.

V1 counts one attributable experience event per retained, operator-reviewed, exact baseline Academy worksheet. A worksheet can cover several courses but yields one event. This is a count of reviewed history, not an XP currency or a level. Guided work, failures, unreviewed results, tokens, claimed completion and unfinished runs grant nothing. Mission, Aptitude and other sources are outside V1. The count makes no claim of repeated or general competence.

The versioned projection reads the private canonical Academy transcript and revalidates its hash chain and embedded Dream Desk evidence. The ID is the source kind, stable personnel ID and exact finish receipt hash; the underlying transcript rejects duplicate jobs, sessions and finishes. No second mutable ledger or reward operation exists. Keep only the original Academy archive for backup and replay. The existing local transcript bounds and storage limitations apply; hashes do not authenticate the operator or prove physical model residency.

Exam and milestone corrections preserve the event, mark it withdrawn and exclude it from the count. A model or name change does not remove past experience or transfer any qualification. This view is an explicit snapshot; refresh after another window changes the transcript. No private transcript export, native call, execution, payroll or permission change is added. Public Pages excludes the private panel.

Reproduce with `npm ci --ignore-scripts`, `npm test`, `npm run build`, then `node scripts/ascendancy-smoke.mjs` with Chromium available. Browser walkthrough uses synthetic native IPC. On WaveLab, separately confirm the installed private panel reads a retained reviewed worksheet, replay after restart matches, and current roster and ANC remain unchanged. No model run is required.

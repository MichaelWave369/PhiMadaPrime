# ΦAscendancy R13: Guardian Gauntlet

Started from the exact R12 merge, `49d174f2a2a48c429c04f2dce04c12aff32a72e0`. This change makes the existing Ascendancy browser journey a required step **within the R21 job when that job runs** and extends it across the education-to-mission boundary. It does not change application or native authorization code, runner configuration, or project branch protection.

## Coverage

| Boundary | Evidence |
| --- | --- |
| Identity and equipment | Node covers the twelve canonical slots, two plans, stale/concurrent previews, locked slots, incompatible or changed model fingerprints, unsupported equipment, interrupted storage and rollback. A stop while inventory is pending preserves every stored byte; a subsequent apply is a separate explicit action. Chromium covers save, switch, digest drift and reload. |
| Skill evidence, XP and classes | Node covers distinct worksheet reviews, replay/duplicate rules, stale evidence and model-specific qualifications. Chromium checks missing/corrupt evidence and verifies that these views do not write or invoke native commands. |
| ANC, educational exchange and crafting | Chromium reads simulated balances and checks an enrollment, built-in SkillPack and inert recipe. It checks storage equality and absence of native calls, and refuses a modified recipe. These checks make no payout, qualification or capability claim. |
| Gem chains | Browser fixtures reject identical stage roles and plans exceeding the preview budget. A valid chain is previewed only. This does not validate actual resource reservation or runtime oversubscription. |
| Positive mission fit | Chromium generates synthetic reviewed baseline evidence for a compatible standby plan. An actual worksheet match still displays Guardian hold, leaves the standby inactive, and neither writes browser state nor invokes anything beyond the requested read-only inventory command. The transport traps every unplanned IPC call and denies a desk-inbox mutation. |
| Revocation and stale views | A write in a second tab invalidates the old report. A fresh review of malformed evidence produces no match and preserves the corrupt bytes. Disabling Working Office removes Mission Fit; it stays unavailable after reload with the Office off. |
| Public boundary | Build with the same public flag as Pages and scan emitted assets for private Ascendancy symbols. A clean result is build exclusion, not live deployment verification. |

## Reproduce locally

With the lockfile dependencies and isolated Chromium available:

```sh
npm test
npm run build
node scripts/ascendancy-smoke.mjs  # OFFICE_CHROMIUM can point to a compatible existing browser
public_out="$(mktemp -d)"
VITE_PUBLIC_PAGES=1 npm run build -- --outDir "$public_out"
test -s "$public_out/index.html"
if grep -REq 'phimada\.ascendancy\.|Ascendancy · Mission Fit|HogΦ · Education Exchange|Crafting Foundry|Gem Workbench · preview only' "$public_out/assets"; then
  echo "Private Ascendancy symbols found in public assets" >&2
  exit 1
fi
```

The local browser uses real Chromium and compiled assets, synthetic native IPC, and no external app requests. It checks browser persistence and the app's IPC boundary, not the Rust backend's behavior. Existing Core, R21 and Windows CI remain separate checks. No model inference, learner promotion, staffing mutation, network handoff, worker dispatch, installation or deployment was performed by this gauntlet.

## Carry forward to R14

Record exact-head hosted CI separately from WaveLab. A separately approved field check must identify the exact installed executable and isolate data before verifying WebView and native IPC. Do not equate a Windows bundle, a worksheet match or digest metadata with runtime admission, model competence, live hardware verification, or release approval. The [R10 education](ascendancy-education.md), [R11 crafting](ascendancy-crafting.md) and [R12 advisory fit](ascendancy-mission-fit.md) boundaries remain unchanged.

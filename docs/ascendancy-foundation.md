# Operation ΦAscendancy — R00 reconnaissance and R01–R04 foundation

Baseline: PhiMadaPrime main `c66e56929c7217003eff3cfdae7fb52841254062` (merged PDFPhi #156). GitHub open-PR search showed no open PRs; branch searches for Ascendancy, loadouts, and character work found no matching branches. Recheck before publishing. The PDFPhi private mailbox and its WaveLab acceptance are separate.

| Existing owner | Reuse in this rung |
| --- | --- |
| `office-themes.mjs`, `team-desk.jsx` | All twelve immutable personnel IDs, existing names/roles and Personnel dialog. No second identity table or profile migration write. |
| `staffing.mjs`, Right Fit and Aptitude | Display the existing staffing assignment separately; do not assign, rescore or copy qualifications. Use existing native local model inventory and completion compatibility checks. |
| `academy-transcript.mjs` | Validate and display up to eight retained exam references and model digests; past exams are not current qualifications. |
| ANC payroll, Guardian, XI Room | Existing wallet link and unchanged authority boundaries; no balance, transfer, mission or transport integration. |
| PhiBot, HogPhi, PhiInfinitum | Existing governed runtime, proposed education and research contracts are potential follow-ons only. HogPhi HΦ01 is offline enrollment, not a qualification; PhiInfinitum formations are research, not dispatch. |
| PhiPantheon | README lookup returned unavailable; no integration or assumptions. |

## Contract

- `src/ascendancy.mjs`: deterministic schema validation and storage transition logic. Version 1 stores one record per immutable personnel ID, including revision, current two-set payload, previous payload and last action. Legacy profiles are read as-is; no auto-write or fabricated history at setup. Invalid or unsupported saved versions are held in place.
- Each set holds a label, lock status and typed nullable main-hand equipment reference. The only equipment type in R02 is a text-capable local Ollama tag pinned by advertised name and SHA-256 digest. Reported storage size is not a RAM or VRAM estimate; unsupported resource limits are not waived. Do not configure shell commands, tokens, custom endpoints, tools or protective policies in this schema.
- `src/ascendancy.jsx` and `src/team-desk.jsx`: private Character Sheet from Working Office → Personnel → worker → Open ΦAscendancy. Refresh inventory deliberately. Preview save, equip/unequip, rename, copy between the two sets, switch, lock/unlock or restore the prior snapshot. Approval applies only the previewed storage change. Exact workspace/storage revision and compatible inventory are checked again before committing; guard against leaving Working Office mid-save. A Web Lock serializes cooperating writers; one localStorage setItem replaces the complete record. No dependency additions or existing schema migrations.
- The active set is an **active plan only**. It does not change staffing, influence the next runtime request, substitute a model, affect existing jobs, grant permission or dispatch. This is intentional until a separate mission-configuration contract exists. Guardian is not equipment and cannot be removed by a loadout. The inventory reuses the existing Working Office-gated loopback metadata check only, not generation or preload. Provider-advertised fingerprints are not independent weight authentication.
- State is app-profile local and not encrypted or synchronized. This is not a native durable ledger, authenticated approval, multi-process custody guarantee, or power-loss-tested storage. Prior-snapshot restore is one step and respects locked sets. Later versioned history/export/recovery work should reuse verified evidence contracts rather than treat the local snapshot as an immutable ledger.
- Private controls/module/key must be absent in the public Pages bundle. Existing profile, staffing, and Academy records are never altered. No merge, live install, runner registration, inference, ANC action, or dispatch.

## Verification

Run `npm test`, `npm run build`, and `OFFICE_CHROMIUM=/path/to/chromium node scripts/ascendancy-smoke.mjs` against the normal desktop frontend build. Smoke uses real browser interactions and mocked native transport: Working Office gate, no write on preview, two saved sets, switch, digest drift refusal, reload, and an IPC allowlist. Node fixtures cover conflicting writes, lock/rollback, malformed stores, incompatible inventory, refused equipment and interrupted storage. Also run `VITE_PUBLIC_PAGES=1 npm run build -- --outDir <separate-output>` and check the compiled JS for absence of the entry point, buttons and storage key. These checks do not qualify Windows WebView, local Ollama compatibility or hardware admission. Use a separately approved native walkthrough before live use.

Next: verify the exact Windows candidate with real local inventory, two available model tags, and no inference. Check default/off, digital identity after rename, preview/apply/restart, digest drift, rollback, and unchanged staffing and job state. Then propose R05 as typed capability composition with synthetic inert fixtures first, out of the runtime execution path.

# ΦAscendancy R09: ANC and development allocations

Baseline: R08 merge `7d11bfd86898147ebdb3b04f4fd82d6971820521`.

In Working Office → Personnel → worker → Open ΦAscendancy, expand **ANC · Development Budget** and choose **Review recorded ANC**. The view replays the same private **First Paycheck** ledger and selects the account by stable personnel slot, not a display name, profession or model. It shows available, education, compute and lifetime balances, plus up to eight recorded decisions. Education and compute show allocations only; they are not reservations, payment rights or spending actions. Open First Paycheck goes to the existing operator review page for that desk.

The view adds no currency, wallet/chain integration, transfer, reward schedule, award path, or spend authority. First Paycheck remains the only existing decision path here, with distinct model evidence, human approval, treasury conservation and duplicate protections. Replay refuses a damaged, duplicate, or overdrawn ledger without replacing it. The latest user-initiated review is a snapshot; a change from another view clears it on the browser storage event. This only validates existing replay constraints, not tamper-proof custody or independent proof of work.

Academy experience, skill progression and path status never change payroll balances. Recorded ANC never changes qualifications, staffing or authorization. Public Pages excludes the panel. The read path has no native calls or writes. Opening the existing payroll screen uses its unchanged navigation and guards.

Run `npm test`, the private and public builds and `node scripts/ascendancy-smoke.mjs` with Chromium. Browser verification uses mock IPC, synthetic local ledger receipts and no payout. WaveLab acceptance remains separate: on the installed candidate compare one desk’s balances to First Paycheck, then repeat after restarting without submitting a decision.

# Autonomous Office · Rung 10 · Operation Dress Rehearsal

In a disposable profile open Working Office → Task inbox → Mission prep → Open dress rehearsal. Choose **Run rehearsal**. This view replaces the mission controls until you return. It does not create a real assignment. Repeat to compare the copyable JSON against the [synthetic example](rehearsal-example.json). Leaving the rehearsal discards its results.

![Synthetic rehearsal in an expanded test dialog](rehearsal.jpg)

## What the twelve checks cover

* Twelve fictional desk identities use the existing requirements templates. Scripted replies stand in for two model fingerprints. No models are loaded. All tasks, sessions, digests and operator notes exist only in memory.
* The shared ranking function holds an 8 GiB RAM sample against a 12 GiB estimate and a 1 GiB video sample against a 2 GiB minimum. This does not consume memory to simulate pressure.
* The serial shift loop pauses after one link. An interrupted branch stops during a reply. An uncertain checkpoint holds the queue. A separate clean replay recovers only untouched work from serialized checkpoint data. Each source task receives exactly one reply.
* Twelve cross-desk handoffs and one correction use the office review logic. Altering a response breaks the fixture SHA-256 check and holds only the affected chain. Restoring the original permits a fresh audit.
* A scripted proposal to proceed conflicts with a memory hold. The synthesis compiler first rejects completion and then accepts the scripted resolution. The resulting synthetic report grants no authority. It never creates a sponsor decision.

A failing check stops the exercise. The report shows completed checks and the first failure. This is a frontend integration test. Synthetic receipt hashes cover fixture JSON only. This does not establish native ledger integrity, crash durability, provider cancellation, hardware performance or the quality of worker reasoning.

## Independent WaveLab procedure

Preserve [all nine gates, backups and rollback controls](working-office.md). Use an isolated Windows account with no active work. Verify package hashes and read-only startup first. Record inbox counts and history head before entering the rehearsal. Do not save mission briefs, approve shifts or start Hot Path.

1. Open the rehearsal without starting it. Verify the waiting state. Run with Ollama stopped and external networking disconnected. Check the simulation label, twelve checks, twelve completed desk chains and no execution authority.
2. Inspect the conflict, correction and failure cases. Compare two runs using the JSON and fixtureHead. Record differences. These values identify the test records only.
3. Return to Mission prep. Confirm your previous selection remains. Reopen the rehearsal and confirm it starts empty. Check the inbox head, assignment count, Dream Desk history and sponsor decision are unchanged. Record discrepancies and stop if live records change.
4. For source-level reproduction run node --test tests/rehearsal.test.mjs then npm run build and node scripts/rehearsal-smoke.mjs. The browser script compares storage and native call history before and after the exercise with mocked IPC. Keep Windows observations separate.

# Desk Academy · 0.32.0

Open **Working Office → Task inbox → Academy** in the desktop app. Each of the twelve desk numbers has its own study plan. Pick a learning stage and one course. Add a second course for a hybrid. Removing a selected course leaves the other active. Preview the instructions and save the plan. Restore previous plan swaps the current and preceding selections.

## Try a hybrid

1. Type “Compare a GPU queue with a memory buffer” in Practice brief. The suggestions show the matching words. Choose **Use suggestion** for Scheduling and Memory. Ties use catalog order. Without a keyword match the office suggests the desk's default subject.
2. Try Foundation to include worked examples, Apprentice for methods alone, Specialist for short cues or Research to challenge assumptions. Each stage also changes practice inputs. These are scaffolding choices, not a measure of general intelligence.
3. **Stage brief in Dream Desk** prepares the current instructions and brief. Check the actual model and instructions. Only the separate send action starts generation. A custom brief never counts toward practice results.

## Compare like with like

Save the plan before leaving. Select a practice set from 1 to 9. **Stage baseline** prepares the exercise without course instructions. Review and send once. Return to Academy, choose the same desk and set, then **Stage guided** and use the same installed model. Send once more. The two sessions are fresh and independent. Practice uses Automatic, 8,192 context, a 2,048 output budget and temperature zero.

Use **Compare saved runs** on the same desk, stage and ordered courses. Results group by model name and full digest. Open either arm for recorded runtime observations and receipt hashes. An exact match requires the integer answers in order with a single space between them. The results come from Dream Desk history. Every sent request consumes a slot in the shared 64-request history. No automatic retries or requests run from the Academy.

The stage suggestion uses the latest eligible result per arm and set. It needs three distinct paired sets for the same model, every guided result exact and at least two exact baseline results. The threshold is an experimental teaching rule. It cannot demonstrate a general improvement or qualify a model for a specialty. Use a new set to check transfer. Only an explicit save changes the plan. Results exclude interrupted, ambiguous, modified or mismatched requests. Reusing a session can disqualify its earlier result.

## Boundaries

Plan storage contains only course indices, stage and one previous plan per desk. Prompts and responses stay in existing Dream Desk history. Changing the worker name or role separates its recorded exercises. Switching desks clears unsaved edits. A Web Lock protects the local plan replacement from concurrent writers.

The course selector activates at most two prompt modules. It does not change model weights, install adapters, measure internal neuron usage or authorize actions. There is no new service, external sync, payroll transfer or automatic role change. Existing Aptitude, Right Fit and ANC rules remain separate.

Run `npm test`, `npm run build` and `node scripts/academy-smoke.mjs` with Chromium to exercise the deterministic lessons and simulated desktop flow. Actual model behavior and Windows performance require a local run.

For explicit transcript capture and offline backup, see [M01 · The Permanent Student](metamorphosis-m01.md).

To exchange a built-in curriculum without exchanging student records, see [M02 · Portable ΦSkillPacks](metamorphosis-m02.md).

For the separate, examiner-held transfer protocol, see [M03 independent transfer examinations](metamorphosis-m03.md).

See [M04 formation manifests](metamorphosis-m04.md) to export a description of a desk, model, and curriculum without applying it.

See [M05 model-replacement continuity](metamorphosis-m05.md) to verify preserved transcript history without transferring credit.

See [M06 temporary formations](metamorphosis-m06.md) to review two pinned configurations together without running either one.

For reviewed Dream Desk experience exports, see [M07](metamorphosis-m07.md).

See [M08 adaptive activation review](metamorphosis-m08.md) for private, read-only recommendations scoped to retained Academy exercises.

See [M09 architectural evolution](metamorphosis-m09.md) for one-axis comparison proposals and unsigned review dispositions.

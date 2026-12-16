# M03 · Independent transfer examinations (v1)

Base: M02 merged at `07e2c798fdce4eae89bdc4a5c1b727c98a9fed0d`. M03 adds an examiner-held question and answer commitment, a private one-attempt evidence handoff through Dream Desk, and an offline verifier. A passing result means **exact on this exam**, not validated general competence or an educational milestone.

## What is reused

- Desk Academy's stage and course IDs and M02's canonical built-in curriculum digest. Public known-answer practice cannot qualify as a transfer examination. Exact occurrences of selected-course practice questions are rejected; paraphrases and leakage still require human review.
- The existing First Breath desk/profile witness and the Dream Desk request and receipt formats. M01's optional education witness returns the exact native preimage strings for hashing. No new IPC, no change to the transcript schema or to staffing, Right Fit, First Breath, Aptitude, ANC, or the Working Office admission boundary.
- PhiPantheon's identity contract was not available at the earlier audit. This is a local desk/profile binding, not a claim of cross-product identity continuity.

## Examiner and candidate procedure

1. A separate examiner writes a **previously unseen** one-line task for the selected courses. It must request one to four signed integer answers. Do not use a known practice fixture or include solutions or guidance in the question. Decide the expected answers before preparing the exam. Read the numeric desk, role and profile fingerprint in Academy → **Independent transfer exam**; obtain the installed model's exact advertised name and digest. The example below is public and for a dry walkthrough only.

   ```json
   {
     "desk": 1,
     "profile": "<64 hex from Academy>",
     "role": "brainc",
     "model": {"name":"qwen3:4b","digest":"<64 hex from local inventory>"},
     "config":{"stage":0,"modules":[0]},
     "question":"A read takes 83 ms and overlaps the last 16 ms of a 44 ms scan. What is the total elapsed time?",
     "expected":"111"
   }
   ```

2. From the reviewed source checkout, run `node scripts/academy-transfer.mjs prepare spec.json heldout.phitransfer examiner-key.json`. This creates two new files and prints the exam packet SHA-256 **field**, not the whole-file checksum. Keep the spec and examiner key off the candidate machine. Share only the exam packet and relay its digest through a separate trusted channel *before* the attempt. Protect both the spec and key with examiner-only storage; the CLI does not set Windows ACLs. If preparation fails partway, preserve the output and use new filenames for a new exam rather than overwriting a frozen pair.
3. Candidate: Working Office → Task inbox → Academy → select the pinned desk → **Independent transfer exam**. Select the exam file, enter the separately supplied digest, inspect the question and model pins, then stage it in Dream Desk. Nothing is sent merely by inspecting or staging. If you separately approve live inference, click **Send local message** once. The UI refuses edited inputs, prior turns, course guidance, model/role/budget drift, and an exam session already present in Dream history. The built-in Dream Desk role prompt still applies. No live inference is needed to test the import/stage path.
4. Return to the same desk, inspect the same packet and choose **Download private submission**. Review what you intend to disclose. It contains the exact native start/finish evidence, model identity, prompt and raw response where available. Save it before pruning Dream Desk history. Send the submission and separately communicate its displayed digest **before** opening the answer key.
5. Examiner: retain the frozen exam and candidate packet. Independently review question relevance, timing and custody, then run:

   ```sh
   node scripts/academy-transfer.mjs grade heldout.phitransfer EXAM_DIGEST attempt.phitransfer-result SUBMISSION_DIGEST examiner-key.json
   ```

   Preserve the output verdict with the two originals and privately retained key. Rerunning on the same bytes and pins reproduces the verdict. This verifies a salted commitment bound to the exact exam, exact prompt and controls, native preimage hashes and receipt links, model/role identity and completion. Failed, partial, canceled or token-limited runs are retained without a grade; a normally completed wrong answer is a mismatch. Do not retry or discard a negative result simply to obtain a pass.

## Boundaries

- Unsigned hashes detect changes against independently retained pins. They do not authenticate examiner or provider, prove timing without external custody, attest model weights, rule out coaching or guarantee one attempt outside this app. The examiner must operate independently; the CLI alone does not establish that fact. This small protocol does not blind a reviewer to the model or desk.
- The UI checks retained attempt history and refuses ambiguous exports. It is not a durable single-use authorization system or a defense against someone deleting history or forging data on their own machine. Exported submissions are usable offline independently of the 64-request history limit; there is no automatic transcript append or promotion from a result.
- No private packets, questions, answers, profiles or results are supplied to the Pages build. No dependencies, network services, automatic inference, dispatch, training, installation, privileges or release changes.
- Automated Node tests and the R21 Academy Chromium flow exercise synthetic receipts, not real inference. On the reviewed Windows artifact, check native file selection, stage-only behavior, a separately approved exact request, export after restart, and independent CLI replay. No field or live Ollama qualification is asserted here.
- M04 stays separate. If accepted, use explicit formation manifests to name the model, optional modules and educational evidence references without implying transferred qualification.

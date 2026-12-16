# M04 · Portable ΦGenome formation manifests

Baseline: M03 merged at `46f3fb51d1f6e4d4a0e0d34d5c1ed925a45d3468`.
This change adds a descriptive artifact, not an execution route. A formation names the configuration an operator intends to study; it is not a staffing change, a running agent, a memory binding, or evidence that competence transferred.

## Create and independently inspect

1. In the desktop build go to Working Office → Task inbox → Academy. Select a desk and open **ΦGenome · private formation manifest**.
2. Choose the curriculum currently shown in Academy (an unsaved draft is allowed; nothing is saved). Click **Read formation model inventory**, then explicitly select an installed model name and its Ollama-advertised manifest digest.
3. Select zero or more stock modules in the desired order. The list reuses the nine named sections of [the versioned Foundry genome](../experiments/cognitive-foundry/personality-genome.v1.json), unchanged. This does not claim the imported Monday runtime behaved this way or reuse sealed ΦGenome experiment data.
4. Optionally include the current M01 transcript head and/or enter an M03 verdict digest. Preview the exact formation, then download the `.phigenome` file. Export checks again for model digest drift, transcript-head changes, or plan/profile edits. Review the file before sharing it and communicate the displayed packet digest separately; it isn't the whole-file checksum.
5. In desktop Academy, open the file with the supplied digest and select **Inspect formation offline**. The validator rebuilds the entire canonical packet from locally known schemas and catalog entries. The inspection shows whether the desk/profile and current transcript head match, without fetching Ollama or applying the formation. The separate **Compare advertised model pin** button reads local inventory and distinguishes match, changed digest, and missing model.

## Contract and limits

- `phimada.academy.formation.v1` is bounded canonical UTF-8 JSON. The SHA-256 covers `[schema, body]`; the genome spec and each selected module also have SHA-256 pins. Each module pin covers its source schema, source ID, revision, section ID and text. Array order is significant. The verifier rejects noncanonical files, duplicate or unknown modules, module and curriculum substitution, and attempts to add prompt bodies, bound memory, qualification, or authority even if a new checksum was computed.
- The only educational data copied is a curriculum selection and digest, plus optional transcript-head and verdict digest references. Prompt and reply text, answers, scorecards, examiner keys, profile names, and memory stay out. Model names and profile/record fingerprints can still identify or correlate local activity; the file is private by default.
- A transcript match is the validated **current** local head on the matching desk. No inference about an older historical reference or external evidence is made. A transfer verdict digest is an **unverified reference**, not a verdict check or a pass. The M03 offline verifier remains the independent path for reviewing that exam.
- The packet is unsigned; independently supplied pins verify byte/integrity agreement, not authorship. Ollama inventory compares advertised digests, not independently verified local weight bytes or device placement. A module selection is not rendered, sent as instructions, or automatically applied.
- No changes to native IPC, authorization, payroll, staffing, transcripts, or prior experimental evidence. Public Pages exclude M04. Browser fixture verification uses mocked inventory; Windows native file selection and a real inventory comparison remain field checks. No live inference is needed to do either.
- M05 is separate: compare before/after formations explicitly and preserve historical receipts, without copying model-specific evidence or standing onto a replacement.

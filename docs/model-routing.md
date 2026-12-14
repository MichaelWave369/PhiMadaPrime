# Autonomous Office · Rung 07 · Shared model planner

Open Working Office → Task inbox → Approved shift. Check local models and select one to three queued briefs. Open **Shared model planner** and choose **Compare installed models**. Selecting a model exposes the existing memory controls. Changing a model, budget or task selection resets the comparison. Review the final selection separately.

![Synthetic planner showing a resident model and smaller alternative](planner.jpg)

## Decision rules

The comparison uses one local capacity snapshot and Ollama's resident list. It excludes estimates outside the [current limits](shift-resources.md) and incompatible recovery fingerprints from the suggestion. Among remaining models, each selected brief votes for its role's preferred SHA-256. Ties favor a single matching name and digest with at least 8,192 reported context tokens, then smaller files, then inventory order. Missing residency gives no bonus. A suggestion does not establish model quality, device execution or cache reuse. Review and native admission still recheck the selected model.

**Prefer** stores a digest per role in this WebView profile. **Forget** removes it. Preferences apply to all desks with that role. No prompts, replies or permissions are stored there. The planner never switches a running shift. One fingerprint serves the serial queue. Each request retains its own task ID, empty prior conversation and saved role and brief. Logical separation does not guarantee physical memory isolation.

CPU preload and unload reuse Dream Desk's explicit operations in the local admission lane. Confirmation affects other clients using that Ollama instance. Preload checks capacity first and requests a two-minute CPU load with a 4,096 context. An automatic shift can cause a reload. Neither comparison nor selecting a suggestion requests a preload.

After a link, the current view shows available provider timing, generation rate and reported VRAM versus total residency. These figures are observations for that brief. Missing values remain unknown. Use Dream Desk for retained evidence. The shift checkpoint does not store metrics.

## Independent WaveLab procedure

Use a backed-up disposable profile, synthetic briefs and existing local models. Keep [all nine gates](working-office.md) open. Do not run Project 001.

1. Verify candidate hashes and read-only startup. Enable Working Office, select synthetic briefs with distinct roles and compare. Check fingerprints and context against the local inventory and Ollama's running models. Record UTC time and memory. Verify no generation or residency change.
2. Prefer a fitting model for one role. Restart, reselect the briefs and verify the preference. Forget it and check that ranking updates. Raise the RAM reserve beyond available capacity and verify there is no eligible suggestion. Review must hold.
3. Open and cancel preload and unload separately. Verify no state change. Stop here unless separately authorized to change local residency or run synthetic inference.
4. With authorization and an idle provider, confirm a preload, refresh the comparison, then confirm unload and compare again. Record observed placement and any mismatch. Under separate inference approval, compare per-brief numbers to retained receipts. Check distinct session IDs and absence of prior conversation. Repeat pause and recovery with the original digest.
5. Record unknowns and failures. Preserve evidence privately and follow the existing rollback procedure if needed.

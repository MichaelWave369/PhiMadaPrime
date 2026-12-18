# ΦAscendancy R11: Crafting Foundry

Baseline: R10 merge `02c490e6113f5ca6ad10074b7df040882d02f5c2`.

Private Character Sheet → Crafting Foundry. V1 creates a new content-addressed, immutable-by-convention JSON recipe for scientist or architect artifact review. It selects the published PhiBot contract pinned by the existing expected Foundry manifests and reuses the capability gem validator to construct a bounded review plan. The manifest fingerprint is expected source metadata, not verified local model bytes. The file contains no live artifact, worker ID, configured model, credentials, commands, user path or authorization. Changes to registered contract data produce different bytes and a different ID.

The source artifact schema is **not** the input schema of the review gem. The explicit manual handoff from the artifact to a review brief is marked **not implemented**: no conversion or execution occurs. Neither schema knowledge nor a hash constitutes authentication or qualification. No registry, source weights, qualification state, equipment or private records are changed. A recipe remains untested. Verify Recipe File regenerates the known recipe and refuses altered data, unexpected fields, incompatible versions or noncanonical bytes. The only output action is an explicit local download. No dispatch, inference, training, installation or external calls.

PhiBot reference revision: `cd5c5f5c406e5788b8ad9fa34ab20aeaab4353bd`. PhiPantheon was not accessible through the connected repository lookup; no PhiPantheon adapter or identity claims are included. Public Pages excludes the private Crafting Foundry panel. To reproduce, run `npm test`, both frontend builds and the compiled Chromium walkthrough; hosted and WaveLab tests are separate.

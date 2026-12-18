# ΦAscendancy R10: HogΦ educational interfaces

Baseline: ΦMadaPrime R09 merge `a537f0730581e6dd2021cb6c0e44e1790c9a79fe`.
HogΦ reference: `c6242c0aa1ca4a04ba741189453ddfa764516035` (HΦ01 admissions).
The browser verifier adapts the upstream MIT schema/digest logic to Web Crypto, with no runtime dependency on HogΦ. Upstream remains unchanged.

Working Office → Personnel → worker → Open ΦAscendancy → **HogΦ · Education Exchange**.

- **Enrollment review:** choose an HΦ01 canonical record up to 16 KiB. The verifier checks strict schema, the record ID and SHA-256 receipt, and the established `phimada:desk-NN` identity against this local stable personnel slot. An optional external receipt comparison is not authentication. The claimed model may be compared to the last exact advertised pin, if available. A mismatch is historical/different, not a replacement or migration. HΦ01 competence remains unverified.
- **Curriculum review:** use the existing built-in ΦSkillPack contract. A valid pack shows the stage, curriculum version, courses and public practice count. It grants no credit. To use the curriculum as an unsaved study plan, use Desk Academy's existing ΦSkillPack entry point.
- These are separate offline reviews. No file is transmitted, saved or interpreted as a credential, exam result, authorization, enrollment action, or proof of model training. No actual records are included, no remote accounts or XI Room changes, and the public bundle excludes the private panel. HogΦ HΦ02–HΦ09 and external credential verification remain separate.

The synthetic test fixture is emitted by calling the pinned upstream `canonical(createEnrollment(...))` on its public example and verified with upstream `verifyEnvelope`. A separate attempt to invoke the upstream CLI on the same synthetic input failed with `path is not defined` before output: its script puts the path declaration after a literal escaped newline in a comment. The browser only qualifies core-format interoperability, not the CLI. No upstream repository changes or admissions were made.

Run `npm test`, both builds and `node scripts/ascendancy-smoke.mjs`. Chromium uses mock IPC and the synthetic upstream fixture; installed WaveLab verification remains separate.

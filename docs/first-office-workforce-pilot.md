# Workforce pilot review guide

Start with the exact mission digest, repository, source revision, and single allowed path. The review packet is useful only when it matches the scope that the architect approved. A review-ready receipt means the local artifact passed static checks. It is not permission to publish, merge, or deploy.

## If a mission is blocked

Read the last recorded stage. If it stopped during materialization and no complete artifact exists, keep the blocked record and do not rerun that reservation. If a complete artifact exists, use recovery to verify those same bytes. Compare the exported packet and manifest against hashes retained separately.

## If a mission is revoked

Do not resume or publish from that mission. Keep the old receipt for history, but do not use it as authority. A change in source revision, target path, or scope needs a new review. A draft pull request is a handoff, not a merge.

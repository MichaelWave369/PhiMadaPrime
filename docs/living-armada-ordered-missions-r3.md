# Living Armada R3: ordered mission evidence in Mission Board

Part of PhiMadaPrime #65 and Agentora #124. The existing Mission Board's
Agentora development queue now includes a separate Ordered missions panel.
It accepts only the exact R1 index and R2 historical snapshot contracts.
See Agentora's merged R1 #191 and R2 #192.

Produce a snapshot using the original read-only Agentora CLI on a trusted
machine, with existing read credentials kept out of the browser. Import the
JSON file using the Ordered missions file input. No server or token is
needed in the office. The file is held in React memory and cleared on
Clear, invalid replacement, or leaving the component/reloading. No upload,
network fetch, local storage, new permission, workflow or dispatcher is
introduced. External source links are built from fixed GitHub paths and
validated numeric IDs / commit hashes; only explicit clicks navigate.

This is a display-only first integration, not a live feed. Every imported
claim remains explicitly unauthenticated in the browser. Run links do not
count as merges; R2 reported merge prefix is distinct from R1 links.
Recorded expiry is reevaluated locally; freshness uses a 15-minute
threshold; future observations are flagged. Missing original links remain
actionable holds rather than inviting repeat submission. Expired/revoked
records are historical only. An open window never means authorized.

Acceptance: node test, Vite build, then inspect a real R1/R2 snapshot in
the existing Mission Board. Exercise invalid replacement, clear/reload,
expiry, keyboard and mobile layout. No real historical observer field
qualification, browser acceptance, mission completion or deployment is
claimed by this change. Later a separate read-only trusted projection
transport can refresh the private office. Existing generic R1 verifier
and R9 queue behavior are unchanged.

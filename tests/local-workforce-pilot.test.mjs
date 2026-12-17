import test from "node:test";
import assert from "node:assert/strict";
import {localPilotMission} from "../src/local-workforce-pilot.mjs";

const repo = "MichaelWave369/PhiMadaPrime";
const sha = "1".repeat(40);
test("local pilot binds one exact source and fixed documentation target", () => {
  const mission = localPilotMission(repo, sha);
  assert.deepEqual(mission, localPilotMission(repo, sha));
  assert.equal(mission.sourceSha, sha);
  assert.equal(mission.path, "docs/local-pilot-review-card.md");
  assert.equal(mission.repo, repo);
  assert.notDeepEqual(mission, localPilotMission(repo, "2".repeat(40)));
  assert.ok(Buffer.byteLength(mission.body, "utf8") < 3700);
});
test("local pilot rejects absent, zero, abbreviated and substituted identities", () => {
  for(const bad of ["main", "0".repeat(40), "B".repeat(40), sha.slice(1), sha+"\n", null])
    assert.equal(localPilotMission(repo,bad), null);
  for(const bad of ["MichaelWave369/other","Other/PhiMadaPrime",repo.toLowerCase()])
    assert.equal(localPilotMission(bad,sha), null);
});

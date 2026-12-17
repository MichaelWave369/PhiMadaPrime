const TARGET = "MichaelWave369/PhiMadaPrime";
const SOURCE = /^[a-f0-9]{40}$/;

// This is a fixed mission template, not a worker, grant, or source witness.
export function localPilotMission(repo, sourceSha) {
  if (repo !== TARGET || typeof sourceSha !== "string" ||
      !SOURCE.test(sourceSha) || sourceSha === "0".repeat(40)) return null;
  return {
    repo,
    sourceSha,
    path: "docs/local-pilot-review-card.md",
    objective: "Produce one private review card explaining how to verify an offline local mission.",
    title: "Local pilot review card",
    body: "1. Compare the approved source revision and target path against the intended repository.\n" +
      "2. Check the mission binding, ledger head, and local verification receipt.\n" +
      "3. Inspect the proposed document before any separate publication decision.\n" +
      "4. Preserve blocked or interrupted evidence. Do not automatically rerun a consumed reservation."
  };
}

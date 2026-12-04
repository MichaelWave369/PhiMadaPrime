// Living Armada: display-only Agentora ordered mission observations.
// Strict shape validation does not authenticate the producer or its claims.
import { TURN_REPO, TURN_REPO_ID } from "./autonomous-turn.mjs";

export const ORDERED_LIMIT = 16384;
export const ORDERED_STALE_MS = 15 * 60 * 1000;
const INDEX = "agentora.ordered-mission-index.v1";
const HISTORY = "agentora.ordered-mission-history.v1";
const BASE = ["schema","repository","repository_id","issue_number","scope_sha256",
  "observed_utc","expires_utc","window_state","steps","linked_steps","observation",
  "dispatch_authority","merge_authority","product_verified_complete"];
const EXTRA = ["grant_run_id","control_sha","review_sha256","corroborated_merges"];
const STEP = ["step","index_state","run_id"];
const PROOF = ["evidence_state","pr_number","tested_sha","merge_sha"];
const WINDOWS = ["REVOKED_OBSERVED","NOT_YET_OPEN","EXPIRED","OPEN_WINDOW_UNVERIFIED"];
const POS = n => Number.isSafeInteger(n) && n > 0;
const SHA = x => typeof x === "string" && /^[a-f0-9]{40}$/.test(x);
const DIGEST = x => typeof x === "string" && /^[a-f0-9]{64}$/.test(x);
function need(ok) { if (!ok) throw Error("Invalid ordered mission snapshot."); }
function keys(value, expected) {
  return value !== null && typeof value === "object" && !Array.isArray(value) &&
    Object.keys(value).length === expected.length &&
    expected.every(key => Object.hasOwn(value, key));
}
function utc(value) {
  need(typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|\+00:00)$/.test(value));
  const stamp = Date.parse(value);
  need(Number.isFinite(stamp) && new Date(stamp).toISOString().slice(0,19) === value.slice(0,19));
  return stamp;
}

export function parseOrderedMission(text) {
  need(typeof text === "string" && new TextEncoder().encode(text).length <= ORDERED_LIMIT);
  const value = JSON.parse(text);
  const history = value?.schema === HISTORY;
  need((history || value?.schema === INDEX) && keys(value, history ? [...BASE,...EXTRA] : BASE));
  need(value.repository === TURN_REPO && value.repository_id === TURN_REPO_ID &&
    POS(value.issue_number) && DIGEST(value.scope_sha256) &&
    WINDOWS.includes(value.window_state) &&
    value.observation === (history ? "HISTORICAL_PREFIX_CORROBORATED" : "INDEX_ONLY_NOT_VERIFIED") &&
    value.dispatch_authority === false && value.merge_authority === false &&
    value.product_verified_complete === false &&
    Array.isArray(value.steps) && value.steps.length >= 1 && value.steps.length <= 3);
  const observed = utc(value.observed_utc), expires = utc(value.expires_utc);
  if (value.window_state === "EXPIRED") need(observed >= expires);
  if (["OPEN_WINDOW_UNVERIFIED","NOT_YET_OPEN"].includes(value.window_state)) need(observed < expires);
  if (history) need(POS(value.grant_run_id) && SHA(value.control_sha) &&
    DIGEST(value.review_sha256) && ["EXPIRED","OPEN_WINDOW_UNVERIFIED"].includes(value.window_state));
  const runs = new Set(history ? [value.grant_run_id] : []);
  const prs = new Set(), merges = new Set(history ? [value.control_sha] : []);
  let linked = 0, verified = 0, gap = false, pending = false;
  for (const [i, row] of value.steps.entries()) {
    need(keys(row, history ? [...STEP,...PROOF] : STEP) && row.step === i+1);
    const link = row.index_state === "RUN_LINK_OBSERVED";
    const fence = row.index_state === "FENCE_WITHOUT_RUN_LINK";
    const absent = row.index_state === "NO_INDEX_OBSERVED";
    need(link || fence || absent);
    need(!(gap && (link || fence)) && !(pending && link));
    if (link) {
      need(POS(row.run_id) && !runs.has(row.run_id));
      runs.add(row.run_id);
      linked++;
    } else {
      need(row.run_id === null);
      gap = true;
    }
    if (!history) continue;
    if (row.evidence_state === "HISTORICAL_MERGE_CORROBORATED") {
      need(link && verified === i && POS(row.pr_number) && !prs.has(row.pr_number) &&
        SHA(row.tested_sha) && SHA(row.merge_sha) && !merges.has(row.merge_sha));
      prs.add(row.pr_number);
      merges.add(row.merge_sha);
      verified++;
    } else {
      need(row.pr_number === null && row.tested_sha === null && row.merge_sha === null &&
        row.evidence_state === (link ? "UNVERIFIED_RUN_PENDING" : "UNVERIFIED_NO_RUN"));
      if (link) pending = true;
    }
  }
  need(value.linked_steps === linked && (!history || value.corroborated_merges === verified));
  return value;
}

export function orderedViewState(snapshot, now = Date.now()) {
  const observed = utc(snapshot.observed_utc), expires = utc(snapshot.expires_utc);
  need(Number.isFinite(now));
  const future = observed > now;
  const stale = future || now - observed > ORDERED_STALE_MS;
  const revoked = snapshot.window_state === "REVOKED_OBSERVED";
  const expired = snapshot.window_state === "EXPIRED" || now >= expires;
  const window = revoked ? "Revocation reported" : expired ? "Expired by recorded deadline" :
    snapshot.window_state === "NOT_YET_OPEN" ? "Not yet open at observation" :
      "Recorded window open; authority unverified";
  const uncertain = snapshot.steps.some(row => row.index_state === "FENCE_WITHOUT_RUN_LINK");
  const next = revoked || expired ? "Inspect historical evidence; any new work requires a fresh authorized scope." :
    uncertain ? "Inspect the original fence and run evidence. Do not repeat submission." :
    stale ? "Obtain a fresh read-only Agentora observation." :
    "Inspect the source records in Agentora. This office cannot authorize or dispatch work.";
  return { stale, future, window, next, remainingMs: revoked || expired || future ? null : Math.max(0,expires-now) };
}

// Synthetic preview only. No transport, persistence, tool or inference imports.
export const routes = Object.freeze(["ORI experience intake", "PhiMemory9 memory gate", "ThinkTank deliberation", "Local specialist routing", "ΦEpisteme verification"]);
export function inspectFixture(value) {
  if (value?.schema !== "PhiXi.GrandRoundtable.Synthetic.v1" || value.classification !== "SYNTHETIC_ONLY"
      || ["posting_authority", "inference_authority", "memory_promotion_authority"].some(k => value[k] !== false)
      || !Array.isArray(value.messages) || !Array.isArray(value.carry_versions)
      || !Array.isArray(value.observations) || value.messages.length !== 2
      || value.carry_versions.length !== 1 || value.observations.length !== 1
      || value.cursor !== 2 || value.observations[0]?.provenance !== "SYNTHETIC_UNTRUSTED_EXTERNAL_DATA"
      || value.messages.some((m,i) => m.id !== i+1 || m.payload?.id !== m.id || typeof m.payload.body !== "string" || typeof m.payload.author !== "string")
      || typeof value.carry_versions[0]?.payload?.content !== "string") {
    throw Error("Synthetic fixture refused");
  }
  return value;
}
export function previewRoute(route, messageId, state) {
  if (state !== "ready" || !routes.includes(route) || ![1,2].includes(messageId)) throw Error("Preview refused");
  return {route, messageId, classification:"SYNTHETIC_REVIEW_ONLY",
    governance:"DENIED_EXTERNAL_ACTION", dispatched:false, posting:false, inference:false, memoryPromotion:false};
}
export function transition(state, action) {
  if (action === "stop") return "stopped";
  if (action === "pause" && state === "ready") return "paused";
  if (action === "resume" && state === "paused") return "ready";
  if (action === "load" && state === "idle") return "ready";
  return state;
}

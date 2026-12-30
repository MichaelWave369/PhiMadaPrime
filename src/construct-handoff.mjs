// Inert, fail-closed import for the first Construct integration. No dispatch.
export function reviewConstructHandoff(text) {
  const reject = () => ({ accepted: false, authority: "none", execution: "blocked" });
  if (typeof text !== "string" || new TextEncoder().encode(text).length > 4096) return reject();
  let item;
  try { item = JSON.parse(text); } catch { return reject(); }
  const exact = (value, keys) => value !== null && typeof value === "object" &&
    !Array.isArray(value) && Object.keys(value).length === keys.length &&
    keys.every(k => Object.hasOwn(value, k));
  if (!exact(item, ["format","id","producer","capability","authority","evidence","parameters","status"])) return reject();
  const p = item.parameters;
  if (item.format !== "phi.construct.handoff/1" ||
      typeof item.id !== "string" || !/^[a-z][a-z0-9-]{0,39}$/.test(item.id) ||
      item.producer !== "focusbridge21" || item.capability !== "audio.funk-sync.describe" ||
      item.authority !== "none" || item.evidence !== "synthetic" || item.status !== "proposal-only" ||
      !exact(p, ["leftHz","rightHz","offsetHz","durationSeconds"])) return reject();
  const integer = (n, min, max) => Number.isSafeInteger(n) && n >= min && n <= max;
  if (!integer(p.leftHz, 40, 400) || !integer(p.rightHz, 40, 400) ||
      !integer(p.offsetHz, 0, 40) || p.offsetHz !== Math.abs(p.rightHz - p.leftHz) ||
      !integer(p.durationSeconds, 1, 30)) return reject();
  return { accepted: true, authority: "none", execution: "blocked", proposal: item };
}

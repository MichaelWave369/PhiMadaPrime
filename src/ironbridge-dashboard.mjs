// IB02 derives read-only display data from the immutable IB01 rehearsal vectors.
import {SCHEMA,canonical,exact,fingerprint,need,sha} from "./ironbridge-plan.mjs";
import {POLICY,replayIronBridge} from "./ironbridge-policy.mjs";

export const VECTOR_SHA256="b3dada73d84957e1fb2af6f1ebac881e10e56518269cfafe507a2d4f5cfe8721";
export const dashboardCases=Object.freeze({
  cpu_fixture_success:"CPU fixture · normal outcome",
  restart_after_reservation:"CPU fixture · restart after reservation",
  public_target_held:"Public execution target · policy hold"
});
const enc=new TextEncoder();
const digest=async b=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),
  x=>x.toString(16).padStart(2,"0")).join("");

export async function reviewDashboardFixture(raw,selected,mode){
  need(Object.hasOwn(dashboardCases,selected)&&["preview","replay"].includes(mode),"Choose a fixed IronBridge fixture.");
  need(typeof raw==="string"&&raw.length<=32768,"Fixture exceeds its size limit.");
  const bytes=enc.encode(raw);
  need(bytes.length<=32768&&await digest(bytes)===VECTOR_SHA256,"Pinned fixture bytes differ. No preview or replay.");
  const data=JSON.parse(raw);
  need(exact(data,"cases,policy_sha256,schema")&&data.schema==="IronBridge.TestVectors.v1"&&
    data.policy_sha256===await fingerprint(POLICY)&&Array.isArray(data.cases)&&data.cases.length===3,
    "Fixture policy or catalog differs.");
  const v=data.cases.find(x=>x.name===selected);
  need(exact(v,"expected_head,name,statuses,trace,trace_sha256")&&sha(v.expected_head)&&sha(v.trace_sha256)&&
    exact(v.trace,"events,schema")&&v.trace.schema===SCHEMA.trace&&Array.isArray(v.trace.events)&&
    v.trace.events.length>0&&Array.isArray(v.statuses)&&v.statuses.length===v.trace.events.length&&
    v.trace.events[0]?.kind==="preview"&&await fingerprint(v.trace)===v.trace_sha256,"Fixture trace differs.");
  const first=v.trace.events[0],trace=mode==="preview"?{schema:SCHEMA.trace,events:[first]}:v.trace;
  const report=await replayIronBridge(canonical(trace),mode==="replay"?{expectedHead:v.expected_head}:{});
  const expected=mode==="preview"?v.statuses.slice(0,1):v.statuses;
  need(canonical(report.events.map(e=>e.status))===canonical(expected)&&report.execution==="not_performed"&&
    report.authority==="none"&&report.reward==="none","Replay disagrees with the pinned fixture.");
  const node=first.context.telemetry;
  const {plan}=first;
  return {scenario:selected,mode,vectorSha:VECTOR_SHA256,traceSha:v.trace_sha256,expectedHead:v.expected_head,
    head:report.head,policy:report.events[0].policy,budget:plan.budget,desk:plan.desk,reference:plan.reference,pins:plan.pins,
    executionTarget:plan.execution.visibility,recipe:plan.recipe,
    node:node?{source:node.source,age_ms:first.at-node.at,epoch:node.epoch,cpu:node.cpu,ram:node.ram,disk:node.disk}:null,
    phase:report.missions[0]?.phase??"HOLD",unresolved:report.simulated_holder!==null,
    events:report.events.map(e=>({action:e.input.kind,status:e.status,reason:e.reason,sha256:e.sha256})),
    authority:"none",reward:"none",execution:"not_performed"};
}

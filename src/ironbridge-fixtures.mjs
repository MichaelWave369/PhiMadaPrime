// Synthetic examples. Every ID, observation and policy witness is invented.
import {SCHEMA,canonical,fingerprint} from "./ironbridge-plan.mjs";
import {POLICY,replayIronBridge} from "./ironbridge-policy.mjs";

export const fixtureId=n=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
export const fixtureTime=100000;
export async function fixturePlan(n=1,expected_head=null){
  return {schema:SCHEMA.plan,id:fixtureId(n),revision:1,expected_head,expires:fixtureTime+120000,
    reference:{id:fixtureId(100+n),kind:"xi_fixture"},desk:{number:11,profile:"e".repeat(64)},
    execution:{repo:POLICY.execution_repo,source_repo:"701",visibility:"private_fixture"},recipe:{id:"fixed_artifact",version:1},
    pins:{commit:"1".repeat(40),tree:"2".repeat(40),workflow:POLICY.workflow,recipe:POLICY.recipe,model:null},
    toolchain:POLICY.toolchain,input:"8".repeat(64),policy:await fingerprint(POLICY),sink:"synthetic_private_artifacts",
    budget:{capability:"cpu",cpu:4,ram_mib:8192,disk_mib:4096,deadline_ms:900000,accelerator_mib:0},dependencies:[]};
}
export function fixtureContext(plan,at=fixtureTime,epoch=3){
  return {schema:SCHEMA.context,expected_epoch:epoch,grant:"unchanged",witness:{pins:{...plan.pins},source_repo:plan.execution.source_repo,desk_profile:plan.desk.profile,toolchain:plan.toolchain,input:plan.input},
    telemetry:{schema:SCHEMA.node,source:"synthetic_fixture",node:fixtureId(300),at,epoch,os:"windows",arch:"x64",
      cpu:{logical:24,load:250},ram:{total:32768,free:24576},disk:{total:102400,free:81920},gpu:null,npu:null,
      runner:"idle",native:"idle",user:"available"}};
}
export const fixtureGraph=plan=>[{id:plan.id,depends:[]}];
export const encodeTrace=events=>canonical({schema:SCHEMA.trace,events});
export const fixtureReplay=(events,expectedHead)=>replayIronBridge(encodeTrace(events),{expectedHead});
export async function fixtureEvents(options={}){
  const plan=await fixturePlan(),expected=await fingerprint(plan),id=plan.id,at=fixtureTime,w=fixtureContext(plan);
  const events=[{kind:"preview",at,id,plan,context:w,graph:fixtureGraph(plan)},
    {kind:"review",at:at+1,id,expected,decision:"approve",context:w}];
  const approval=(await fixtureReplay(events)).head;
  events.push({kind:"reserve",at:at+2,id,expected,approval,context:w});
  const lease=(await fixtureReplay(events)).head;
  if(options.reservedOnly)return {events,plan,expected,approval,lease};
  events.push({kind:"simulate_start",at:at+3,id,expected,lease,context:w},
    {kind:"finish",at:at+4,id,expected,lease,outcome:"success"});
  return {events,plan,expected,approval,lease};
}

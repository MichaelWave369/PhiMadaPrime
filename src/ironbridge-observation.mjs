// Separate from the IB01 synthetic policy. No witness from this view can authorize a job.
import {exact,int,need} from "./ironbridge-plan.mjs";
export const OBSERVATION_TTL_MS=5000;
const fields="admission,arch,authority,available_parallelism,classification,collection_ms,cpu_load,dedicated_guest_disk,gpu,npu,os,physical_ram,runner,schema";
export function inspectLocalObservation(row,elapsed){
  need(exact(row,fields)&&row.schema==="IronBridge.LocalObservation.v1"&&row.classification==="native_os_snapshot"&&
    row.authority==="none"&&row.admission==="not_evaluated"&&["windows","other"].includes(row.os)&&
    ["x86_64","aarch64","other"].includes(row.arch)&&int(row.collection_ms,0,OBSERVATION_TTL_MS-1)&&
    (row.available_parallelism===null||int(row.available_parallelism,1,4096))&&
    [row.cpu_load,row.dedicated_guest_disk,row.gpu,row.npu,row.runner].every(v=>v===null),"Unrecognized or out-of-scope native observation.");
  const ram=row.physical_ram;
  need(ram===null||(row.os==="windows"&&exact(ram,"free_bytes,total_bytes")&&int(ram.total_bytes,1,Number.MAX_SAFE_INTEGER)&&
    int(ram.free_bytes,0,ram.total_bytes)),"Invalid physical memory observation.");
  need(Number.isFinite(elapsed)&&elapsed>=0&&elapsed<OBSERVATION_TTL_MS&&
    row.collection_ms<=Math.ceil(elapsed)+1,"Local resource observation is stale or its timing is inconsistent.");
  return {availableParallelism:row.available_parallelism,ram,platform:row.os,arch:row.arch,
    status:row.available_parallelism===null||ram===null?"HOLD_MISSING":"OBSERVATION_ONLY",validForMs:OBSERVATION_TTL_MS-elapsed};
}

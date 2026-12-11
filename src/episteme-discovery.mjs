import {isFt0Receipt} from "./episteme-receipt.mjs";
import retained from "../integrations/episteme/ft0-discovery-review.json" with {type:"json"};
export const PHIDISCOVERY_REVISION="bb51df2fa556e9df1dba5bf14528ae725fc0fbc1";
export function buildFt0ReviewPacket(receipt){
  if(!isFt0Receipt(receipt))throw new TypeError("expected the exact FT-0 finite receipt");
  return {schema:"phimadaprime.episteme.discovery-packet.v1",authority:"none",
    review_profile:"synthetic-ft0-only",phidiscovery_revision:PHIDISCOVERY_REVISION,receipt};
}
function matches(value,expected){
  if(Array.isArray(expected))return Array.isArray(value)&&value.length===expected.length&&expected.every((v,i)=>matches(value[i],v));
  if(expected!==null&&typeof expected==="object")return value!==null&&typeof value==="object"&&!Array.isArray(value)&&
    Object.keys(value).length===Object.keys(expected).length&&Object.entries(expected).every(([k,v])=>Object.hasOwn(value,k)&&matches(value[k],v));
  return value===expected;
}
// Accept only the byte-exact canonical stdout from the pinned offline engine
// (optional terminal newline). A plain string equality also rejects duplicate-key ambiguity.
export function acceptFt0Review(text){
  if(typeof text!=="string"||text.length>8192)return false;
  const canon=v=>v===null||typeof v!=="object"?JSON.stringify(v):Array.isArray(v)?
    "["+v.map(canon).join(",")+"]":
    "{"+Object.keys(v).sort().map(k=>JSON.stringify(k)+":"+canon(v[k])).join(",")+"}";
  return text.replace(/\r?\n$/,"")===canon(retained)&&matches(retained.authority,"none");
}
export function retainedFt0Stage(){return retained.plan.candidates[0].current_evidence_stage;}
export function retainedFt0Questions(){return retained.plan.candidates[0].collaborator_tasks.map(task=>task.question);}


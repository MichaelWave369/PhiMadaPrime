import {exact, int, need, sha} from "./ironbridge-plan.mjs";

export const MISSION=Object.freeze({
  repo:"MichaelWave369/PDFPhi",base:"093f14d89f3811ffad66fb1fbf54e821134917e4",
  candidate:"c259efe7544da38dfaad5426a8b470750764d5e8",
  plan:"ccedc06744cf481f210205f0eff206e70e82ff2fdb8ffdc981590d5203b89013",
  patch:"0ffac230d447e19eae0f4589aabc38f9a8d840db2b89855a7f185f30b5c8f6e4",
  path:"tests/document-import.browser.ts",executor:"unqualified",dispatch:false,publication:false
});
export const P02=Object.freeze({
  ...MISSION,id:"p02",schema:"phimada.office.pdfphi-request.v3",
  candidate:"57b433fb7369a4416b1c634f7a1e45afda6a85fd",
  plan:"8b026a5509b83e18602a2bf9d4c26b7018d9e0a5840c783363069cfe808ef7be",
  patch:"58a91b67fc1e2375fd7c1556a3b890c5afedab402e4357252a562c7f502f5682"
});
export function pdfphiMission(pilot="p01"){
  if(pilot==="p01")return MISSION;
  if(pilot==="p02")return P02;
  throw Error("Unknown fixed PDFPhi pilot.");
}
export const MAX_PACKET=1_750_000;
const MAX_LOG=262144;
const steps=["core","types","build","browser"];
const stopNames=[null,"CANCELLED","DEADLINE","OUTPUT_LIMIT"];
const enc=new TextEncoder(), dec=new TextDecoder("utf-8",{fatal:true});
const schema="phimada.office.pdfphi-return.v1";

function canonical(x,depth=0){
  need(depth<=8,"Packet nesting exceeds limit.");
  if(x===null||typeof x==="boolean"||typeof x==="string"||Number.isSafeInteger(x))return JSON.stringify(x);
  if(Array.isArray(x)){
    need(x.length<=16,"Too many packet rows.");
    return "["+x.map(v=>canonical(v,depth+1)).join(",")+"]";
  }
  need(x&&typeof x==="object","Malformed packet.");
  const keys=Object.keys(x).sort();
  need(keys.length<=16&&keys.every(k=>/^[a-z][a-z0-9_]*$/i.test(k)&&k!=="constructor"),"Invalid packet keys.");
  return "{"+keys.map(k=>JSON.stringify(k)+":"+canonical(x[k],depth+1)).join(",")+"}";
}
function parse(data){
  const s=dec.decode(data);
  const parsed=JSON.parse(s);
  need(canonical(parsed)+"\n"===s,"Duplicate fields or noncanonical packet.");
  return parsed;
}
function bytes(b64,max){
  need(typeof b64==="string"&&b64.length<=4*Math.ceil(max/3)&&
    b64.length%4===0&&/^[A-Za-z0-9+/]*={0,2}$/.test(b64),"Invalid evidence encoding.");
  const data=atob(b64);
  need(data.length<=max&&btoa(data)===b64,"Evidence encoding mismatch.");
  return Uint8Array.from(data,c=>c.charCodeAt(0));
}
export async function packetDigest(data){
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",data)),
    b=>b.toString(16).padStart(2,"0")).join("");
}
export async function verifyPDFPhiReturn(input,pin,expectedRequest=null,pilot="p01"){
  const mission=pdfphiMission(pilot);
  need(pilot==="p01"||sha(expectedRequest),"Recover or prepare the exact P02 request before reviewing its return.");
  need(input instanceof Uint8Array&&input.length>0&&input.length<=MAX_PACKET&&sha(pin),
    "A bounded packet and separately recorded SHA-256 are required.");
  need(await packetDigest(input)===pin,"Packet SHA-256 mismatch.");
  const value=parse(input);
  need(exact(value,"files,schema")&&value.schema===schema&&
    exact(value.files,"logs,patch,receipt,reservation"),"Unsupported PDFPhi packet.");
  const {logs,patch,receipt,reservation}=value.files;
  const reservationBytes=bytes(reservation,4096), res=parse(reservationBytes);
  const requestBound=exact(res,"candidate,chromium,node,planSha,requestSha")&&sha(res.requestSha);
  need((requestBound||exact(res,"candidate,chromium,node,planSha"))&&
    (expectedRequest===null||(requestBound&&res.requestSha===expectedRequest))&&res.planSha===mission.plan&&
    res.candidate===mission.candidate&&[res.node,res.chromium].every(s=>typeof s==="string"&&s.length>0&&s.length<=512&&/^[\x20-\x7e]+$/.test(s)),
    "Reservation does not match the fixed PDFPhi mission.");
  const seal=parse(bytes(receipt,65536)), b=seal?.body;
  need(exact(seal,"body,sha256")&&sha(seal.sha256)&&
    exact(b,"authority,patchSha,reservationSha,status,steps")&&b.authority==="none"&&
    b.patchSha===mission.patch&&await packetDigest(bytes(patch,131072))===b.patchSha&&
    await packetDigest(reservationBytes)===b.reservationSha&&
    await packetDigest(enc.encode(canonical(b)+"\n"))===seal.sha256,"Receipt or patch identity differs.");
  need(["FAILED","REVIEW_READY"].includes(b.status)&&Array.isArray(b.steps)&&b.steps.length>0&&b.steps.length<=steps.length&&
    exact(logs,steps.slice(0,b.steps.length).sort().join(",")),"Unknown terminal evidence layout.");
  let success=true;
  for (const [i,step] of b.steps.entries()){
    need(exact(step,"duration_ms,exit,logSha,name,stop")&&step.name===steps[i]&&sha(step.logSha)&&
      int(step.duration_ms,0,600000)&&int(step.exit,-255,255)&&stopNames.includes(step.stop)&&success,
      "Test steps are missing, reordered, or continued after failure.");
    need(await packetDigest(bytes(logs[step.name],MAX_LOG))===step.logSha,"Test log bytes differ.");
    success=step.exit===0&&step.stop===null;
  }
  need(b.status==="REVIEW_READY"?(success&&b.steps.length===steps.length):!success,
    "Reported outcome contradicts the exit records.");
  return {packetSha:pin,requestSha:res.requestSha??null,receiptSha:seal.sha256,status:b.status,steps:b.steps.map(({name,exit,duration_ms,stop})=>
    ({name,exit,durationMs:duration_ms,stop})),origin:"imported_lab_evidence",authority:"none"};
}

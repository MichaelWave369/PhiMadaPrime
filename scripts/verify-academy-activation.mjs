// Offline exact replay against a private M08 review record and its source files.
import {open} from "node:fs/promises";
import {MAX_TRANSCRIPT_BYTES} from "../src/academy-transcript.mjs";
import {FORMATION_LIMIT} from "../src/academy-formation.mjs";
import {reviewActivation} from "../src/academy-activation.mjs";

async function read(path,max){
  const fd=await open(path,"r");
  try{
    const s=await fd.stat();
    if(!s.isFile()||s.size>max)throw Error("Input is not a bounded evidence file.");
    const buffer=Buffer.alloc(s.size+1);
    const {bytesRead}=await fd.read(buffer,0,buffer.length,0);
    if(bytesRead!==s.size||(await fd.stat()).size!==s.size)throw Error("Input file changed or was incomplete.");
    return new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(buffer.subarray(0,bytesRead));
  }finally{await fd.close();}
}
try{
  const [a,pinA,b,pinB,t,record,pin,workerName]=process.argv.slice(2);
  if(process.argv.length!==10||!/^[a-f0-9]{64}$/.test(pin))
    throw Error("Use: FORMATION_A PIN_A FORMATION_B PIN_B TRANSCRIPT REVIEW_RECORD REVIEW_PIN WORKER_NAME");
  const [rawA,rawB,transcriptRaw,saved]=await Promise.all([read(a,FORMATION_LIMIT),read(b,FORMATION_LIMIT),
    read(t,MAX_TRANSCRIPT_BYTES),read(record,262144)]);
  const r=JSON.parse(saved);
  if(r.sha256!==pin||r.body?.candidates?.length!==2)throw Error("Review record pin or shape does not match.");
  const c=r.body.candidates;
  const inventory=[...new Map(c.map(x=>[x.model.name,x.observedDigests])).entries()]
    .flatMap(([name,ds])=>ds.map(digest=>({name,digest})));
  const replay=await reviewActivation({files:[{raw:rawA,pin:pinA},{raw:rawB,pin:pinB}],
    desk:r.body.desk,worker:{name:workerName,role:r.body.role},config:r.body.objective.config,
    set:r.body.objective.set,transcriptRaw,inventory});
  if(replay!==saved)throw Error("Recomputed activation review differs.");
  process.stdout.write(replay);
}catch(e){console.error(e.message);process.exitCode=1;}

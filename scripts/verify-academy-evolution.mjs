// Offline exact replay against a private M09 proposal/disposition and its source files.
import {open} from "node:fs/promises";
import {MAX_TRANSCRIPT_BYTES} from "../src/academy-transcript.mjs";
import {FORMATION_LIMIT} from "../src/academy-formation.mjs";
import {EVOLUTION_LIMIT,verifyEvolution} from "../src/academy-evolution.mjs";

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
  const [a,pinA,b,pinB,t,activation,activationPin,workerName,record,pin]=process.argv.slice(2);
  if(process.argv.length!==12)throw Error("Use: A PIN_A B PIN_B TRANSCRIPT ACTIVATION_RECORD ACTIVATION_PIN WORKER_NAME ARCHITECTURE_RECORD ARCHITECTURE_PIN");
  const [rawA,rawB,transcriptRaw,reviewRaw,raw]=await Promise.all([
    read(a,FORMATION_LIMIT),read(b,FORMATION_LIMIT),read(t,MAX_TRANSCRIPT_BYTES),
    read(activation,262144),read(record,EVOLUTION_LIMIT)]);
  await verifyEvolution(raw,pin,{files:[{raw:rawA,pin:pinA},{raw:rawB,pin:pinB}],
    transcriptRaw,reviewRaw,reviewPin:activationPin,workerName});
  process.stdout.write(raw);
}catch(e){console.error(e.message);process.exitCode=1;}

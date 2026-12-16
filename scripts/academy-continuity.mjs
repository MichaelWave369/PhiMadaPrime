// Offline exact replay against two pinned formation files and one private M01 backup.
import {open} from "node:fs/promises";
import {MAX_TRANSCRIPT_BYTES} from "../src/academy-transcript.mjs";
import {FORMATION_LIMIT} from "../src/academy-formation.mjs";
import {reviewContinuity} from "../src/academy-continuity.mjs";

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
  const [prior,beforePin,replacement,afterPin,backup,expected]=process.argv.slice(2);
  if(!backup||process.argv.length>8)throw Error("Use: PRIOR PRIOR_DIGEST REPLACEMENT REPLACEMENT_DIGEST TRANSCRIPT [REVIEW_DIGEST]");
  const [beforeRaw,afterRaw,transcriptRaw]=await Promise.all([read(prior,FORMATION_LIMIT),
    read(replacement,FORMATION_LIMIT),read(backup,MAX_TRANSCRIPT_BYTES)]);
  const raw=await reviewContinuity({beforeRaw,beforePin,afterRaw,afterPin,transcriptRaw});
  if(expected!==undefined&&JSON.parse(raw).sha256!==expected)throw Error("Recomputed continuity digest differs.");
  process.stdout.write(raw);
}catch(e){console.error(e.message);process.exitCode=1;}

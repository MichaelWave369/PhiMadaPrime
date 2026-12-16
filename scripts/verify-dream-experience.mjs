import {open} from "node:fs/promises";
import {DREAM_EXPERIENCE_LIMIT,verifyDreamExperience} from "../src/dream-consolidation.mjs";
try{
  if(process.argv.length!==4)throw Error("Use: verify-dream-experience.mjs ARCHIVE SEPARATE_DIGEST");
  const fd=await open(process.argv[2],"r");
  let raw;
  try{
    const s=await fd.stat();
    if(!s.isFile()||s.size>DREAM_EXPERIENCE_LIMIT)throw Error("Experience archive unavailable or too large.");
    const b=Buffer.alloc(s.size+1),v=await fd.read(b,0,b.length,0);
    if(v.bytesRead!==s.size||(await fd.stat()).size!==s.size)throw Error("Experience archive changed or is incomplete.");
    raw=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(b.subarray(0,v.bytesRead));
  }finally{await fd.close();}
  const p=await verifyDreamExperience(raw,process.argv[3]);
  console.log(JSON.stringify({sha256:p.sha256,classification:p.body.classification,sourceCount:p.body.sources.length}));
}catch(e){console.error(e.message);process.exitCode=1;}

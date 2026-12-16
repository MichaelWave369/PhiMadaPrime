import {open} from "node:fs/promises";
import {exportSkillPack,inspectSkillPack,SKILLPACK_LIMIT} from "../src/academy-skillpack.mjs";

async function readBounded(path){
  const f=await open(path,"r");
  try{
    const stat=await f.stat();
    if(!stat.isFile()||stat.size>SKILLPACK_LIMIT)throw Error("Expected a regular SkillPack up to 32 KiB.");
    const buffer=Buffer.alloc(SKILLPACK_LIMIT+1);
    let size=0;
    while(size<buffer.length){
      const {bytesRead}=await f.read(buffer,size,buffer.length-size,size);
      if(!bytesRead)break;
      size+=bytesRead;
    }
    if(size>SKILLPACK_LIMIT)throw Error("SkillPack grew beyond its bound.");
    return new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(buffer.subarray(0,size));
  }finally{await f.close();}
}
try{
  const [mode,...args]=process.argv.slice(2);
  if(mode==="export"&&args.length===2&&/^[0-3]$/.test(args[0])&&/^[0-5](,[0-5])?$/.test(args[1])){
    process.stdout.write(await exportSkillPack({stage:Number(args[0]),modules:args[1].split(",").map(Number)}));
  }else if(mode==="inspect"&&args.length>=1&&args.length<=2){
    const packet=await inspectSkillPack(await readBounded(args[0]),args[1]??null);
    console.log(JSON.stringify({id:packet.body.id,sha256:packet.sha256,curriculum:packet.body.curriculum,
      classification:"BUILT_IN_CURRICULUM_MATCH_UNSIGNED",fixtures:packet.body.fixtures.length,authority:"none"}));
  }else throw Error("Use export STAGE COURSE[,COURSE] or inspect PACK [EXPECTED_DIGEST].");
}catch(error){console.error("SkillPack refused:",error.message);process.exitCode=1;}

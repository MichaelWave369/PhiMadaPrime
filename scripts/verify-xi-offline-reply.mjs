// Local verifier. Supply only synthetic evidence copies; nothing is sent or written.
import {openSync,closeSync,fstatSync,lstatSync,readSync,readFileSync,constants} from "node:fs";
import {verifyXiHandoff} from "../src/xi-handoff.mjs";

function readBounded(path,limit){
  if(!lstatSync(path).isFile())throw Error("Only regular synthetic input files are allowed.");
  const fd=openSync(path,constants.O_RDONLY|(constants.O_NONBLOCK??0)|(constants.O_NOFOLLOW??0));
  try{
    const stat=fstatSync(fd), buffer=Buffer.alloc(limit+1);
    if(!stat.isFile()||stat.size>limit)throw Error("Invalid input file type or size.");
    let count=0;
    while(count<=limit){
      const n=readSync(fd,buffer,count,buffer.length-count,null);
      if(n===0)break;
      count+=n;
    }
    if(count>limit||count!==stat.size)throw Error("Input changed or exceeded its bound.");
    return new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(buffer.subarray(0,count));
  }finally{closeSync(fd);}
}
try{
  const [packet,expectedPin,plans,collective]=process.argv.slice(2);
  if(process.argv.length!==6)throw Error("Usage: node scripts/verify-xi-offline-reply.mjs PACKET PIN XI03-PLANS XI05-EVENTS");
  const fixture=readFileSync(new URL("../src/fixtures/xi-addressing-v1.json",import.meta.url),"utf8");
  const summary=await verifyXiHandoff({packetRaw:readBounded(packet,16384),expectedPin,fixture,
    plansRaw:readBounded(plans,196608),collectiveRaw:readBounded(collective,262144)});
  console.log(JSON.stringify(summary));
}catch{
  console.error("Offline reply refused: packet, separate pin or synthetic evidence did not verify.");
  process.exitCode=1;
}

import {open} from "node:fs/promises";
import {parseTranscript,validateTranscript} from "../src/academy-transcript.mjs";

try{
  if(process.argv.length!==4||!/^([1-9]|1[0-2])$/.test(process.argv[2]))
    throw Error("Usage: node scripts/verify-academy-transcript.mjs DESK BACKUP.json");
  const desk=Number(process.argv[2]);
  const f=await open(process.argv[3],"r");
  let raw;
  try{
    const stat=await f.stat(),max=3*1024*1024;
    if(!stat.isFile()||stat.size>max)throw Error("Expected a regular backup file under 3 MiB.");
    const buffer=Buffer.alloc(max+1);
    let filled=0;
    while(filled<buffer.length){
      const {bytesRead}=await f.read(buffer,filled,buffer.length-filled,filled);
      if(!bytesRead)break;
      filled+=bytesRead;
    }
    if(filled>max)throw Error("Backup exceeded its size bound.");
    raw=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(buffer.subarray(0,filled));
  }finally{await f.close();}
  const v=await validateTranscript(parseTranscript(raw),desk);
  console.log(JSON.stringify({classification:"INTEGRITY_AND_EXERCISE_VERIFIED_UNSIGNED",desk,
    events:v.events.length,head:v.events.at(-1)?.sha256??null,authority:"none"}));
}catch(err){console.error("Transcript refused:",err.message);process.exitCode=1;}

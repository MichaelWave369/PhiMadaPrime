// Offline examiner-only CLI. Never give the key file to the candidate.
import {open} from "node:fs/promises";
import {createTransferExam,gradeTransfer,TRANSFER_LIMIT} from "../src/academy-transfer.mjs";
async function read(path,limit){
  const fd=await open(path,"r");
  try{
    const info=await fd.stat();
    if(!info.isFile()||info.size>limit)throw Error("File unavailable or exceeds its bound.");
    const data=Buffer.alloc(info.size+1);
    const {bytesRead}=await fd.read(data,0,data.length,0);
    if(bytesRead!==info.size||info.size!==(await fd.stat()).size)throw Error("Incomplete or changing input file.");
    return new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(data.subarray(0,bytesRead));
  }finally{await fd.close();}
}
const [mode,...args]=process.argv.slice(2);
try{
  if(mode==="prepare"&&args.length===3){
    const [source,examPath,keyPath]=args;
    const {expected,...spec}=JSON.parse(await read(source,16384));
    const {exam,key}=await createTransferExam(spec,expected);
    // Exclusive files prevent accidental replacement of a frozen experiment.
    for(const [path,raw] of [[keyPath,key],[examPath,exam]]){
      const fd=await open(path,"wx",0o600);
      try{await fd.writeFile(raw);await fd.sync();}finally{await fd.close();}
    }
    console.log(JSON.parse(exam).sha256);
  }else if(mode==="grade"&&args.length===5){
    const [exam,examPin,submission,submissionPin,key]=args;
    console.log(await gradeTransfer(await read(exam,16384),examPin,
      await read(submission,TRANSFER_LIMIT),submissionPin,await read(key,16384)));
  }else throw Error("Use: prepare SPEC EXAM KEY | grade EXAM EXAM_DIGEST SUBMISSION SUBMISSION_DIGEST KEY");
}catch(e){console.error(e.message);process.exitCode=1;}

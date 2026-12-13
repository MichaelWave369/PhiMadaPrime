// Pure snapshot comparison. No path selection, IPC, worker calls or checkout writes.
import {diffLines} from "diff";

const encoder=new TextEncoder();
async function digest(text){
  const bytes=encoder.encode(text);
  if(bytes.length>65536)throw Error("Each side must fit in 64 KiB.");
  if(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u061c\u200e\u200f\u2028-\u202e\u2066-\u2069\ud800-\udfff]/u.test(text.replaceAll("\r\n","\n")))
    throw Error("Control characters or invalid Unicode prevent an unambiguous preview.");
  if(text.split("\n").length>4096)throw Error("Compare at most 4,096 lines at once.");
  const hash=await crypto.subtle.digest("SHA-256",bytes);
  return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,"0")).join("");
}
export async function compareSource(head,file,draft){
  if(!/^[0-9a-f]{40}$/.test(head)||/^0+$/.test(head)||typeof file?.text!=="string"||
    !/^[a-f0-9]{64}$/.test(file.sha256)||typeof draft!=="string")throw Error("Select a fingerprinted snapshot first.");
  const base=file.text,windows=base.includes("\r\n");
  if(windows&&base.replaceAll("\r\n","").includes("\n"))
    throw Error("Mixed line endings. Review the original file separately.");
  const lf=t=>t.replaceAll("\r\n","\n");
  const next=windows?lf(draft).replaceAll("\n","\r\n"):lf(draft);
  if(await digest(base)!==file.sha256)throw Error("Snapshot digest differs. Select the checkout again.");
  const proposed=await digest(next);
  if(next===base)throw Error("No changes to compare.");
  const parts=diffLines(lf(base),lf(next),{maxEditLength:512,timeout:150});
  if(!parts)throw Error("Comparison exceeded the time or edit limit. Try a smaller change.");
  let before=0,after=0,added=0,removed=0;
  const lines=[];
  for(const part of parts){
    const rows=part.value.split("\n");
    if(rows.at(-1)==="")rows.pop();
    if(part.added)added+=rows.length;
    if(part.removed)removed+=rows.length;
    rows.forEach((text,i)=>lines.push({
      old:part.added?null:++before,next:part.removed?null:++after,
      flag:part.added?"+":part.removed?"−":" ",text,
      noEol:i===rows.length-1&&!part.value.endsWith("\n")
    }));
  }
  return {head,file:file.name,original:file.sha256,proposed,added,removed,lines,ending:windows?"CRLF":"LF"};
}

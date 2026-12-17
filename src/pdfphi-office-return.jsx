import React,{useRef,useState} from "react";
import {invoke} from "@tauri-apps/api/core";
import {MAX_PACKET,MISSION,packetDigest,verifyPDFPhiReturn} from "./pdfphi-office-return.mjs";
import {preparePDFPhiRequest} from "./pdfphi-office-request.mjs";

export default function PDFPhiOfficeReturn(){
  const [file,setFile]=useState(null),[pin,setPin]=useState(""),[receipt,setReceipt]=useState(null);
  const [busy,setBusy]=useState(false),[error,setError]=useState("");
  const inFlight=useRef(false);
  const [inline,setInline]=useState("");
  const [request,setRequest]=useState(null);
  const [mailNotice,setMailNotice]=useState("");
  async function mailbox(event,send){
    if(event.nativeEvent?.isTrusted!==true||inFlight.current||!request)return;
    inFlight.current=true;setBusy(true);setError("");setMailNotice("");
    try{
      if(send){
        await invoke("native_pdfphi_mailbox_queue",{text:request.text,requestSha:request.pin});
        setMailNotice("Request placed in the private mailbox. No job has been approved or started.");
      }else{
        setReceipt(null);
        const returned=await invoke("native_pdfphi_mailbox_read",{requestSha:request.pin});
        const receipt=await verifyPDFPhiReturn(new TextEncoder().encode(returned),pin,request.pin);
        setReceipt(receipt);
        setMailNotice("Verified evidence returned through the private mailbox.");
      }
    }catch(e){setError(e instanceof Error?e.message:String(e));}
    finally{setBusy(false);inFlight.current=false;}
  }
  async function recover(event){
    if(event.nativeEvent?.isTrusted!==true||inFlight.current||request)return;
    inFlight.current=true;setBusy(true);setError("");setMailNotice("");
    try{
      const text=await invoke("native_pdfphi_mailbox_recover");
      setRequest({text,pin:await packetDigest(new TextEncoder().encode(text)),recovered:true});
      setMailNotice("Recovered the mailbox request for review only. Nothing has run.");
    }catch(e){setError(e instanceof Error?e.message:String(e));}
    finally{setBusy(false);inFlight.current=false;}
  }
  async function prepare(event){
    if(event.nativeEvent?.isTrusted!==true||inFlight.current||request)return;
    inFlight.current=true;setBusy(true);setError("");
    try{
      const text=preparePDFPhiRequest();
      setRequest({text,pin:await packetDigest(new TextEncoder().encode(text))});
    }catch(e){setError(String(e));}
    finally{setBusy(false);inFlight.current=false;}
  }
  async function check(event){
    if(event.nativeEvent?.isTrusted!==true||inFlight.current||(!file&&!inline))return;
    inFlight.current=true;setBusy(true);setReceipt(null);setError("");
    try{
      if(file&&file.size>MAX_PACKET)throw Error("The evidence packet is too large.");
      const data=inline?new TextEncoder().encode(inline):new Uint8Array(await file.arrayBuffer());
      setReceipt(await verifyPDFPhiReturn(data,pin,request?.pin));
    }catch(e){setError(e instanceof Error?e.message:String(e));}
    finally{setBusy(false);inFlight.current=false;}
  }
  return <section aria-label="PDFPhi pinned Office mission">
    <h4>PDFPhi mission · offline Word-to-PDF</h4>
    <p>One test file: <code>{MISSION.path}</code>. Base <code>{MISSION.base}</code>.</p>
    <p>A provisioned private mailbox can carry the request and receipt. The Linux runner still needs separate approval of the exact request. This desk cannot publish a PR.</p>
    <button type="button" onClick={prepare} disabled={busy||!!request}>Prepare PDFPhi Linux request</button>
    {!request&&<button type="button" onClick={recover} disabled={busy}>Recover private mailbox request</button>}
    {request&&<div aria-label="Prepared PDFPhi request">
      <p>{request.recovered?"Recovered for review. This does not renew the request.":"Request only. It expires in 15 minutes. Review and approve this exact digest separately at the trusted Linux runner."}</p>
      <p>Request SHA-256: <code>{request.pin}</code></p>
      <a href={"data:application/json;charset=utf-8,"+encodeURIComponent(request.text)}
        download="PDFPhi-Office-Request.json">Save request JSON</a>
      <button type="button" disabled={busy||request.recovered} onClick={e=>mailbox(e,true)}>Place request in private mailbox</button>
    </div>}
    <label>PDFPhi lab return JSON <input type="file" accept=".json,application/json" disabled={busy}
      onChange={e=>{setFile(e.target.files?.[0]??null);setInline("");setReceipt(null);setError("");}}/></label>
    <details><summary>Paste packet instead of opening a file</summary>
      <p>Use exact JSON, including its final newline. Pasted evidence stays in this view and is not saved.</p>
      <label>Exact PDFPhi lab return JSON <textarea value={inline} rows={4} maxLength={MAX_PACKET} disabled={busy}
        onChange={e=>{setInline(e.target.value);setReceipt(null);setError("");}}/></label>
    </details>
    <label>Separately recorded PDFPhi packet SHA-256 <input value={pin} disabled={busy} maxLength={64}
      autoComplete="off" onChange={e=>{setPin(e.target.value);setReceipt(null);setError("");}}/></label>
    <button type="button" onClick={check} disabled={busy||(!file&&!inline)||!/^[a-f0-9]{64}$/.test(pin)}>Verify returned lab evidence</button>
    {request&&<button type="button" onClick={e=>mailbox(e,false)} disabled={busy||!/^[a-f0-9]{64}$/.test(pin)}>Check private mailbox receipt</button>}
    {mailNotice&&<p role="status">{mailNotice}</p>}
    {error&&<p role="alert">{error}</p>}
    {receipt&&<div role="status">
      <p>Imported lab evidence: {receipt.status==="REVIEW_READY"?"review ready":"failed"}. Bytes match the supplied digest; this does not authenticate the runner or grant any authority.</p>
      <p>Receipt SHA-256: <code>{receipt.receiptSha}</code></p>
      <ul>{receipt.steps.map(s=><li key={s.name}>{s.name}: exit {s.exit}{s.stop?" · "+s.stop:""}</li>)}</ul>
    </div>}
  </section>;
}

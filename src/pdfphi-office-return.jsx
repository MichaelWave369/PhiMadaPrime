import React,{useRef,useState} from "react";
import {MAX_PACKET,MISSION,packetDigest,verifyPDFPhiReturn} from "./pdfphi-office-return.mjs";
import {preparePDFPhiRequest} from "./pdfphi-office-request.mjs";

export default function PDFPhiOfficeReturn(){
  const [file,setFile]=useState(null),[pin,setPin]=useState(""),[receipt,setReceipt]=useState(null);
  const [busy,setBusy]=useState(false),[error,setError]=useState("");
  const inFlight=useRef(false);
  const [inline,setInline]=useState("");
  const [request,setRequest]=useState(null);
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
    <p>No qualified Office executor is connected. This desk can verify a returned lab packet, but cannot start the job or publish a PR.</p>
    <button type="button" onClick={prepare} disabled={busy||!!request}>Prepare PDFPhi Linux request</button>
    {request&&<div aria-label="Prepared PDFPhi request">
      <p>Request only. It expires in 15 minutes. Review and approve this exact digest separately at the trusted Linux runner.</p>
      <p>Request SHA-256: <code>{request.pin}</code></p>
      <a href={"data:application/json;charset=utf-8,"+encodeURIComponent(request.text)}
        download="PDFPhi-Office-Request.json">Save request JSON</a>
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
    {error&&<p role="alert">{error}</p>}
    {receipt&&<div role="status">
      <p>Imported lab evidence: {receipt.status==="REVIEW_READY"?"review ready":"failed"}. Bytes match the supplied digest; this does not authenticate the runner or grant any authority.</p>
      <p>Receipt SHA-256: <code>{receipt.receiptSha}</code></p>
      <ul>{receipt.steps.map(s=><li key={s.name}>{s.name}: exit {s.exit}{s.stop?" · "+s.stop:""}</li>)}</ul>
    </div>}
  </section>;
}

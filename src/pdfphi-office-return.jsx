import React,{useRef,useState} from "react";
import {invoke} from "@tauri-apps/api/core";
import {MAX_PACKET,pdfphiMission,packetDigest,verifyPDFPhiReturn} from "./pdfphi-office-return.mjs";
import {PDFPHI_WSL_SCHEMA,preparePDFPhiRequest,preparePDFPhiWSLRequest} from "./pdfphi-office-request.mjs";

export default function PDFPhiOfficeReturn(){
  const [pilot,setPilot]=useState("p01"),[busy,setBusy]=useState(false);
  return <>
    <label>Fixed PDFPhi pilot <select value={pilot} disabled={busy} onChange={e=>setPilot(e.target.value)}>
      <option value="p01">P01 · historical handoff</option>
      <option value="p02">P02 · cold offline Word-to-PDF</option>
    </select></label>
    <PDFPhiPilot key={pilot} pilot={pilot} busy={busy} setBusy={setBusy}/>
  </>;
}
function PDFPhiPilot({pilot,busy,setBusy}){
  const mission=pdfphiMission(pilot);
  const [file,setFile]=useState(null),[pin,setPin]=useState(""),[receipt,setReceipt]=useState(null);
  const [error,setError]=useState("");
  const inFlight=useRef(false);
  const [inline,setInline]=useState("");
  const [request,setRequest]=useState(null);
  const [mailNotice,setMailNotice]=useState("");
  const [localCanary,setLocalCanary]=useState(null);
  const [liveRequest,setLiveRequest]=useState(null),[liveReceipt,setLiveReceipt]=useState(null);
  async function localP02(event,mode){
    if(event.nativeEvent?.isTrusted!==true||inFlight.current||pilot!=="p02")return;
    inFlight.current=true;setBusy(true);setError("");setMailNotice("");
    try{
      if(mode==="prepare"){
        const text=preparePDFPhiWSLRequest();
        setLiveRequest({text,pin:await packetDigest(new TextEncoder().encode(text))});
        setLiveReceipt(null);
        return;
      }
      if(mode==="probe"){
        const ready=await invoke("native_pdfphi_wsl_live_probe");
        if(ready!==true)throw Error("The isolated worker did not report readiness.");
        setMailNotice("Pinned PDFPhi and private loopback checked. No PDFPhi tests ran.");
        return;
      }
      if(mode==="once"&&!liveRequest)return;
      const result=mode==="once"?await invoke("native_pdfphi_wsl_live_once",{text:liveRequest.text,requestSha:liveRequest.pin}):
        await invoke("native_pdfphi_wsl_live_recover");
      if(result===null){setMailNotice("Declined. No PDFPhi tests ran.");return;}
      const enc=new TextEncoder();
      if(typeof result?.request!=="string"||result.request.length>2048||
        JSON.parse(result.request).schema!==PDFPHI_WSL_SCHEMA||
        await packetDigest(enc.encode(result.request))!==result.requestSha||
        (mode==="once"&&result.requestSha!==liveRequest.pin)||
        typeof result.packet!=="string"||result.packet.length>MAX_PACKET)
        throw Error("The local return does not match the exact WSL request.");
      setLiveReceipt(await verifyPDFPhiReturn(enc.encode(result.packet),result.packetSha,result.requestSha,"p02"));
      setLiveRequest(null);
    }catch(e){setError(e instanceof Error?e.message:String(e));}
    finally{setBusy(false);inFlight.current=false;}
  }
  async function qualify(event,readOnly=false){
    if(event.nativeEvent?.isTrusted!==true||inFlight.current||pilot!=="p02")return;
    inFlight.current=true;setBusy(true);setError("");setLocalCanary(null);
    try{
      const result=readOnly?await invoke("native_pdfphi_wsl_canary_receipt"):
        await invoke("native_pdfphi_wsl_canary",{nonce:crypto.randomUUID().replaceAll("-","")});
      if(result===null)return;
      if(result.classification!=="SYNTHETIC_ONLY"||result.result!=="PhiP02-fixture-391"||
        ![result.requestSha,result.receiptSha,result.pdfSha].every(s=>typeof s==="string"&&/^[a-f0-9]{64}$/.test(s))){
        throw Error("Unexpected qualification receipt. No result accepted.");
      }
      setLocalCanary(result);
    }catch(e){setError(e instanceof Error?e.message:String(e));}
    finally{setBusy(false);inFlight.current=false;}
  }
  async function mailbox(event,send){
    if(event.nativeEvent?.isTrusted!==true||inFlight.current||!request)return;
    inFlight.current=true;setBusy(true);setError("");setMailNotice("");
    try{
      if(send){
        await invoke("native_pdfphi_mailbox_queue",{text:request.text,requestSha:request.pin,pilot});
        setMailNotice("Request placed in the private mailbox. No job has been approved or started.");
      }else{
        setReceipt(null);
        const returned=await invoke("native_pdfphi_mailbox_read",{requestSha:request.pin,pilot});
        const receipt=await verifyPDFPhiReturn(new TextEncoder().encode(returned),pin,request.pin,pilot);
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
      const text=await invoke("native_pdfphi_mailbox_recover",{pilot});
      setRequest({text,pin:await packetDigest(new TextEncoder().encode(text)),recovered:true});
      setMailNotice("Recovered the mailbox request for review only. Nothing has run.");
    }catch(e){setError(e instanceof Error?e.message:String(e));}
    finally{setBusy(false);inFlight.current=false;}
  }
  async function prepare(event){
    if(event.nativeEvent?.isTrusted!==true||inFlight.current||request)return;
    inFlight.current=true;setBusy(true);setError("");
    try{
      const text=preparePDFPhiRequest(undefined,undefined,pilot);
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
      setReceipt(await verifyPDFPhiReturn(data,pin,request?.pin,pilot));
    }catch(e){setError(e instanceof Error?e.message:String(e));}
    finally{setBusy(false);inFlight.current=false;}
  }
  return <section aria-label="PDFPhi pinned Office mission">
    <h4>PDFPhi mission · offline Word-to-PDF</h4>
    {pilot==="p02"&&<section aria-label="One-approval worker qualification">
      <h5>WaveLab worker qualification</h5>
      <p>One approved dummy job through Ubuntu on this PC. No PDFPhi checkout, real mission, or GitHub action.</p>
      <button type="button" onClick={e=>qualify(e)} disabled={busy}>Approve once · run dummy job</button>
      <button type="button" onClick={e=>qualify(e,true)} disabled={busy}>Recover dummy receipt</button>
      {localCanary&&<div role="status">
        <p>Dummy job verified. Node, Chromium and Poppler returned the expected test text.</p>
        <p>Qualification receipt SHA-256: <code>{localCanary.receiptSha}</code></p>
      </div>}
    </section>}
    {pilot==="p02"&&<section aria-label="One-approval local PDFPhi checks">
      <h5>Pinned PDFPhi tests on this PC</h5>
      <p>One generated-document test run in isolated Ubuntu, using the fixed PDFPhi revision. No publication or repository writes.</p>
      <button type="button" onClick={e=>localP02(e,"probe")} disabled={busy}>Check isolated worker readiness</button>
      <button type="button" onClick={e=>localP02(e,"prepare")} disabled={busy}>Prepare exact local P02 request</button>
      {liveRequest&&<>
        <p>Local request SHA-256: <code>{liveRequest.pin}</code></p>
        <button type="button" onClick={e=>localP02(e,"once")} disabled={busy}>Approve once · run pinned PDFPhi checks</button>
      </>}
      <button type="button" onClick={e=>localP02(e,"recover")} disabled={busy}>Recover saved local P02 receipt</button>
      {liveReceipt&&<div role="status">
        <p>Verified local PDFPhi evidence: {liveReceipt.status==="REVIEW_READY"?"review ready":"failed"}.</p>
        <p>Receipt SHA-256: <code>{liveReceipt.receiptSha}</code></p>
        <ul>{liveReceipt.steps.map(s=><li key={s.name}>{s.name}: exit {s.exit}{s.stop?" · "+s.stop:""}</li>)}</ul>
      </div>}
    </section>}
    <p>Pilot <code>{pilot.toUpperCase()}</code>. One test file: <code>{mission.path}</code>. Base <code>{mission.base}</code>. Candidate <code>{mission.candidate}</code>.</p>
    <p>A provisioned private mailbox can carry the request and receipt. The Linux runner still needs separate approval of the exact request. This desk cannot publish a PR.</p>
    <button type="button" onClick={prepare} disabled={busy||!!request}>Prepare PDFPhi Linux request</button>
    {!request&&<button type="button" onClick={recover} disabled={busy}>Recover private mailbox request</button>}
    {request&&<div aria-label="Prepared PDFPhi request">
      <p>{request.recovered?"Recovered for review. This does not renew the request.":"Request only. It expires in 15 minutes. Review and approve this exact digest separately at the trusted Linux runner."}</p>
      <p>Request SHA-256: <code>{request.pin}</code></p>
      <a href={"data:application/json;charset=utf-8,"+encodeURIComponent(request.text)}
        download={pilot==="p01"?"PDFPhi-Office-Request.json":"PDFPhi-P02-Request.json"}>Save request JSON</a>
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
    <button type="button" onClick={check} disabled={busy||(pilot==="p02"&&!request)||(!file&&!inline)||!/^[a-f0-9]{64}$/.test(pin)}>Verify returned lab evidence</button>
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

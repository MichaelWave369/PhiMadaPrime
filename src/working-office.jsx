import React,{useEffect,useState} from "react";
import {invoke} from "@tauri-apps/api/core";

export function OfficeMode({office,onChange}){
  const [busy,setBusy]=useState(false),[error,setError]=useState("");
  async function toggle(e){
    if(!e.nativeEvent.isTrusted||busy)return;
    setBusy(true);setError("");
    try{
      const enabled=await invoke("native_set_working_office",{enabled:!office.enabled});
      if(enabled!==!office.enabled)throw Error("Office mode could not be confirmed. Restart the app.");
      onChange({enabled,revision:office.revision+1});
    }catch(err){setError(String(err));}
    finally{setBusy(false);}
  }
  return <section className="office-mode" aria-label="Office mode">
    <button type="button" role="switch" aria-checked={office.enabled} aria-label="Working Office"
      aria-describedby="office-scope" disabled={busy} onClick={toggle}>
      <span>Working Office</span><i aria-hidden="true"/>
    </button>
    <p id="office-scope">{office.enabled
      ?"On for this session. Save tasks and review changes. Each new document needs approval."
      :"Checkouts are read only. Turn on for desk inboxes, local briefs and document creation."}</p>
    {error&&<small role="alert">{error}</small>}
  </section>;
}

async function fingerprint(text){
  const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(text));
  return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,"0")).join("");
}

// Remount on mission, selection or mode changes. The renderer can send only
// identifiers and digests. Native code owns the path, content and final prompt.
export function CreateDocument({view,selectionId,busy,perform}){
  const [digest,setDigest]=useState(""),[approved,setApproved]=useState(false);
  const [status,setStatus]=useState(""),[created,setCreated]=useState(false);
  useEffect(()=>{
    let live=true;
    fingerprint(view.artifact).then(sha=>{if(live)setDigest(sha);})
      .catch(()=>{if(live)setStatus("Unable to verify the document in this view.");});
    return ()=>{live=false;};
  },[view.artifact]);
  async function create(e){
    if(!e.nativeEvent.isTrusted||!approved||!digest||busy||created||view.expired)return;
    setApproved(false);setStatus("");
    await perform(async()=>{
      try{
        const result=await invoke("native_create_document",{approval:{
          selectionId,manifestSha:view.manifestSha,ledgerHead:view.head,artifactSha:digest
        }});
        if(result===null){setStatus("Cancelled. No document created.");return;}
        if(result?.schema!=="phimada.operator-create-receipt.v1"||result.path!==view.manifest.path||
          result.sha256!==digest||result.readback!==true||result.authority!=="none"){
          throw Error("Unconfirmed receipt. Inspect the destination before proceeding.");
        }
        setCreated(true);setStatus("Created and verified "+result.path+" · "+result.bytes+" bytes. No Git action.");
      }catch(err){setStatus(String(err));}
    });
  }
  return <fieldset className="create-document" disabled={busy||created||view.expired||!digest}>
    <legend>Working Office · one new file</legend>
    <p>Review the complete text below. This separate approval expires with the mission. The existing docs folder must be local. No overwrite, commit or upload.</p>
    <strong>{view.manifest.repo} / {view.manifest.path}</strong>
    <pre className="wf-record">{view.artifact}</pre>
    <p>Document SHA-256 <code>{digest}</code></p>
    {!created&&<>
      <label><input type="checkbox" checked={approved} onChange={e=>{if(e.nativeEvent.isTrusted)setApproved(e.target.checked);}}/> I approve creating this exact new file in the selected checkout.</label>
      <button type="button" disabled={!approved} onClick={create}>Confirm file in Windows</button>
    </>}
    <p role="status">{status}</p>
  </fieldset>;
}

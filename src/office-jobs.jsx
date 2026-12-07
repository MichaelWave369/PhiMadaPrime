import {useRef,useState} from "react";
import {invoke} from "@tauri-apps/api/core";

export function useOfficeJob(){
  const [id,setId]=useState(null),[cancelRequested,setCancelRequested]=useState(false);
  const active=useRef(null);
  async function run(command,params){
    if(active.current)throw Error("This view already has a native operation in progress.");
    const jobId=crypto.randomUUID();
    active.current=jobId;setId(jobId);setCancelRequested(false);
    try{
      const response=await invoke(command,{...params,jobId});
      if(response?.job_receipt?.schema!=="phimada.admission.receipt.v1"||response.job_receipt.job_id!==jobId)
        throw Error("Unexpected native job receipt.");
      if(response.job_receipt.outcome!=="succeeded")
        throw Error(response.job_receipt.outcome.replaceAll("_"," ")+
          " • "+response.job_receipt.worker_effect.replaceAll("_"," ")+
          (response.error?" • "+response.error:""));
      if(!response.result)throw Error("The job returned no result.");
      return {...response.result,job_receipt:response.job_receipt};
    }finally{active.current=null;setId(null);setCancelRequested(false);}
  }
  async function cancel(){
    if(!active.current)return;
    const jobId=active.current;
    let status;
    try{status=await invoke("native_job_cancel",{jobId});}
    catch(e){if(active.current!==jobId)return false;throw e;}
    if(active.current!==jobId)return false;
    if(status.active?.job_id===jobId&&status.active.cancel_requested){setCancelRequested(true);return true;}
    return false;
  }
  return {id,cancelRequested,run,cancel};
}

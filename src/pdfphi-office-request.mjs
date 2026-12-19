import {pdfphiMission} from "./pdfphi-office-return.mjs";

export const PDFPHI_WSL_SCHEMA="phimada.office.pdfphi-wsl-request.v1";
export function preparePDFPhiWSLRequest(now,id){
  const request=JSON.parse(preparePDFPhiRequest(now,id,"p02"));
  return JSON.stringify({...request,schema:PDFPHI_WSL_SCHEMA})+"\n";
}

export function preparePDFPhiRequest(now=Math.floor(Date.now()/1000), id=crypto.randomUUID(),pilot="p01"){
  const mission=pdfphiMission(pilot);
  // This is an inert request, never a grant or a runnable command.
  if(!Number.isSafeInteger(now)||now<=0||now>Number.MAX_SAFE_INTEGER-900||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id))
    throw Error("Invalid local request identity or clock.");
  return JSON.stringify({
    authority:"none",base:mission.base,candidate:mission.candidate,
    expires:now+900,id,issued:now,planSha:mission.plan,
    repository:mission.repo,schema:mission.schema??"phimada.office.pdfphi-request.v1"
  })+"\n";
}

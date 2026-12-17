import {MISSION} from "./pdfphi-office-return.mjs";

export function preparePDFPhiRequest(now=Math.floor(Date.now()/1000), id=crypto.randomUUID()){
  // This is an inert request, never a grant or a runnable command.
  if(!Number.isSafeInteger(now)||now<=0||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id))
    throw Error("Invalid local request identity or clock.");
  return JSON.stringify({
    authority:"none",base:MISSION.base,candidate:MISSION.candidate,
    expires:now+900,id,issued:now,planSha:MISSION.plan,
    repository:MISSION.repo,schema:"phimada.office.pdfphi-request.v1"
  })+"\n";
}

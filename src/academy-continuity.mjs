// Read-only continuity review. No qualification, roster, IPC, or transcript writes.
import {canonical,parseTranscript,validateTranscript} from "./academy-transcript.mjs";
import {inspectFormation} from "./academy-formation.mjs";
import {identity} from "./first-breath.mjs";

export const CONTINUITY_SCHEMA="phimada.academy.continuity.v1";
const need=(ok,msg)=>{if(!ok)throw Error(msg);};
const hash=async raw=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(raw))),
  n=>n.toString(16).padStart(2,"0")).join("");
function evidence(records,profile,formation,cut){
  const summary={baselineExact:0,guidedExact:0,mismatch:0,other:0,withdrawn:0,activeMilestones:0,
    incompatibleCurriculum:0,sameDigestOtherTag:0,priorSnapshot:0,addedSinceSnapshot:0};
  const corrected=new Set(records.filter(r=>r.event.kind==="correction").map(r=>r.event.target));
  const indexed=new Map(records.map(r=>[r.sha256,r.event]));
  const isModel=e=>e.model?.digest===formation.model.digest&&canonical(e.profile)===profile;
  const isCourse=e=>canonical(e.curriculum.config)===canonical(formation.curriculum.config);
  for(const [i,r] of records.entries()){
    const e=r.event;
    if(e.kind==="exam"&&isModel(e)){
      if(e.model.name!==formation.model.name){summary.sameDigestOtherTag++;continue;}
      if(!isCourse(e)){summary.incompatibleCurriculum++;continue;}
      if(i<=cut)summary.priorSnapshot++;else summary.addedSinceSnapshot++;
      if(corrected.has(r.sha256)){summary.withdrawn++;continue;}
      if(e.result==="exact")summary[e.arm==="baseline"?"baselineExact":"guidedExact"]++;
      else if(e.result==="mismatch")summary.mismatch++;
      else summary.other++;
    }
    if(e.kind==="milestone"&&!corrected.has(r.sha256)&&!corrected.has(e.target)){
      const exam=indexed.get(e.target);
      if(exam&&isModel(exam)&&exam.model.name===formation.model.name&&isCourse(exam))summary.activeMilestones++;
    }
  }
  return summary;
}

export async function reviewContinuity({beforeRaw,beforePin,afterRaw,afterPin,transcriptRaw}){
  const [before,after]=await Promise.all([inspectFormation(beforeRaw,beforePin),inspectFormation(afterRaw,afterPin)]);
  const a=before.body,b=after.body;
  need(a.desk===b.desk&&a.profile===b.profile&&a.role===b.role,
    "Formation desk and profile pins must match.");
  need(a.model.digest!==b.model.digest,"The two manifests do not identify different model digests.");
  need(a.evidence.transcriptHead,"The prior formation must pin its retained transcript head.");
  need(transcriptRaw!==null,"This desk has no retained transcript to verify.");
  const transcript=await validateTranscript(parseTranscript(transcriptRaw),a.desk),rows=transcript.events;
  const cut=rows.findIndex(r=>r.sha256===a.evidence.transcriptHead);
  need(cut>=0,"Prior transcript head is not in this validated archive.");
  const afterHead=b.evidence.transcriptHead;
  const afterCut=afterHead===null?null:rows.findIndex(r=>r.sha256===afterHead);
  need(afterCut===null||afterCut>=cut,"Replacement snapshot is missing or predates the prior formation.");
  const profileAtCut=rows.slice(0,cut+1).findLast(r=>r.event.kind==="profile")?.event;
  need(profileAtCut?.profileDigest===a.profile&&profileAtCut.profile.role===a.role&&
    a.profile===await identity(a.desk,profileAtCut.profile)&&!rows.slice(cut+1).some(r=>r.event.kind==="profile"),
    "The archive does not show a stable desk profile from the prior snapshot onward.");
  const profile=canonical(profileAtCut.profile);
  const prior=evidence(rows,profile,a,cut),replacement=evidence(rows,profile,b,cut);
  const currentHead=rows.at(-1).sha256;
  const body={
    authority:"none",qualification:"none",creditTransferred:false,classification:"educational_history_only",
    desk:a.desk,profile:a.profile,role:a.role,
    before:{formationSha256:before.sha256,model:a.model,curriculum:a.curriculum.skillPackSha256,evidence:prior},
    replacement:{formationSha256:after.sha256,model:b.model,curriculum:b.curriculum.skillPackSha256,evidence:replacement},
    continuity:{beforeHead:a.evidence.transcriptHead,afterHead,reviewedHead:currentHead,
      transcriptFileSha256:await hash(transcriptRaw),prefixEvents:cut+1,laterEvents:rows.length-cut-1},
    changes:{curriculum:a.curriculum.skillPackSha256!==b.curriculum.skillPackSha256,
      orderedGenome:canonical(a.genome)!==canonical(b.genome)},
    externalVerdicts:"not_evaluated"
  };
  return canonical({schema:CONTINUITY_SCHEMA,body,sha256:await hash(canonical([CONTINUITY_SCHEMA,body]))});
}

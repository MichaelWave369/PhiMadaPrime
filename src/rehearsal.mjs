// No native transport, provider, saved profile or external input. Every run owns its records.
import {briefs,jobs,relay} from "./mission.mjs";
import {prepare,execute} from "./approved-shift.mjs";
import {snapshot,reconcile} from "./shift-checkpoint.mjs";
import {rankModels} from "./model-routing.mjs";
import {trace,correction} from "./peer-review.mjs";
import {audit} from "./coordination.mjs";
import {blank,compile} from "./synthesis.mjs";

const gib=2**30;
const model={name:"fixture-source",digest:"a".repeat(64),bytes:6*gib};
const peer={...model,name:"fixture-peer",digest:"b".repeat(64)};
const claims=[
  "Start the baseline with 8 GiB free.",
  "Separate reported numbers from observed results.",
  "Define the cache hit denominator.",
  "Measure transfers separately from compute.",
  "Use a fixed CPU reference.",
  "Check shared memory pressure.",
  "Reject unobserved accelerator placement.",
  "8 GiB free cannot cover a 12 GiB estimate.",
  "Control context length across runs.",
  "Keep the prototype reversible.",
  "Retain raw timing records.",
  "Abort on budget drift."
];
async function hash(data){
  const bytes=new TextEncoder().encode(JSON.stringify(data));
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),b=>b.toString(16).padStart(2,"0")).join("");
}
function ensure(ok,label){if(!ok)throw Error(label);}
const reply=t=>t.history[0].change;
const nextDesk=d=>d%12+1;

export async function rehearse(){
  const checks=[],sessions=[],records=new Map(),answers=new Map();
  const board={tasks:[],head:"0".repeat(64),count:0};
  const report={schema:"phimada.rehearsal.v1",synthetic:true,authority:"none",liveReadiness:"Not assessed",checks};
  function check(ok,title,detail){
    ensure(ok,title);
    checks.push({title,detail});
  }
  async function advance(event){
    board.head=await hash([board.head,++board.count,event]);
  }
  async function assign(desk,brief,text){
    const id="fixture-"+(board.tasks.length+1);
    const t={id,desk,role:"gaia",worker:"Fixture "+desk,brief,stage:"queued",history:[]};
    board.tasks.push(t);answers.set(id,text);await advance(t);
    return t;
  }
  async function recover(job){
    const b=records.get(job);
    ensure(b&&await hash(b.start.data)===b.start.sha256&&await hash(b.finish.data)===b.finish.sha256,"Changed synthetic evidence");
    return b;
  }
  async function shift(tasks,m,{pause=false,free=20,video=8}={}){
    const plan=prepare(board,tasks.map(t=>t.id),m);
    plan.budget={ramGib:4,vramGib:2};
    const saved=snapshot(plan);
    const outcome=await execute(plan,{
      stopped:()=>false,paused:()=>pause,read:async()=>structuredClone(board),sessions:async()=>sessions,
      capacity:async()=>{
        const [rank]=rankModels([m],[],{available:free*gib,total:32*gib,gpu:[video*gib,12*gib]},4,2,[],new Map());
        if(rank.hold)throw Error(rank.hold);
      },
      progress(i,state,digest,head){
        if(state==="Requesting local reply")saved.rows[i].state="pending";
        if(head){saved.head=head;Object.assign(saved.rows[i],{state:"linked",receipt:digest});}
      },
      async run({taskId,model,digest}){
        const t=tasks.find(x=>x.id===taskId),job="job-"+taskId;
        const request={session_id:t.id,model,role:t.role,idea:t.brief,settings:{digest,prior:[],instructions:"",conversation:false}};
        const start={data:{job_id:job,request}};
        start.sha256=await hash(start.data);
        const admission={job_id:job,lane:"ollama",outcome:"succeeded",cancel_requested:false};
        const proposal={role:t.role,model,observed_model_digest:digest,requested_tokens:2048,
          classification:"OLLAMA_RESPONSE_UNVERIFIED_PROPOSAL",completion:"STOP_REPORTED",
          dispatch_authority:false,merge_authority:false,response:answers.get(t.id)};
        const finish={data:{start_sha256:start.sha256,admission,proposal}};
        finish.sha256=await hash(finish.data);
        records.set(job,{schema:"phimada.dream-desk.portable.v1",authority:"none",start,finish});
        sessions.push({session_id:t.id});
        return {...proposal,job_receipt:admission};
      },
      async link(id,{jobId},head){
        const t=tasks.find(x=>x.id===id);
        ensure(head===board.head&&!t.history.length,"Unexpected replay");
        const change={kind:"replied",jobId,digest:(await recover(jobId)).finish.sha256};
        t.history.push({change});await advance([id,change]);
        return structuredClone(board);
      }
    });
    return {outcome,saved};
  }
  try{
    const desks=[];
    for(const [i,brief] of briefs.entries()){
      desks.push(await assign(i+1,brief,claims[i]+"\n"+(i===7?"HOLD":i===0?"GO TO BASELINE":"REVISE")));
    }
    check(new Set(desks.map(t=>t.worker)).size===12,"Twelve assignments","Four groups of three synthetic desks");
    for(const [limits,reason] of [[{free:8},"RAM below estimate"],[{video:1},"VRAM minimum unconfirmed"]]){
      let refusal;
      try{await shift(desks.slice(0,3),model,limits);}catch(e){refusal=e.message;}
      check(refusal===reason&&!sessions.length&&board.count===12,reason,"Stopped before the first simulated reply");
    }
    const {outcome,saved}=await shift(desks.slice(0,3),model,{pause:true});
    const restored=JSON.parse(JSON.stringify(saved));
    // Separate interrupted branch. No attempt from this branch enters the clean replay.
    const branch=prepare(board,desks.slice(1,3).map(t=>t.id),model);
    const uncertain=snapshot(branch);
    let interrupted=false,stopped=false,linked=false,attempts=0;
    try{
      await execute(branch,{
        read:async()=>structuredClone(board),sessions:async()=>[...sessions],
        stopped:()=>interrupted,
        progress(i,state){if(state==="Requesting local reply")uncertain.rows[i].state="pending";},
        async run(){attempts++;interrupted=true;return {};},
        async link(){linked=true;}
      });
    }catch(e){stopped=e.message.startsWith("Stopped.");}
    check(stopped&&attempts===1&&!linked&&!reconcile(uncertain,board,sessions).ids.length,
      "Stop during reply","Interrupted branch linked nothing and started no second brief");
    const pending=structuredClone(restored);
    pending.rows[1].state="pending";
    check(!reconcile(pending,board,sessions).ids.length,"Uncertain attempt held","Pending second brief blocked the remaining queue");
    const {ids}=reconcile(restored,board,sessions);
    check(outcome==="paused"&&sessions.length===1&&ids.join()===desks.slice(1,3).map(t=>t.id).join(),
      "Checkpoint restored","One link retained and two untouched briefs recovered");
    await shift(desks.filter(t=>ids.includes(t.id)),model);
    for(let i=3;i<12;i+=3)await shift(desks.slice(i,i+3),model);
    check(sessions.length===12&&new Set(sessions.map(x=>x.session_id)).size===12,"No duplicate work","Twelve distinct proposal sessions");
    const reviews=[];
    for(const [i,t] of desks.entries()){
      const to=nextDesk(t.desk);
      reviews.push(await assign(to,relay(t,reply(t),answers.get(t.id),claims[i],"Which assumption needs testing?",to),
        i===0?"The reserve is missing.":"Verify this claim against a controlled reference."));
    }
    for(let i=0;i<12;i+=3)await shift(reviews.slice(i,i+3),peer);
    const review=reviews[0],pair=await trace(board.tasks,review,reply(review),recover);
    const revision=await assign(1,correction(pair,"The reserve is missing.","Recalculate headroom."),"Require 12 GiB including overhead and reserve.");
    await shift([revision],model);
    const chain=await trace(board.tasks,revision,reply(revision),recover);
    check(chain.revised.text===answers.get(revision.id)&&chain.source.digest!==chain.reviewer.digest,
      "Peer correction linked","Desk 2 challenged desk 1 and the revised estimate includes the reserve");
    const job=reply(review).jobId,original=records.get(job);
    const corrupt=structuredClone(original);
    corrupt.finish.data.proposal.response+=" altered";
    records.set(job,corrupt);
    const damaged=await audit(board,recover);
    check(!damaged.rows[0].ready&&damaged.rows.slice(1).every(r=>r.ready),"Corrupt receipt isolated","Changed peer response blocked desk 1");
    records.set(job,original);
    const clean=await audit(board,recover);
    check(clean.rows.every(r=>r.ready),"Clean evidence restored","All twelve desk chains rechecked");
    const draft=blank(clean);
    draft.plan=["Defer the low-memory run","Compare simulated limits","Require 12 GiB available","Hold below the threshold"];
    draft.notes.forEach((n,i)=>Object.assign(n,{finding:claims[i],state:"Resolved",issue:"What must be checked?",resolution:"Use an isolated control for "+jobs[i][0]}));
    Object.assign(draft.notes[0],{state:"Dispute",against:8,issue:"Is 8 GiB sufficient?",resolution:""});
    draft.notes[7].resolution="Keep the hold below 12 GiB.";
    const open=compile(clean,draft);
    check(!open.complete&&open.outstanding.join()==="1"&&clean.rows[7].checks[0].closing==="HOLD"&&
      clean.rows[0].checks[0].closing==="GO TO BASELINE","Conflict held","Desk 1 proposed starting while desk 8 required a hold");
    Object.assign(draft.notes[0],{state:"Resolved",resolution:chain.revised.text});
    const closed=compile(clean,draft);
    check(closed.complete&&closed.authority==="none"&&sessions.length===25,"Planning exercise complete","12 proposals, 12 peer reviews and one revision. No live approval.");
    report.desks=clean.rows.map((r,i)=>({desk:r.desk,role:r.title,reviewer:reviews[i].desk,position:r.checks[0].closing,finding:claims[i],resolution:draft.notes[i].resolution}));
    report.plan=closed.implementation;
    report.fixtureHead=board.head;
    report.outcome="passed";
  }catch(e){report.outcome="held";report.failure=String(e);}
  return report;
}

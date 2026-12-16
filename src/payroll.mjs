import {kind,pair} from "./peer-review.mjs";

export const ledgerKey="phimada.anc.simulation.v1";
export const treasury=369000; // Hundredths of a simulated ANC
export const rewards=Object.freeze({
  Assignment:10,Verification:5,Optimization:25,Lemma:50,Finding:30,Collaboration:20,Training:15
});
export const money=n=>(n/100).toFixed(2)+" ANC";
const validDesk=n=>Number.isInteger(n)&&n>=1&&n<=12;
const hash=s=>typeof s==="string"&&/^[a-f0-9]{64}$/.test(s);
const score=n=>Number.isInteger(n)&&n>=0&&n<=100;
const requireThat=(ok,message)=>{if(!ok)throw Error(message);};

export function award({activity,quality,coherence,passed}){
  requireThat(Object.hasOwn(rewards,activity)&&score(quality)&&score(coherence)&&typeof passed==="boolean",
    "Choose an activity, verification outcome and whole scores from 0 to 100.");
  // One rounding operation, down to hundredths. No floating point balances.
  return passed?Math.floor(rewards[activity]*quality*coherence/100):0;
}
function empty(){
  return {available:0,education:0,compute:0,lifetime:0,verified:0,history:[]};
}
export function replay(raw){
  const rows=raw===null?[]:JSON.parse(raw);
  requireThat(Array.isArray(rows),"Invalid payroll ledger.");
  const accounts=Array.from({length:12},empty);
  let remaining=treasury;
  const used=new Set();
  for(const row of rows){
    const {desk,peer,task,review,job,peerJob,finish,peerFinish,model,peerModel,work,head,at,amount}=row;
    requireThat(validDesk(desk)&&validDesk(peer)&&desk!==peer&&model!==peerModel&&
      [model,peerModel,finish,peerFinish,work,head].every(hash)&&
      [task,review,job,peerJob].every(id=>typeof id==="string"&&id.length>0&&id.length<=64)&&
      Number.isSafeInteger(at)&&at>0&&amount===award(row)&&(!row.passed||amount>0),
      "Invalid payroll receipt.");
    for(const key of ["task:"+task,"task:"+review,"job:"+job,"job:"+peerJob,"finish:"+finish,"finish:"+peerFinish,"work:"+work]){
      requireThat(!used.has(key),"This assignment, review or work already has a decision.");
      used.add(key);
    }
    requireThat(amount<=remaining,"Insufficient office treasury.");
    remaining-=amount;
    const wallet=accounts[desk-1],education=Math.floor(amount/5),compute=Math.floor(amount/10);
    wallet.lifetime+=amount;
    wallet.education+=education;
    wallet.compute+=compute;
    wallet.available+=amount-education-compute;
    wallet.verified+=Number(row.passed);
    wallet.history.push(row);
  }
  return {rows,remaining,accounts};
}

const latest=t=>t.history.map(e=>e.change).filter(c=>c.kind==="replied").at(-1);
export const candidates=tasks=>tasks.filter(t=>kind(t)==="review"&&latest(t)&&["queued","active"].includes(t.stage));

export async function inspect(board,id,recover){
  const t=candidates(board.tasks).find(t=>t.id===id);
  requireThat(t&&hash(board.head),"Refresh the inbox and choose a linked peer review.");
  const {source,reviewer,quote,question}=await pair(board.tasks,t,latest(t),recover);
  requireThat(source.digest!==reviewer.digest,"Use a different model fingerprint for independent review.");
  requireThat(!kind(source.task)&&latest(source.task).digest===source.record.digest,
    "Use the latest original assignment reply and its matching review.");
  const normalized=source.text.normalize("NFC").trim().replace(/\s+/gu," ");
  const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(normalized));
  const work=Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,"0")).join("");
  const proof={head:board.head,task:source.task.id,desk:source.task.desk,job:source.record.jobId,
    finish:source.record.digest,model:source.digest,work,review:id,peer:t.desk,
    peerJob:reviewer.record.jobId,peerFinish:reviewer.record.digest,peerModel:reviewer.digest};
  return {proof,brief:source.task.brief,answer:source.text,quote,question,critique:reviewer.text};
}

export function propose(raw,proof,scores,at=Date.now()){
  const row={...proof,...scores,amount:award(scores),at};
  const next=JSON.stringify([...replay(raw).rows,row]);
  replay(next);
  return {raw,row,next};
}

// Called under the same origin-wide Web Lock for all payroll writers.
export async function recordDecision(plan,{store,read,recover,active}){
  const {review,quality,coherence,activity,passed,at}=plan.row;
  const board=await read();
  const {proof}=await inspect(board,review,recover);
  const fresh=propose(plan.raw,proof,{activity,quality,coherence,passed},at);
  requireThat(fresh.next===plan.next&&(await read()).head===board.head&&active()&&store.getItem(ledgerKey)===plan.raw,
    "The office, evidence or ledger changed. Refresh and preview again.");
  store.setItem(ledgerKey,fresh.next);
}

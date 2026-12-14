import exams from "./aptitude.json" with {type:"json"};
import {identity,assess} from "./first-breath.mjs";

export async function candidates(desk,worker,models,history,recover){
  if(models.length!==2||models[0].digest===models[1].digest||models[0].name===models[1].name)
    throw Error("Choose two distinct model fingerprints.");
  const profile=await identity(desk,worker);
  const rows=[];
  for(const m of models){
    const latest=history.find(h=>h.model===m.name&&h.session_id.startsWith("fa12"+String(desk).padStart(2,"0")));
    if(!latest||history.filter(h=>h.session_id===latest.session_id).length!==1)
      throw Error("Both models need a unique completed test for this desk.");
    const bundle=await recover(latest.job_id);
    const test={desk,profile,role:worker.role,model:m.name,digest:m.digest,session:latest.session_id};
    const record=assess(test,latest,bundle,true);
    rows.push({...record,desk,text:bundle.finish.data.proposal.response});
  }
  if(rows[0].finish===rows[1].finish||rows[0].job===rows[1].job)throw Error("Duplicate receipt.");
  return rows;
}

export function keyFor(rows){
  return "phimada.aptitude.v1."+rows.map(r=>r.finish).sort().join(".");
}

export function score(rows,marks){
  if(rows.length!==2||!Array.isArray(marks)||marks.length!==2)throw Error("Two assessments required.");
  return rows.map((r,i)=>{
    const values=marks[i];
    if(!Array.isArray(values)||values.length!==4||![...values].every(n=>[0,1,2].includes(n)))
      throw Error("Score all four criteria for both responses.");
    const criteria=exams[r.desk-1].slice(1);
    return {desk:r.desk,profile:r.profile,model:r.model,digest:r.digest,finish:r.finish,job:r.job,
      points:values.reduce((a,b)=>a+b,0),criteria:criteria.map((criterion,j)=>({criterion,points:values[j]})),
      strengths:criteria.filter((_,j)=>values[j]===2),gaps:criteria.filter((_,j)=>values[j]<2),stats:r.stats};
  });
}

export function locked(rows,store){
  const raw=store.getItem(keyFor(rows));
  if(raw===null)return null;
  const saved=JSON.parse(raw);
  const marks=rows.map(r=>saved.find(s=>s.finish===r.finish)?.criteria?.map(c=>c.points));
  const checked=score(rows,marks);
  if(saved.length!==2||checked.some(r=>!saved.some(s=>JSON.stringify(s)===JSON.stringify(r))))
    throw Error("Score record mismatch. Preserve the local review.");
  return saved;
}

export function commit(rows,marks,store){
  if(locked(rows,store))throw Error("This pair has already been scored.");
  const result=score(rows,marks);
  store.setItem(keyFor(rows),JSON.stringify(result));
  const checked=locked(rows,store);
  if(!checked)throw Error("Score save unconfirmed.");
  return checked;
}

import {candidates,locked} from "./aptitude.mjs";

export function recommend(scores){
  const [top,next]=[...scores].sort((a,b)=>b.points-a.points);
  if(top.points<6)return {reason:"Highest score below 6"};
  if(top.points-next.points<2)return {reason:"Less than two points apart"};
  if(top.criteria.some(c=>c.points===0))return {reason:"Leading answer missed a criterion"};
  return {suggestion:top.model,reason:"Review with sponsor"};
}

export async function roster(models,inventory,readProfile,history,recover,store){
  if(models.length!==2||models[0].digest===models[1].digest||models[0].name===models[1].name||
    models.some(m=>!inventory.some(i=>i.name===m.name&&i.digest===m.digest)))
    throw Error("Refresh local inventory and choose two distinct models.");
  const desks=[];
  for(let desk=1;desk<=12;desk++){
    const worker=readProfile(desk);
    const info={desk,worker:worker.name};
    const prefix="fa12"+String(desk).padStart(2,"0");
    const missing=models.filter(m=>!history.some(h=>h.model===m.name&&h.session_id.startsWith(prefix)));
    if(missing.length){
      desks.push({...info,reason:"Missing test for "+missing.map(m=>m.name).join(", ")});
      continue;
    }
    try{
      const pair=await candidates(desk,worker,models,history,recover);
      const scores=locked(pair,store);
      desks.push(scores?{...info,scores,...recommend(scores)}:{...info,reason:"Blind scoring required"});
    }catch{
      desks.push({...info,reason:"Check latest receipts, profile and saved scores"});
    }
  }
  return {authority:"none",models:models.map(({name,digest})=>({name,digest})),desks};
}

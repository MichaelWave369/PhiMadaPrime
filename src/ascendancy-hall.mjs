import {CLASS_IDS} from "./ascendancy.mjs";
import {inspectPassives} from "./ascendancy-passives.mjs";
import {PERSONNEL} from "./office-themes.mjs";

const spec=(id,title,kind,classes,skills)=>Object.freeze({id,title,kind,classes:Object.freeze(classes),skills:Object.freeze(skills)});
export const PROFESSIONS=Object.freeze([
  spec("systems-architect","Systems Architect","Advanced",["Architect"],["systems","scheduling"]),
  spec("formal-verifier","Formal Verification Specialist","Advanced",["Mathematician"],["statistics","verification"]),
  spec("governed-architect","Governed Systems Architect","Hybrid",["Architect","Guardian"],["scheduling","verification"])
]);

// Match each required worksheet slot to a different receipt. A multi-course
// worksheet can attest several passives, but never fills two slots in one path.
function allocate(skills){
  const slots=skills.flatMap(skill=>[skill,skill]);
  const assigned=new Map();
  function move(i,seen){
    for(const ref of slots[i].credit){
      if(seen.has(ref.exam))continue;
      seen.add(ref.exam);
      if(!assigned.has(ref.exam)||move(assigned.get(ref.exam).slot,seen)){
        assigned.set(ref.exam,{slot:i,ref});
        return true;
      }
    }
    return false;
  }
  for(let i=0;i<slots.length;i++)if(!move(i,new Set()))return null;
  return [...assigned.values()].sort((a,b)=>a.slot-b.slot).map(({slot,ref})=>({
    skill:slots[slot].id,set:ref.set,exam:ref.exam,milestone:ref.milestone
  }));
}

export async function inspectHall({store,id,desk,profile,pin,inventoryConfirmed,asOf}){
  if(!Number.isInteger(desk)||PERSONNEL[desk-1]?.id!==id||!PERSONNEL[desk-1])throw Error("Desk identity mismatch.");
  const graph=await inspectPassives({store,desk,profile,pin,inventoryConfirmed,asOf});
  const start=CLASS_IDS[desk-1], byId=new Map(graph.nodes.map(n=>[n.id,n]));
  const paths=PROFESSIONS.map(p=>{
    const skills=p.skills.map(key=>byId.get(key));
    if(skills.some(n=>!n||!n.course||n.retired))throw Error("Invalid profession prerequisite.");
    const eligible=p.classes.includes(start);
    const missing=skills.filter(n=>n.state!=="Verified").map(n=>n.id);
    const evidence=eligible&&missing.length===0?allocate(skills):null;
    const status=!eligible?"Different starting class":!graph.inventoryConfirmed?"Model pin unconfirmed":
      missing.length?"Prerequisites missing":!evidence?"Separate evidence needed":"Academy foundation verified";
    return {...p,eligible,skills:skills.map(({id,label,state})=>({id,label,state})),status,
      evidence:evidence??[],professionalQualification:"not_established"};
  });
  return {schema:"phimada.ascendancy.hall.v1",authority:"none",id,desk,start,asOf,
    pin:graph.pin,transcriptHead:graph.transcriptHead,paths};
}

import {modelInventory,readCharacter} from "./ascendancy.mjs";
import {inspectPassives} from "./ascendancy-passives.mjs";
import {PERSONNEL} from "./office-themes.mjs";
import {previewGems} from "./ascendancy-gems.mjs";
import {readRoster} from "./staffing.mjs";

const recipe=(id,label,skills,gem)=>Object.freeze({id,label,skills:Object.freeze(skills),gem});
export const MISSION_FIT_TEMPLATES=Object.freeze([
  recipe("evidence-review","Evidence review",["statistics","verification"],"review-plan"),
  recipe("simulation-plan","Numerical simulation planning",["systems","experiments"],"simulation-plan")
]);
const equal=(a,b)=>a?.name===b?.name&&a?.digest===b?.digest;
const publicPin=p=>p?{name:p.name,digest:p.digest}:null;
const profileFields=p=>({name:p.name,role:p.role});

// All results are review-only candidates. Even a full match cannot satisfy actual admission.
export async function inspectMissionFit({store,readProfile,inventory,templateId,asOf}){
  const template=MISSION_FIT_TEMPLATES.find(x=>x.id===templateId);
  if(!template||!Number.isSafeInteger(asOf)||asOf<=0)throw Error("Invalid mission review.");
  const models=modelInventory(inventory).filter(x=>x.compatible);
  const sources=new Map();
  const snapshot={getItem(key){
    if(!sources.has(key))sources.set(key,store.getItem(key));
    return sources.get(key);
  }};
  const roster=readRoster(snapshot);
  const profiles=PERSONNEL.map(({slot})=>profileFields(readProfile(slot)));
  const rows=[];
  for(const {id,slot,profileKey} of PERSONNEL){
    const profile=profiles[slot-1],staff=roster.current[slot-1];
    let character;
    const base={id,desk:slot,name:profile.name,staffing:publicPin(staff.pin),locked:staff.locked};
    try{
      const raw=snapshot.getItem(profileKey);
      if(raw!==null){
        const saved=JSON.parse(raw);
        if(saved?.name!==profile.name||saved?.role!==profile.role)throw Error("Profile mismatch.");
      }
    }catch{rows.push({...base,active:null,sets:[],hold:"Desk profile unreadable."});continue;}
    try{character=readCharacter(snapshot,id).record.state;}
    catch{rows.push({...base,active:null,sets:[],hold:"Loadout record unreadable."});continue;}
    const sets=[],graphs=new Map();
    for(let i=0;i<character.sets.length;i++){
      const set=character.sets[i],pin=set.mainHand;
      const loaded=!!pin&&models.some(x=>equal(x.item,pin));
      const entry={label:set.label,active:i===character.active,index:i,pin:publicPin(pin),evidence:[]};
      if(!pin){sets.push({...entry,state:"No saved model"});continue;}
      if(!loaded){sets.push({...entry,state:"Advertised model pin not confirmed"});continue;}
      if(staff.locked&&!equal(staff.pin,pin)){sets.push({...entry,state:"Conflicts with locked staffing"});continue;}
      try{
        const key=JSON.stringify([pin.name,pin.digest]);
        if(!graphs.has(key))graphs.set(key,await inspectPassives({store:snapshot,desk:slot,profile,pin,inventoryConfirmed:true,asOf}));
        const graph=graphs.get(key);
        const evidence=template.skills.map(skill=>{
          const row=graph.nodes.find(n=>n.id===skill);
          return {id:skill,label:row.label,state:row.state,receipts:row.credit.map(x=>({exam:x.exam,milestone:x.milestone}))};
        });
        sets.push({...entry,evidence,state:evidence.every(x=>x.state==="Verified")?
          "Worksheet match only":"Worksheet prerequisites missing"});
      }catch{sets.push({...entry,state:"Academy evidence unavailable"});}
    }
    rows.push({...base,active:character.active,sets,hold:null});
  }
  if([...sources].some(([key,value])=>store.getItem(key)!==value)||
    PERSONNEL.some(({slot})=>JSON.stringify(profileFields(readProfile(slot)))!==JSON.stringify(profiles[slot-1])))
    throw Error("Local evidence changed. Review again.");
  const composition=previewGems(template.gem,["schema-check","independent-review","replay-record"],4);
  return {schema:"phimada.ascendancy.mission-fit.v1",authority:"none",template,asOf,rows,
    composition,resource:{maxProposedWorkers:1,memory:"not verified",reservation:"none"},
    guardian:"required; not evaluated here",admission:"HOLD"};
}

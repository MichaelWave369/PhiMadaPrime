// Descriptive, portable data only. No model, memory, or dispatch binding is applied.
import genome from "../experiments/cognitive-foundry/personality-genome.v1.json" with {type:"json"};
import {canonical} from "./academy-transcript.mjs";
import {exportSkillPack} from "./academy-skillpack.mjs";
import {OPERATORS} from "./thinktank-model.mjs";

export const FORMATION_SCHEMA="phimada.academy.formation.v1";
export const FORMATION_LIMIT=16384;
export const genomeModules=()=>[
  ["communicationStyle","Communication style"],["reasoningPreferences","Reasoning"],
  ["emotionalSensitivity","Empathy"],["humorBoundaries","Humor boundaries"],
  ["antiSycophancy","Constructive disagreement"],["memoryInteraction","Memory boundaries"],
  ["identityTransparency","Identity transparency"],["collaborationBehavior","Collaboration"],
  ["uncertaintyHandling","Uncertainty"]
].map(([id,label])=>({id,label,text:genome[id]}));
const utf8=s=>new TextEncoder().encode(s);
const pin=s=>typeof s==="string"&&/^[0-9a-f]{64}$/.test(s);
const shape=(v,keys)=>v&&typeof v==="object"&&!Array.isArray(v)&&Object.keys(v).sort().join(",")===keys;
const need=(v,msg)=>{if(!v)throw Error(msg);};
const text=s=>typeof s==="string"&&s.trim()===s&&s.length>=1&&utf8(s).length<=160&&!/[\x00-\x1f\x7f]/.test(s);
async function hash(value){
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",utf8(canonical(value)))),
    n=>n.toString(16).padStart(2,"0")).join("");
}
// Only known descriptors, never imported prompt text.
async function projection(spec){
  const catalog=genomeModules();
  need(shape(spec,"config,desk,model,moduleIds,profile,role,transcriptHead,transferVerdict")&&
    Number.isInteger(spec.desk)&&spec.desk>=1&&spec.desk<=12&&pin(spec.profile)&&
    OPERATORS.some(op=>op.id===spec.role)&&shape(spec.model,"digest,name")&&text(spec.model.name)&&pin(spec.model.digest)&&
    shape(spec.config,"modules,stage")&&Array.isArray(spec.moduleIds)&&spec.moduleIds.length<=catalog.length&&
    new Set(spec.moduleIds).size===spec.moduleIds.length&&
    [spec.transcriptHead,spec.transferVerdict].every(x=>x===null||pin(x)),
    "Invalid formation pins or references.");
  const pack=JSON.parse(await exportSkillPack(spec.config));
  const chosen=spec.moduleIds.map(id=>{
    const m=catalog.find(x=>x.id===id);
    need(m,"Unknown genome module.");
    return m;
  });
  const modules=await Promise.all(chosen.map(async ({id,text})=>({
    id,revision:genome.revision,sha256:await hash([genome.schema,genome.id,genome.revision,id,text])
  })));
  return {
    purpose:"description_only",authority:"none",qualification:"none",memory:"unbound",
    desk:spec.desk,profile:spec.profile,role:spec.role,
    model:{name:spec.model.name,digest:spec.model.digest,identity:"ollama_advertised_manifest"},
    genome:{id:genome.id,revision:genome.revision,sha256:await hash(genome),modules},
    curriculum:{config:pack.body.config,skillPackSha256:pack.sha256},
    evidence:{classification:"references_only",transcriptHead:spec.transcriptHead,transferVerdict:spec.transferVerdict}
  };
}
export async function exportFormation(spec){
  const body=await projection(spec);
  return canonical({schema:FORMATION_SCHEMA,body,sha256:await hash([FORMATION_SCHEMA,body])});
}
export async function inspectFormation(raw,expected){
  need(typeof raw==="string"&&raw.length<=FORMATION_LIMIT&&utf8(raw).length<=FORMATION_LIMIT&&pin(expected),
    "A bounded formation file and separately supplied SHA-256 are required.");
  const incoming=JSON.parse(raw),b=incoming?.body;
  need(incoming?.schema===FORMATION_SCHEMA&&incoming.sha256===expected&&Array.isArray(b?.genome?.modules)&&
    b.genome.modules.length<=genomeModules().length,"Unsupported formation or different digest.");
  const check=await exportFormation({desk:b.desk,profile:b.profile,role:b.role,
    model:{name:b.model?.name,digest:b.model?.digest},config:b.curriculum?.config,moduleIds:b.genome.modules.map(m=>m?.id),
    transcriptHead:b.evidence?.transcriptHead,transferVerdict:b.evidence?.transferVerdict});
  need(check===raw,"Formation differs from the canonical model, module, curriculum or boundary contract.");
  return JSON.parse(check);
}
export function compareFormation(packet,context){
  const b=packet.body;
  const model=context.models===null?"not_checked":context.models.some(m=>m.name===b.model.name&&m.digest===b.model.digest)
    ?"advertised_match":context.models.some(m=>m.name===b.model.name)?"digest_changed":"not_listed";
  const profile=b.desk===context.desk&&b.profile===context.profile&&b.role===context.role?"match":"different";
  return {model,profile,transcript:b.evidence.transcriptHead===null?"not_referenced":profile==="match"&&
    b.evidence.transcriptHead===context.transcriptHead?"current_head_match":"current_head_not_confirmed",
    transfer:b.evidence.transferVerdict===null?"not_referenced":"unverified_reference"};
}

// Portable built-in Academy curricula only. Never reads profiles, transcripts or providers.
import {stages,lesson,practiceItems,CURRICULUM,COURSE_IDS} from "./academy.mjs";

export const SKILLPACK_SCHEMA = "phimada.academy.skillpack.v1";
export const SKILLPACK_LIMIT = 32 * 1024;
const textBytes = new TextEncoder();

function fail(message) { throw Error(message); }
// Canonical JSON by sorted object keys, preserving order of arrays.
function canonical(value) {
  if(value===null||typeof value==="boolean"||typeof value==="string"||Number.isSafeInteger(value))
    return JSON.stringify(value);
  if(Array.isArray(value))return "["+value.map(canonical).join(",")+"]";
  if(value&&typeof value==="object")
    return "{"+Object.keys(value).sort().map(key=>JSON.stringify(key)+":"+canonical(value[key])).join(",")+"}";
  fail("Unsupported SkillPack value.");
}
async function sha256(value) {
  const raw=await crypto.subtle.digest("SHA-256",textBytes.encode(value));
  return [...new Uint8Array(raw)].map(b=>b.toString(16).padStart(2,"0")).join("");
}

function curriculumBody(config) {
  const instructions=lesson(config);
  const stage=config.stage, modules=[...config.modules];
  const courseIds=modules.map(i=>COURSE_IDS[i]);
  if(courseIds.some(id=>!id))fail("Unknown course.");
  return {
    id:["academy",String(stage),...courseIds].join("."),
    curriculum:CURRICULUM, scope:"instruction_and_public_practice_only", authority:"none",
    config:{stage,modules}, stageName:stages[stage][0], courseIds,
    prerequisites:{reader:SKILLPACK_SCHEMA,curriculum:CURRICULUM,
      practice:"Manual Academy baseline and guided runs; separate consent per request."},
    instructions, scorer:"trim-and-exact-space-separated-integers-v1",
    fixtures:Array.from({length:9},(_,i)=>{
      const set=i+1;
      const items=practiceItems(config,set);
      return {set,questions:items.map(([question])=>question),
        answer:items.map(([,answer])=>answer).join(" ")};
    })
  };
}

export async function exportSkillPack(config) {
  const body=curriculumBody(config);
  const sha=await sha256(canonical([SKILLPACK_SCHEMA,body]));
  return canonical({schema:SKILLPACK_SCHEMA,sha256:sha,body});
}

export async function inspectSkillPack(raw, expectedDigest=null) {
  if(typeof raw!=="string"||raw.length>SKILLPACK_LIMIT||textBytes.encode(raw).length>SKILLPACK_LIMIT)
    fail("SkillPack exceeds the 32 KiB bound.");
  let packet;
  try { packet=JSON.parse(raw); }
  catch { fail("SkillPack is not valid JSON."); }
  if(packet?.schema!==SKILLPACK_SCHEMA||packet?.body?.curriculum!==CURRICULUM)
    fail("Unsupported SkillPack schema or curriculum.");
  // Never recursively traverse incoming JSON. Rebuild a known packet from
  // only the small config, then compare the exact bytes for all fields.
  const reference=await exportSkillPack(packet.body.config);
  if(reference!==raw)fail("SkillPack bytes differ from the built-in curriculum or canonical encoding.");
  if(expectedDigest!==null&&packet.sha256!==expectedDigest)
    fail("SkillPack does not match the separately supplied digest.");
  return JSON.parse(reference);
}

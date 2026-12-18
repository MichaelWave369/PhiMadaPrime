import manifests from "../src-tauri/src/foundry-expected-manifests.json" with {type:"json"};
import {previewGems} from "./ascendancy-gems.mjs";

// This is an inert versioned recipe, not a Foundry artifact or a runnable adapter.
const schema="phimada.ascendancy.craft.v1";
const upstream="cd5c5f5c406e5788b8ad9fa34ab20aeaab4353bd";
const hex=/^[a-f0-9]{64}$/;
const encode=new TextEncoder();
export const CRAFT_LIMIT=16*1024;
export const CRAFT_SPECIALISTS=Object.freeze(["architect","scientist"]);

async function sha(value){
  const bytes=await crypto.subtle.digest("SHA-256",encode.encode(value));
  return Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,"0")).join("");
}
export async function craftRecipe(specialist){
  if(!CRAFT_SPECIALISTS.includes(specialist))throw Error("Unknown crafting specialist.");
  const m=manifests[specialist];
  if(m?.specialist!==specialist||m.schema!=="phibot.foundry.model.v1"||m.authority!=="none"||
      m.state!=="research"||!hex.test(m.checkpoint_sha256)||
      typeof m.intent_schema!=="string"||typeof m.artifact_schema!=="string"||typeof m.version!=="string")
    throw Error("Pinned Foundry manifest is unavailable or incompatible.");
  const stages=previewGems("review-plan",["schema-check","independent-review","replay-record"],4);
  const body={
    schema,classification:"UNTESTED_RECIPE",authority:"none",kind:"foundry-artifact-review",
    source:{repository:"MichaelWave369/phibot",commit:upstream,specialist,version:m.version,
      expectedCheckpoint:m.checkpoint_sha256,intentSchema:m.intent_schema,artifactSchema:m.artifact_schema},
    handoff:{from:m.artifact_schema,to:stages.input,kind:"manual-review-brief",state:"not_implemented"},
    composition:stages,
    qualification:"none"
  };
  const receipt=await sha(JSON.stringify(body));
  return {body,receipt,raw:JSON.stringify({body,receipt})};
}
export async function inspectCraft(raw,expectedReceipt=null){
  if(typeof raw!=="string"||raw.length>CRAFT_LIMIT||encode.encode(raw).length>CRAFT_LIMIT)
    throw Error("Craft recipe exceeds 16 KiB.");
  if(expectedReceipt!==null&&(typeof expectedReceipt!=="string"||!hex.test(expectedReceipt)))
    throw Error("Expected recipe receipt must be a lowercase SHA-256.");
  const parsed=JSON.parse(raw);
  if(parsed?.body?.schema!==schema)throw Error("Unsupported recipe version.");
  const fresh=await craftRecipe(parsed.body.source?.specialist);
  if(fresh.raw!==raw)throw Error("Recipe differs from the pinned source, receipt or canonical bytes.");
  if(expectedReceipt!==null&&expectedReceipt!==fresh.receipt)throw Error("Expected recipe receipt does not match.");
  return fresh;
}

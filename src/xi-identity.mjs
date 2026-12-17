// XI08: fixture-only signature and mapping rehearsal. No trust store is installed.
import {FIXTURE_PIN,reviewPinnedAddressing} from "./xi-addressing.mjs";
import {XI08_ROOT,XI08_ROOT_PIN,XI08_REGISTRY_PIN,XI08_TRACE_PIN} from "./xi-identity-pins.mjs";

const enc=new TextEncoder(),scope="xi08.fixture.mapping-only";
const REGISTRY="phimada.xi-identity-registry.fixtures.v1",CLAIM="phimada.xi-identity-claim.fixtures.v1";
const clock=50,generation=2,room="fixture:main",seat="fixture:phi-seat",origin="fixture:xi02";
const need=(ok,msg)=>{if(!ok)throw Error(msg);};
const hex=(x,n)=>typeof x==="string"&&x.length===n&&/^[a-f0-9]+$/.test(x);
const id=x=>typeof x==="string"&&/^fixture:[a-z0-9-]{1,48}$/.test(x);
const number=x=>Number.isSafeInteger(x)&&x>=0&&x<=65535;
const exact=(x,k)=>x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).sort().join(",")===k;
const bytes=x=>Uint8Array.from(x.match(/../g),y=>parseInt(y,16));
const out=x=>Array.from(new Uint8Array(x),v=>v.toString(16).padStart(2,"0")).join("");
const digest=async input=>out(await crypto.subtle.digest("SHA-256",input));
const canonical=x=>x===null||typeof x!=="object"?JSON.stringify(x):Array.isArray(x)?
  "["+x.map(canonical).join(",")+"]":"{"+Object.keys(x).sort().map(k=>JSON.stringify(k)+":"+canonical(x[k])).join(",")+"}";
const key=x=>crypto.subtle.importKey("spki",bytes(x),{name:"Ed25519"},false,["verify"]);
const verify=(publicKey,signature,schema,body)=>crypto.subtle.verify("Ed25519",publicKey,bytes(signature),enc.encode(canonical([schema,body])));

function parse(raw,limit){
  need(typeof raw==="string"&&raw.length<=limit&&enc.encode(raw).length<=limit,"Fixture exceeds its byte limit.");
  const data=JSON.parse(raw);
  need(JSON.stringify(data)===raw,"Noncanonical fixture encoding refused.");
  return data;
}
async function registry(registryRaw){
  const r=parse(registryRaw,16384);
  need(await digest(enc.encode(registryRaw))===XI08_REGISTRY_PIN,"Pinned registry differs; no fallback or rollback allowed.");
  need(exact(r,"body,schema,signature")&&r.schema===REGISTRY&&hex(r.signature,128)&&
    hex(XI08_ROOT,88)&&await digest(bytes(XI08_ROOT))===XI08_ROOT_PIN,"Synthetic trust anchor is invalid.");
  const b=r.body;
  need(exact(b,"address_fixture_sha256,classification,clock,generation,keys,origin,room,scope,seat")&&
    b.classification==="SYNTHETIC_ONLY"&&b.scope===scope&&b.clock===clock&&b.generation===generation&&
    b.origin===origin&&b.room===room&&b.seat===seat&&b.address_fixture_sha256===FIXTURE_PIN&&
    Array.isArray(b.keys)&&b.keys.length>0&&b.keys.length<=8,"Synthetic registry scope is invalid.");
  need(await verify(await key(XI08_ROOT),r.signature,REGISTRY,b),"Registry signature refused.");
  const keys=new Map();
  for(const item of b.keys){
    need(exact(item,"fingerprint,principal,revoked_at,spki")&&id(item.principal)&&
      (number(item.revoked_at)||item.revoked_at===null)&&hex(item.spki,88)&&hex(item.fingerprint,64)&&
      !keys.has(item.fingerprint)&&item.fingerprint!==XI08_ROOT_PIN&&await digest(bytes(item.spki))===item.fingerprint,
      "Invalid or duplicate registered key.");
    keys.set(item.fingerprint,{...item,key:await key(item.spki)});
  }
  return keys;
}
async function classify(entry,keys,address,seen){
  if(!exact(entry,"body,schema,signature")||entry.schema!==CLAIM||!hex(entry.signature,128))return "malformed";
  const b=entry.body;
  if(!exact(b,"claim,expires,fingerprint,generation,issued,origin,principal,recipient,room,row,scope,source_sha256")||
    !id(b.claim)||!id(b.origin)||!id(b.room)||!id(b.recipient)||!id(b.principal)||!hex(b.fingerprint,64)||
    !hex(b.source_sha256,64)||![b.row,b.issued,b.expires,b.generation].every(number)||b.row===0||b.expires<=b.issued||
    typeof b.scope!=="string"||b.scope.length>64||!/^[a-z0-9.:-]+$/.test(b.scope))return "malformed";
  const signer=keys.get(b.fingerprint);
  if(!signer)return "untrusted_key";
  if(!await verify(signer.key,entry.signature,CLAIM,b))return "invalid_signature";
  if(signer.revoked_at!==null&&signer.revoked_at<=clock)return "revoked_key";
  if(b.generation!==generation)return "stale_registry_generation";
  if(b.issued>clock||clock>=b.expires)return "outside_fixture_window";
  if(b.scope!==scope)return "wrong_scope";
  if(b.origin!==origin||b.room!==room||b.recipient!==seat)return "wrong_audience";
  const source=address.body.results.find(r=>r.row===b.row);
  if(signer.principal!==b.principal||source?.status!=="address_matched"||source.sender!==b.principal||
    source.room!==b.room||source.recipient!==b.recipient||source.sha256!==b.source_sha256)return "mapping_unconfirmed";
  const event=JSON.stringify([b.origin,b.room,b.principal,b.claim]);
  if(seen.has(event))return "replayed_claim";
  seen.add(event);
  return "verified_fixture_provenance";
}

// No storage, live clock, key enrollment, or delivery. The duplicate set belongs to one trace.
export async function replayXiIdentity({registryRaw,traceRaw,addressRaw,requirePinnedTrace=true}){
  const keys=await registry(registryRaw);
  const trace=parse(traceRaw,65536);
  if(requirePinnedTrace)need(await digest(enc.encode(traceRaw))===XI08_TRACE_PIN,"Bundled witness trace pin differs.");
  need(exact(trace,"claims,schema")&&trace.schema==="phimada.xi-identity-trace.fixtures.v1"&&
    Array.isArray(trace.claims)&&trace.claims.length>0&&trace.claims.length<=32,"Invalid fixture witness trace.");
  const addressing=await reviewPinnedAddressing(addressRaw),seen=new Set(),outcomes=[];
  for(const [i,entry] of trace.claims.entries()){
    const status=await classify(entry,keys,addressing,seen);
    outcomes.push({row:i+1,status,sha256:await digest(enc.encode(JSON.stringify(entry)))});
  }
  const body={classification:"SYNTHETIC_ONLY",fixture_clock:clock,registry_generation:generation,registry_sha256:XI08_REGISTRY_PIN,
    trust_anchor_sha256:XI08_ROOT_PIN,address_review_sha256:addressing.sha256,trace_sha256:await digest(enc.encode(traceRaw)),
    outcomes,authority:"none",identity_for_live_use:"unverified",delivery:"not_attempted"};
  return {schema:"phimada.xi-identity-rehearsal.v1",body,sha256:await digest(enc.encode(JSON.stringify(body)))};
}

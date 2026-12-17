import test from "node:test";
import assert from "node:assert/strict";
import {createPublicKey,verify,createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {spawnSync} from "node:child_process";
import {replayXiIdentity} from "../src/xi-identity.mjs";
import {XI08_ROOT,XI08_ROOT_PIN,XI08_REGISTRY_PIN} from "../src/xi-identity-pins.mjs";

const raw=n=>readFileSync(new URL("../src/fixtures/"+n,import.meta.url),"utf8");
const registryRaw=raw("xi-identity-registry-v1.json"),traceRaw=raw("xi-identity-trace-v1.json"),addressRaw=raw("xi-addressing-v1.json");
const args={registryRaw,traceRaw,addressRaw};
const old=readFileSync(new URL("./fixtures/xi-identity-prior-registry-v1.json",import.meta.url),"utf8");
const pk=spki=>createPublicKey({type:"spki",format:"der",key:Buffer.from(spki,"hex")});
const digest=x=>createHash("sha256").update(x).digest("hex");
function ordered(x){
  if(Array.isArray(x))return x.map(ordered);
  if(x===null||typeof x!=="object")return x;
  return Object.fromEntries(Object.keys(x).sort().map(k=>[k,ordered(x[k])]));
}
const signed=(message,key)=>verify(null,Buffer.from(JSON.stringify(ordered([message.schema,message.body]))),key,Buffer.from(message.signature,"hex"));
test("XI08 verifies the signed fixture mapping and refuses replay, self-authored trust, drift, stale generations and revocation",async()=>{
  const result=await replayXiIdentity(args);
  assert.deepEqual(result.body.outcomes.map(x=>x.status),["verified_fixture_provenance","replayed_claim","untrusted_key",
    "invalid_signature","outside_fixture_window","revoked_key","stale_registry_generation","wrong_scope","wrong_audience",
    "mapping_unconfirmed","mapping_unconfirmed","malformed","verified_fixture_provenance"]);
  assert.equal(result.body.authority,"none");
  assert.equal(result.body.identity_for_live_use,"unverified");
  assert.equal(result.body.delivery,"not_attempted");
  assert.equal(result.sha256,digest(JSON.stringify(result.body)));
});
test("XI08 independent Node crypto verifies root and still refuses a correctly signed prior registry",async()=>{
  const r=JSON.parse(registryRaw),claims=JSON.parse(traceRaw).claims;
  assert.equal(digest(Buffer.from(XI08_ROOT,"hex")),XI08_ROOT_PIN);
  assert.equal(digest(registryRaw),XI08_REGISTRY_PIN);
  assert(signed(r,pk(XI08_ROOT)));
  assert(signed(JSON.parse(old),pk(XI08_ROOT)));
  await assert.rejects(replayXiIdentity({...args,registryRaw:old}),/rollback/);
  const keys=new Map(r.body.keys.map(x=>[x.fingerprint,pk(x.spki)]));
  assert(signed(claims[0],keys.get(claims[0].body.fingerprint)));
  assert(!signed(claims[3],keys.get(claims[3].body.fingerprint)));
  assert(signed(claims[5],keys.get(claims[5].body.fingerprint))); // valid crypto, revoked policy
  assert(signed(claims[9],keys.get(claims[9].body.fingerprint))); // valid crypto, wrong principal
});
test("XI08 refuses altered pins, noncanonical or oversized inputs, and never consults a carried key",async()=>{
  await assert.rejects(replayXiIdentity({...args,addressRaw:addressRaw.trim()}),/pin/);
  await assert.rejects(replayXiIdentity({...args,registryRaw:registryRaw.replace('"revoked_at":40','"revoked_at":null')}),/Pinned registry/);
  await assert.rejects(replayXiIdentity({...args,traceRaw:traceRaw+"\n"}),/encoding/);
  await assert.rejects(replayXiIdentity({...args,traceRaw:" ".repeat(65537)}),/byte limit/);
  const trace=JSON.parse(traceRaw);trace.claims[0].key=XI08_ROOT;
  const forged=JSON.stringify(trace);
  await assert.rejects(replayXiIdentity({...args,traceRaw:forged}),/trace pin/);
  const probe=await replayXiIdentity({...args,traceRaw:forged,requirePinnedTrace:false});
  assert.equal(probe.body.outcomes[0].status,"malformed");
  assert.equal(probe.body.outcomes[1].status,"verified_fixture_provenance"); // a refusal cannot poison replay state
});
test("XI08 replays byte-identically from two clean processes",async()=>{
  const run=()=>spawnSync(process.execPath,["scripts/verify-xi-identity.mjs"],{encoding:"utf8"});
  const a=run(),b=run();assert.equal(a.status,0,a.stderr);assert.equal(b.status,0,b.stderr);
  assert.equal(a.stdout,b.stdout);
  assert.deepEqual(JSON.parse(a.stdout),await replayXiIdentity(args));
});

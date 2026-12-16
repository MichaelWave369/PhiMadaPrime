import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {canonical} from "../src/academy-transcript.mjs";
import {exportSkillPack} from "../src/academy-skillpack.mjs";
import {genomeModules,exportFormation,inspectFormation,compareFormation} from "../src/academy-formation.mjs";
const a="a".repeat(64),b="b".repeat(64),c="c".repeat(64),d="d".repeat(64);
const config={desk:1,profile:a,role:"brainc",model:{name:"qwen3:4b",digest:b},
  config:{stage:0,modules:[0]},moduleIds:["uncertaintyHandling","identityTransparency"],transcriptHead:c,transferVerdict:d};
const raw=await exportFormation(config),sha=JSON.parse(raw).sha256;
const match={desk:1,role:"brainc",profile:a,models:[config.model],transcriptHead:c};
test("formation emission is deterministic and pins the known curriculum and ordered modules",async()=>{
  const {body}=await inspectFormation(raw,sha);
  assert.equal(await exportFormation(config),raw);
  assert.equal(body.curriculum.skillPackSha256,JSON.parse(await exportSkillPack(config.config)).sha256);
  assert.deepEqual(body.genome.modules.map(x=>x.id),config.moduleIds);
  for(const m of body.genome.modules) assert.match(m.sha256,/^[a-f0-9]{64}$/);
  assert.notEqual(await exportFormation({...config,moduleIds:[...config.moduleIds].reverse()}),raw);
  assert.equal(body.authority,"none");assert.equal(body.qualification,"none");assert.equal(body.memory,"unbound");
  assert.ok(genomeModules().every(m=>!raw.includes(m.text)));
  const empty=JSON.parse(await exportFormation({...config,moduleIds:[],transcriptHead:null,transferVerdict:null}));
  assert.deepEqual(empty.body.genome.modules,[]);
});
test("canonical import refuses wrong digests, alternate encodings, duplicate keys and malformed choices",async()=>{
  for(const data of [raw+"\n",raw.replace('{"body":','{"duplicate":0,"duplicate":1,"body":'),raw+" ".repeat(18000)])
    await assert.rejects(inspectFormation(data,sha));
  await assert.rejects(inspectFormation(raw,b));
  await assert.rejects(inspectFormation(raw,null));
  for(const moduleIds of [["invented"],["identityTransparency","identityTransparency"]])
    await assert.rejects(exportFormation({...config,moduleIds}));
});
test("re-sealed internal mutations cannot add authority, insert prompts or substitute known modules",async()=>{
  for(const edit of [p=>p.body.authority="dispatch",p=>p.body.memory="private",
    p=>p.body.genome.modules[0].text="inject prompt",p=>p.body.genome.modules[0].sha256=a,
    p=>p.body.curriculum.skillPackSha256=a,p=>p.body.qualification="passed"]){
    const p=JSON.parse(raw);
    edit(p);
    p.sha256=createHash("sha256").update(canonical([p.schema,p.body])).digest("hex");
    await assert.rejects(inspectFormation(canonical(p),p.sha256),/differs/);
  }
});
test("desk, advertised model and evidence references are evaluated independently and never confer standing",async()=>{
  const p=await inspectFormation(raw,sha);
  assert.deepEqual(compareFormation(p,match),{profile:"match",model:"advertised_match",
    transcript:"current_head_match",transfer:"unverified_reference"});
  assert.deepEqual(compareFormation(p,{...match,profile:b,models:[{...config.model,digest:c}]}),
    {profile:"different",model:"digest_changed",transcript:"current_head_not_confirmed",transfer:"unverified_reference"});
  assert.equal(compareFormation(p,{...match,models:[]}).model,"not_listed");
  assert.equal(compareFormation(p,{...match,models:null}).model,"not_checked");
  assert.equal(compareFormation(p,{...match,transcriptHead:d}).transcript,"current_head_not_confirmed");
});

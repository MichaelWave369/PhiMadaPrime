import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {isFt0Receipt} from "../src/episteme-receipt.mjs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const golden=JSON.parse(read("integrations/episteme/ft0-golden.json"));
test("Episteme accepts only the fixed evidence receipt",()=>{
  assert.ok(isFt0Receipt(golden));
  for(const [k,v] of [
    ["formal_proof","PROVEN"],["authority","dispatch"],["mapping_sha256","a".repeat(64)],
    ["statement","changed statement"],["cases",golden.cases.slice(1)],["canonized",true],
  ]){
    assert.equal(isFt0Receipt({...golden,[k]:v}),false,k);
  }
  assert.equal(isFt0Receipt(null),false);
});
test("Episteme tab and IPC are native-only and explicit",()=>{
  const app=read("src/thinktank.jsx"), desk=read("src/episteme-desk.jsx"), ipc=read("src-tauri/src/main.rs");
  assert.match(app,/const LOCAL_ROOMS=\[[^\n]+\["episteme","ΦEpisteme"/);
  assert.match(app,/nativeOffice\?\[\.\.\.LOCAL_ROOMS,\.\.\.\(showFleet\?PAGES:\[\]\)\]:PAGES/);
  assert.match(app,/page==="episteme"&&nativeOffice&&<EpistemeDesk\/>/);
  assert.match(desk,/if\(!isTauri\(\)\)return null/);
  assert.equal((desk.match(/invoke\(/g)||[]).length,1);
  assert.match(desk,/await invoke\("episteme_ft0"\)/);
  assert.match(ipc,/async fn episteme_ft0\(\)[^\n]+\{\n\s*phimadaprime::episteme::first_theorem\(\)\n\}/);
});

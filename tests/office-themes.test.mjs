import test from "node:test";
import assert from "node:assert/strict";
import {THEME_KEY,THEMES,PERSONNEL,initialTheme} from "../src/office-themes.mjs";
import {displayName} from "../src/fleet.mjs";
import {AGENTS} from "../src/trust-world.mjs";

test("theme preferences fail closed on unknown names or denied storage",t=>{
  const original=Object.getOwnPropertyDescriptor(globalThis,"localStorage");
  t.after(()=>{if(original)Object.defineProperty(globalThis,"localStorage",original);else delete globalThis.localStorage;});
  for(const value of [null,"","__proto__","../../foundry",...THEMES.map(t=>t.id)]){
    Object.defineProperty(globalThis,"localStorage",{configurable:true,value:{getItem(k){
      assert.equal(k,THEME_KEY);return value;
    }}});
    assert.equal(initialTheme(),value==="foundry"?"foundry":"retro-1995");
  }
  Object.defineProperty(globalThis,"localStorage",{configurable:true,get(){throw Error("offline");}});
  assert.equal(initialTheme(),"retro-1995");
});

test("distinct stable citizens retain profile slots and existing flagship responsibilities",()=>{
  assert.equal(new Set(PERSONNEL.map(w=>w.id)).size,12);
  assert.deepEqual(PERSONNEL.map(w=>displayName(w.flagship)),[
    "Agentora","PhiOS","Break the Matrix","Field Constellation","PhiServe","SuperPhiVessel",
    "PaperGhost","Blackout","Race to Oblivion","Domistika","Spark: The Substrate","PhiOperator"
  ]);
  PERSONNEL.forEach((w,i)=>{
    assert.equal(w.id,"office-c"+String(i+1).padStart(2,"0"));
    assert.equal(w.profileKey,"phimada.desk-worker.v1."+(i+1));
    assert.ok(Object.isFrozen(w));
    assert.ok(!AGENTS.some(a=>a.id===w.id));
  });
});

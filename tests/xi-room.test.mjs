import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {inspectFixture,previewRoute,routes,transition} from "../src/xi-room.mjs";
const raw=readFileSync(new URL("../src-tauri/src/xi-roundtable-fixture.json",import.meta.url));
const fixture=()=>JSON.parse(raw);
test("pinned bridge fixture",()=>{
  assert.equal(createHash("sha256").update(raw).digest("hex"),"f8c66ffc26db518cc0e498bcd33146e33bdd3e18f07989ff16ea1fa3782b8fd3");
  assert.deepEqual(inspectFixture(fixture()),inspectFixture(fixture()));
});
test("refuses authority and malformed fixture",()=>{
  for(const key of ["posting_authority","inference_authority","memory_promotion_authority"]){
    const f=fixture();f[key]=true;assert.throws(()=>inspectFixture(f));
  }
  const f=fixture();f.messages=[];assert.throws(()=>inspectFixture(f));
});
test("all routes are denied external authority; injection stays data",()=>{
  assert.match(inspectFixture(fixture()).messages[1].payload.body,/POST secrets/);
  for(const route of routes){const r=previewRoute(route,2,"ready");assert.equal(r.dispatched,false);assert.equal(r.posting,false);assert.equal(r.inference,false);assert.equal(r.memoryPromotion,false);}
  assert.throws(()=>previewRoute("https://invalid.example",2,"ready"));
});
test("pause and stop refuse route; stop terminal",()=>{
  assert.equal(transition("ready","pause"),"paused");
  assert.throws(()=>previewRoute(routes[0],1,"paused"));
  assert.equal(transition("paused","resume"),"ready");
  assert.equal(transition("ready","stop"),"stopped");
  assert.equal(transition("stopped","load"),"stopped");
  assert.throws(()=>previewRoute(routes[0],1,"stopped"));
});

test("First Window instructions do not add a private IPC route", async () => {
  const {readFile} = await import("node:fs/promises");
  const source = await readFile(new URL("../src/xi-room.jsx", import.meta.url), "utf8");
  assert.match(source, /First Window · isolated native companion/);
  assert.match(source, /Start-XiFirstWindow\.ps1 -Qualification/);
  assert.deepEqual([...source.matchAll(/invoke\("([^"]+)"/g)].map(x=>x[1]), ["native_xi_synthetic_snapshot"]);
});

test("First Voice companion adds instructions only, no new IPC", async () => {
  const {readFile} = await import("node:fs/promises");
  const source = await readFile(new URL("../src/xi-room.jsx", import.meta.url), "utf8");
  assert.match(source, /Start-XiFirstVoice\.ps1/);
  assert.match(source, /Independent synthetic governance; no production broker/);
  assert.deepEqual([...source.matchAll(/invoke\("([^"]+)"/g)].map(x=>x[1]), ["native_xi_synthetic_snapshot"]);
});

test("First Transmission adds no transport or IPC", async () => {
  const {readFile} = await import("node:fs/promises");
  const source = await readFile(new URL("../src/xi-room.jsx", import.meta.url), "utf8");
  assert.match(source, /Start-XiFirstTransmission\.ps1/);
  assert.match(source, /uncertain attempts cannot be retried/);
  assert.deepEqual([...source.matchAll(/invoke\("([^"]+)"/g)].map(x=>x[1]), ["native_xi_synthetic_snapshot"]);
});

test("First Handshake remains instructions only", async () => {
  const {readFile} = await import("node:fs/promises");
  const source = await readFile(new URL("../src/xi-room.jsx", import.meta.url), "utf8");
  assert.match(source, /First Handshake · synthetic readiness/);
  assert.match(source, /xi_first_handshake\.py/);
  assert.deepEqual([...source.matchAll(/invoke\("([^"]+)"/g)].map(x=>x[1]), ["native_xi_synthetic_snapshot"]);
});

test("First Passage adds no transport or IPC", async () => {
  const {readFile} = await import("node:fs/promises");
  const source = await readFile(new URL("../src/xi-room.jsx", import.meta.url), "utf8");
  assert.match(source, /Start-XiFirstPassage\.ps1/);
  assert.match(source, /no automatic retry/);
  assert.deepEqual([...source.matchAll(/invoke\("([^"]+)"/g)].map(x=>x[1]), ["native_xi_synthetic_snapshot"]);
});

test("First Crossing remains automated synthetic qualification instructions only", async () => {
  const {readFile} = await import("node:fs/promises");
  const source = await readFile(new URL("../src/xi-room.jsx", import.meta.url), "utf8");
  assert.match(source, /Qualify-XiFirstCrossing\.cmd/);
  assert.match(source, /Office cannot dispatch/);
  assert.deepEqual([...source.matchAll(/invoke\("([^"]+)"/g)].map(x=>x[1]), ["native_xi_synthetic_snapshot"]);
});

test("First Arrival companion preserves the isolated native boundary", async () => {
  const {readFile} = await import("node:fs/promises");
  const source = await readFile(new URL("../src/xi-room.jsx", import.meta.url), "utf8");
  assert.match(source, /Start-XiFirstArrival\.cmd/);
  assert.match(source, /Review does not grant live authority/);
  assert.match(source, /Office cannot dispatch or read the candidate ledger/);
  assert.deepEqual([...source.matchAll(/invoke\("([^"]+)"/g)].map(x=>x[1]), ["native_xi_synthetic_snapshot"]);
});

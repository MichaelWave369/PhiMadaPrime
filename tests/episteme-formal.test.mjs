import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url));
const prefix="integrations/episteme/lean/";
test("retained Lean receipt is a separate record bound to exact FT-0 statement and input files",()=>{
 const p=JSON.parse(read(prefix+"ft0-formal-replay.json"));
 const finite=JSON.parse(read("integrations/episteme/ft0-golden.json"));
 assert.equal(p.statement_sha256,finite.statement_sha256);
 assert.equal(finite.formal_proof,"NOT_RUN");
 assert.equal(p.authority,"none");
 assert.equal(p.independent_kernel,true);
 assert.equal(p.independent_checker,"con-leche --verified");
 assert.deepEqual(Object.keys(p.transitive_axioms).sort(),[
   "core_decode_encode","core_encode_decode","layered_decode_encode","layered_encode_decode"].map(n=>"PhiEpisteme.FT0."+n));
 for(const values of Object.values(p.transitive_axioms))assert.deepEqual(values,["Quot.sound","propext"]);
 for(const [path,digest] of Object.entries(p.source_sha256))assert.equal(createHash("sha256").update(read(prefix+path)).digest("hex"),digest);
});

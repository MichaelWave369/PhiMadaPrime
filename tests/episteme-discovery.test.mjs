import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {acceptFt0Review,buildFt0ReviewPacket,retainedFt0Stage,retainedFt0Questions} from "../src/episteme-discovery.mjs";
const read=n=>readFileSync(new URL("../integrations/episteme/"+n,import.meta.url),"utf8");
test("desktop packet is the same fixed envelope the offline runner accepts",()=>{
 const receipt=JSON.parse(read("ft0-golden.json"));
 assert.deepEqual(buildFt0ReviewPacket(receipt),JSON.parse(read("ft0-discovery-packet.json")));
 assert.throws(()=>buildFt0ReviewPacket({...receipt,authority:"execute"}));
});
test("only the canonical pinned review is accepted; no new authority",()=>{
 const exact=read("ft0-discovery-review.json");
 assert.equal(acceptFt0Review(exact),true);
 assert.equal(acceptFt0Review(exact.replace(/\n$/,"\r\n")),true);
 assert.equal(acceptFt0Review(exact.replace('"authority":"none"','"authority":"dispatch"')),false);
 assert.equal(acceptFt0Review(exact.replace('insufficient_evidence','proven')),false);
 assert.equal(acceptFt0Review('{"authority":"dispatch",'+exact.slice(1)),false);
 assert.equal(acceptFt0Review(" ".repeat(9000)),false);
 assert.equal(retainedFt0Stage(),"insufficient_evidence");
 assert.equal(retainedFt0Questions().length,3);
});

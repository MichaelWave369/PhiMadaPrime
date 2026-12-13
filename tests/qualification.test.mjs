import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {Script} from "node:vm";

const html=readFileSync("integrations/qualification/WaveLab-0.12.0.html","utf8");
const script=html.split("<script>")[1].split("</script>")[0];
const pin=JSON.parse(script.match(/const pin=(.*);/)[1]);

test("Rung 10 checks the merged PR107 artifact and keeps the original gates",()=>{
  new Script(script);
  assert.equal(pin.tree,"cbd7a76d786bb5761e6c865ceafc1a028e00b126");
  assert.equal(pin.files.zip.sha256,"443341af41fe7802d73415743c83e956db936618f0970e5e98496e005ae0148c");
  assert.equal(pin.files.app.sha256,"504b59f296babd397a12e26ecd12c1fb5a5f18f43b6d10b4f3d435caf6e40577");
  assert.deepEqual([...script.matchAll(/^ \["(\d\d|[A-F]|R\d)",/gm)].map(m=>m[1]),
    "A B C D E F 01 02 03 04 05 06 07 08 09 R1 R2 R3 R4".split(" "));
  assert.match(html,/connect-src 'none'/);
  assert.doesNotMatch(script,/field_accepted:\s*true/);
});

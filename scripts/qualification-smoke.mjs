// Offline file picker, synthetic observations only. Does not qualify Windows.
import assert from "node:assert/strict";
import {chromium} from "playwright";
import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";
const url=new URL("../integrations/qualification/WaveLab-0.12.0.html",import.meta.url);
const browser=await chromium.launch({args:["--no-sandbox"]});
try{
  const page=await browser.newPage(),errors=[],requests=[];
  page.setDefaultTimeout(5000);
  page.on("pageerror",e=>errors.push(e.message));
  page.on("request",r=>requests.push(r.url()));
  await page.goto(url.href);
  const id=k=>page.locator("#"+k);
  for(const w of [360,768,1152]){
    await page.setViewportSize({width:w,height:900});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  assert.equal(await page.locator("select").count(),19);
  await id("operator").fill("Fixture A");
  await id("trial").fill("Round 1");
  async function download(button){
    const wait=page.waitForEvent("download");
    await id(button).click();
    return JSON.parse(await readFile(await (await wait).path(),"utf8"));
  }
  const a=await download("save");
  const rows=r=>[...r.flows,...r.gates,...r.checks];
  assert.ok(rows(a).every(x=>x.outcome==="NOT TESTED"));
  assert.equal(a.field_accepted,false);
  const file=(name,data)=>({name,mimeType:"application/octet-stream",buffer:Buffer.from(data)});
  const proof=["A","B"].map(k=>file(k+".txt","synthetic "+k));
  const hash=f=>createHash("sha256").update(f.buffer).digest("hex");
  const b=structuredClone(a);
  b.operator="Fixture B";b.trial="Round 2";
  for(const [i,r] of [a,b].entries()){
    for(const [k,f] of Object.entries(r.pin.files))r.files[k]={...f,state:"MATCH"};
    for(const x of rows(r))Object.assign(x,{outcome:"PASS",observation:"Synthetic only",sha256:hash(proof[i])});
  }
  const report=r=>file("report.json",JSON.stringify(r,null,2)+"\n");
  await id("first").setInputFiles(report(a));
  async function compare(r){
    await id("second").setInputFiles(report(r));
    assert.ok(await id("receipt").isDisabled());
    await id("compare").click();
    await page.waitForFunction(()=>document.querySelector("#review").textContent!=="Decision held.");
    return id("review").textContent();
  }
  assert.match(await compare(b),/^19 of 19/);
  await id("proof").setInputFiles(proof);
  assert.match(await compare(b),/^0 of 19/);
  const result=await download("receipt");
  assert.equal(result.field_accepted,false);
  assert.equal(result.decision,"HELD");
  assert.equal(result.authority,"none");
  assert.equal(result.reports[0],hash(report(a)));
  assert.ok(!JSON.stringify(result).includes("Fixture"));
  for(const mutate of [
    r=>r.operator=" FIXTURE  a ",r=>r.trial="ROUND 1",r=>r.field_accepted=true,
    r=>r.authority="approve",r=>r.pin.tree="f".repeat(40),r=>r.files.app.bytes++,
    r=>r.gates.pop(),r=>r.checks[2].id="R1",r=>r.flows[0].observation=""
  ]){
    const r=structuredClone(b);mutate(r);
    assert.match(await compare(r),/^HELD/);
    assert.ok(await id("receipt").isDisabled());
  }
  b.gates[0].outcome="FAIL";b.checks[1].outcome="BLOCKED";
  assert.match(await compare(b),/^2 of 19/);
  b.checks[3].sha256=hash(proof[0]);
  assert.match(await compare(b),/^19 of 19/);
  await id("proof").setInputFiles([]);
  assert.ok(await id("receipt").isDisabled());
  assert.equal(await id("results").innerText(),"");
  assert.deepEqual(errors,[]);assert.deepEqual(requests,[url.href]);
  console.log("PASS offline held review, isolation, incomplete, drift, disagreement and reused evidence");
}finally{await browser.close();}

// Browser-only worksheet test. Never execute the Windows files.
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {pathToFileURL, fileURLToPath} from "node:url";
import {resolve, join} from "node:path";
import {chromium} from "playwright";

const root=resolve(process.argv[2]??fileURLToPath(new URL("../integrations/sovereign-office",import.meta.url)));
const url=pathToFileURL(join(root,"WaveLab.html")).href;
const info=JSON.parse(await readFile(join(root,"build-94.json"),"utf8"));
const browser=await chromium.launch();
try{
  const p=await browser.newPage({viewport:{width:1340,height:880}});
  const external=[],errors=[];
  p.on("pageerror",e=>errors.push(String(e)));
  p.on("request",r=>{if(!r.url().startsWith("file:"))external.push(r.url());});
  await p.route("**/*",r=>r.request().url().startsWith("file:")?r.continue():r.abort());
  p.setDefaultTimeout(4000);
  await p.goto(url);
  assert.equal(await p.locator("#gates select").count(),9);
  assert.equal(await p.locator("#workflows select").count(),6);
  assert.ok((await p.locator("select").evaluateAll(list=>list.every(el=>el.value==="NOT TESTED"))));
  for(const [file,digest] of Object.entries(info.sha256)){
    const input=p.getByLabel("Check "+file,{exact:true});
    await input.setInputFiles({name:file,mimeType:"application/octet-stream",buffer:Buffer.from("wrong file")});
    const result=p.locator(".file").filter({has:input}).locator("output");
    await result.getByText("Mismatch · stop").waitFor();
    if(process.argv[3]){
      await input.setInputFiles(join(process.argv[3],file));
      await result.getByText("SHA-256 matches").waitFor();
    }
    assert.ok((await p.locator("#files").textContent()).includes(digest));
  }
  if(process.env.WAVELAB_SCREENSHOT)await p.screenshot({path:process.env.WAVELAB_SCREENSHOT});
  for(const width of [360,820,1280]){
    await p.setViewportSize({width,height:860});
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  const save=p.getByRole("button",{name:"Save review JSON"});
  const status=p.getByLabel("01 status"),evidence=p.getByLabel("01 evidence");
  await status.selectOption("PASS");
  await save.click();
  await p.getByText(/Add an evidence reference/).waitFor();
  await evidence.fill("Synthetic browser test only");
  if(!process.argv[3]){
    await save.click();
    await p.getByText(/Check all three files/).waitFor();
  }
  await status.selectOption("BLOCKED");
  const transfer=p.waitForEvent("download");
  await save.click();
  const report=JSON.parse(await readFile(await (await transfer).path(),"utf8"));
  assert.equal(report.build,info.pr_head);
  assert.equal(report.field_accepted,false);
  assert.equal(report.authority,"none");
  assert.equal(report.entries.length,15);
  assert.equal(report.entries[0].status,"BLOCKED");
  if(process.argv[3])assert.deepEqual(report.observed_sha256,info.sha256);
  const load=r=>p.getByLabel("Open saved review").setInputFiles({name:"report.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(r))});
  await load(report);
  await p.getByText(/Save your current observations/).waitFor();
  for(const invalid of [{...report,build:"a".repeat(40)},{...report,field_accepted:true},
    {...report,authority:"publish"},{...report,entries:report.entries.slice(1)}]){
    await p.reload();await load(invalid);await p.getByText(/Review refused/).waitFor();
  }
  await p.reload();await load(report);await p.getByText(/Imported operator notes/).waitFor();
  assert.equal(await status.inputValue(),"BLOCKED");
  assert.equal(await p.getByText("Unchecked",{exact:true}).count(),3);
  await status.selectOption("PASS");await save.click();
  await p.getByText(/Check all three files/).waitFor();
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  console.log("PASS offline review, 9 gates, 6 workflows, no automatic passes, evidence required, tamper checks, reference-only resume");
}finally{await browser.close();}

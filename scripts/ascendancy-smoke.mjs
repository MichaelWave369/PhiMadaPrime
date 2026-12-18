// Real Chromium on the compiled app; synthetic native transport. No Ollama run.
import assert from "node:assert/strict";
import {chromium} from "playwright";
import {resolve,sep} from "node:path";
const browser=await chromium.launch({args:["--no-sandbox"],...(process.env.OFFICE_CHROMIUM?{executablePath:process.env.OFFICE_CHROMIUM}:{})});
const root=resolve("dist"),url="http://127.0.0.1:8369/";
try{
  const page=await browser.newPage({viewport:{width:1540,height:1100}});
  page.setDefaultTimeout(7000);
  const errors=[],calls=[];
  page.on("pageerror",e=>errors.push(String(e)));
  await page.route("**/*",route=>{
    const u=route.request().url(),path=resolve(root,u.slice(url.length).split("?")[0]||"index.html");
    if(!u.startsWith(url)||!path.startsWith(root+sep))return route.abort();
    return route.fulfill({path});
  });
  let digest="a".repeat(64);
  await page.exposeFunction("transport",(cmd,args)=>{
    calls.push(cmd);
    if(cmd==="native_set_working_office")return args.enabled;
    if(cmd==="native_desk_inbox"&&!args.request)return {head:"d".repeat(64),count:0,tasks:[]};
    if(cmd==="native_staffing_inventory")return [
      {name:"model:a",digest,bytes:1024,compatible:true},
      {name:"model:b",digest:"b".repeat(64),bytes:4096,compatible:true},
      {name:"embed",digest:"c".repeat(64),bytes:512,compatible:false}
    ];
    throw Error("Unplanned IPC: "+cmd);
  });
  await page.addInitScript(()=>{
    window.isTauri=true;
    window.__TAURI_INTERNALS__={transformCallback:()=>42,invoke:(cmd,args)=>window.transport(cmd,args)};
  });
  const button=n=>page.getByRole("button",{name:n,exact:true}).first();
  const click=n=>button(n).click();
  const openDesk=async()=>{
    await click("Personnel · 12");
    await page.locator(".citizens button").first().click();
  };
  const enable=()=>page.getByRole("switch",{name:"Working Office"}).click();
  const main=page.getByRole("combobox",{name:/Main-hand model/});
  const status=async re=>page.getByRole("status").filter({hasText:re}).first().waitFor();
  const apply=()=>click("Apply exact loadout change");
  const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem("phimada.ascendancy.v1.office-c01")));
  await page.goto(url);
  await openDesk();
  assert.equal(await button("Open ΦAscendancy").count(),0);
  await page.keyboard.press("Escape");
  await enable();
  await page.locator(".citizens button").first().click();
  await click("Open ΦAscendancy");
  const beforeSkills=await page.evaluate(()=>({...localStorage}));
  const skillCalls=calls.length;
  await page.getByText("Passive Skill Tree",{exact:true}).click();
  await click("Review retained skill evidence");
  const tree=page.getByRole("region",{name:"Passive skill evidence"});
  await tree.waitFor();
  assert.equal(await tree.locator(".ascendancy-passives > li").count(),7);
  await tree.getByText("Worker capacity · Locked",{exact:true}).click();
  await tree.locator("details[open]").getByText(/Still needed: Pipeline timing/).waitFor();
  assert.equal(await tree.getByText(/Verified/).count(),0);
  assert.equal(calls.length,skillCalls,"passive view must not invoke native IPC");
  assert.deepEqual(await page.evaluate(()=>({...localStorage})),beforeSkills);
  await page.getByText("Passive Skill Tree",{exact:true}).click();
  await page.getByText("Professional History · Experience Ledger",{exact:true}).click();
  await click("Review retained experience");
  const xp=page.getByRole("region",{name:"Retained experience"});
  await xp.getByText("No reviewed Academy experience retained.",{exact:true}).waitFor();
  assert.equal(calls.length,skillCalls,"experience view must not invoke native IPC");
  assert.deepEqual(await page.evaluate(()=>({...localStorage})),beforeSkills);
  const transcriptKey="phimada.academy.transcript.v1.1";
  await page.evaluate(key=>localStorage.setItem(key,"corrupt fixture"),transcriptKey);
  await click("Review retained experience");
  await page.getByRole("alert").filter({hasText:"Experience unavailable"}).waitFor();
  assert.equal(await xp.count(),0);
  assert.equal(await page.evaluate(key=>localStorage.getItem(key),transcriptKey),"corrupt fixture");
  assert.equal(calls.length,skillCalls,"invalid experience must not invoke native IPC");
  await page.evaluate(key=>localStorage.removeItem(key),transcriptKey);
  const beforeGems=await page.evaluate(()=>({...localStorage}));
  const gemCalls=calls.length;
  await page.getByText("Gem Workbench · preview only",{exact:true}).click();
  await page.getByLabel("Structured output check",{exact:true}).check();
  await page.getByLabel("Simulation bounds check",{exact:true}).check();
  await click("Preview gem chain");
  await status(/same stage/);
  assert.equal(await page.getByRole("region",{name:"Gem chain preview"}).count(),0);
  await page.getByLabel("Simulation bounds check",{exact:true}).uncheck();
  await page.getByLabel("Independent review",{exact:true}).check();
  await page.getByLabel("Replay record",{exact:true}).check();
  await click("Preview gem chain");
  const gemPlan=page.getByRole("region",{name:"Gem chain preview"});
  await gemPlan.waitFor();
  assert.deepEqual(await gemPlan.locator("li strong").allTextContents(),
    ["Numerical simulation plan","Structured output check","Independent review","Replay record"]);
  await page.getByRole("combobox",{name:/Preview stage budget/}).selectOption("3");
  assert.equal(await gemPlan.count(),0);
  await click("Preview gem chain");
  await status(/exceeds the preview stage budget/);
  assert.deepEqual(await page.evaluate(()=>({...localStorage})),beforeGems);
  assert.equal(calls.length,gemCalls,"gem previews must not invoke native IPC");
  await page.getByText("Gem Workbench · preview only",{exact:true}).click();
  await click("Check local model inventory");
  await status(/3 advertised/);
  assert.equal(await main.locator("option").count(),3);
  await main.selectOption({index:1});
  await page.getByLabel("Loadout name").fill("Research");
  await click("Preview save");
  assert.equal(await state(),null);
  await apply();await status(/Saved revision 1/);
  await page.getByLabel("Edit weapon set").selectOption("1");
  await main.selectOption({index:2});
  await page.getByLabel("Loadout name").fill("Engineering");
  await click("Preview save");await apply();await status(/Saved revision 2/);
  await click("Preview switch");await apply();await status(/Saved revision 3/);
  assert.equal((await state()).state.active,1);
  await page.getByLabel("Edit weapon set").selectOption("0");
  await click("Preview switch");digest="e".repeat(64);
  await apply();await status(/Exact compatible model not available/);
  assert.equal((await state()).revision,3);
  await page.reload();
  await enable();
  await openDesk();
  await click("Open ΦAscendancy");
  await page.getByText("II · Engineering",{exact:true}).waitFor();
  assert.equal((await state()).state.active,1);
  assert.deepEqual(errors,[]);
  assert.ok(calls.every(c=>["native_set_working_office","native_staffing_inventory","native_desk_inbox"].includes(c)));
  console.log("ΦAscendancy: personnel entry, read-only experience ledger and passive tree, typed gem preview and refusals without writes or IPC, two persisted sets, switch, digest-drift refusal, and restart passed.");
}finally{await browser.close();}

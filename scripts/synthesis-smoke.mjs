// Compiled local app. Simulated native transport, no Windows qualification.
import assert from "node:assert/strict";
import {chromium} from "playwright";
import {resolve,sep} from "node:path";

const browser=await chromium.launch({args:["--no-sandbox"],...(process.env.OFFICE_CHROMIUM?{executablePath:process.env.OFFICE_CHROMIUM}:{})});
const root=resolve("dist"),url="http://127.0.0.1:8369/";
try{
  const page=await browser.newPage({viewport:{width:1540,height:1100}});
  page.setDefaultTimeout(5500);
  const failures=[];
  page.on("pageerror",e=>failures.push(String(e)));
  await page.route("**/*",route=>{
    const u=route.request().url(),path=resolve(root,u.slice(url.length).split("?")[0]||"index.html");
    if(!u.startsWith(url)||!path.startsWith(root+sep)){failures.push(u);return route.abort();}
    return route.fulfill({path});
  });
  const {project}=await import("../tests/project-fixture.mjs");
  const f=project();
  for(let i=1;i<=23;i+=2)f.bundles["job-"+i].finish.data.proposal.response+="\n"+(i===1?"HOLD":"REVISE");
  await page.addInitScript(({board,bundles})=>{
    window.isTauri=true;window.calls=[];
    window.__TAURI_INTERNALS__={transformCallback:()=>42,invoke:async(cmd,args)=>{
      calls.push(cmd);
      if(cmd==="native_set_working_office")return args.enabled;
      if(cmd==="native_desk_inbox"&&!args.request)return structuredClone(board);
      if(cmd==="dream_recover")return bundles[args.jobId];
      throw Error(cmd);
    }};
  },{board:{head:f.head,tasks:f.tasks,count:48},bundles:f.bundles});
  const button=name=>page.getByRole("button",{name,exact:true});
  await page.goto(url);
  await page.getByRole("switch",{name:"Working Office"}).click();
  await page.locator(".inbox-launch").click();
  await button("Mission prep").click();
  await page.getByText("Project board · 12 desks").click();
  await button("Check project evidence").click();
  await page.getByLabel("Sponsor reason").fill("Synthetic review");
  await button("Approve synthesis plan").click();
  await page.locator(".synthesis summary").first().click();
  await page.getByText(/REVISE 11 · HOLD 1/).waitFor();
  await button("Read linked passages").click();
  await page.getByText(/Untrusted local evidence/).waitFor();
  await page.getByLabel("Finding",{exact:true}).fill("Compare cold and warm runs with identical inputs.");
  await page.getByRole("combobox",{name:"Position"}).selectOption("Dispute");
  await page.getByRole("combobox",{name:"Related desk"}).selectOption("8");
  await page.getByLabel("Disagreement or open question").fill("Does the memory estimate include the KV cache?");
  assert.ok(await button("Mark plan reviewed").isDisabled());
  if(process.env.SHOT){
    await page.setViewportSize({width:1400,height:1800});
    const style=await page.addStyleTag({content:".inbox-dialog{height:1650px!important;max-height:1650px!important}"});
    await page.locator(".synthesis").evaluate(el=>el.scrollIntoView({block:"start"}));
    await page.locator(".synthesis").screenshot({path:process.env.SHOT});
    await style.evaluate(el=>el.remove());
  }
  await button("Compile discussion report").click();
  const report=await page.getByLabel("Consolidated report").inputValue();
  assert.equal(JSON.parse(report).sections.length,4);
  assert.doesNotMatch(report,/PRIVATE|Synthetic passage/);
  await page.setViewportSize({width:375,height:780});
  assert.ok(await page.locator(".mission").evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await button("Preview Round Table objective").click();
  assert.match(await page.getByLabel("Shared objective").inputValue(),/KV cache/);
  assert.deepEqual(await page.evaluate(()=>calls.filter(c=>!["native_set_working_office","native_desk_inbox","dream_recover"].includes(c))),[]);
  assert.deepEqual(failures,[]);
  console.log("PASS synthetic 12-desk synthesis, dissent, private report, narrow viewport and inert table draft");
}finally{await browser.close();}

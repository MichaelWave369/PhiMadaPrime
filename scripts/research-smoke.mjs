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
  const read=async p=>JSON.parse(await (await import("node:fs/promises")).readFile(p,"utf8"));
  const evidence=await read("experiments/cognitive-foundry/native-evidence.json");
  const report=await read("experiments/cognitive-foundry/evidence/evaluation.json");
  const manifests=await read("src-tauri/src/foundry-expected-manifests.json");
  await page.addInitScript(({evidence,report,manifests})=>{
    window.isTauri=true;window.calls=[];
    const a="a".repeat(64),b="b".repeat(64);
    window.__TAURI_INTERNALS__={transformCallback:()=>42,invoke:async(cmd,args)=>{
      calls.push(cmd);
      if(cmd==="native_set_working_office")return args.enabled;
      if(cmd==="native_desk_inbox")return {head:a,tasks:[]};
      if(cmd==="native_cognitive_snapshot")return {head:a,datasets:evidence.datasets,experiment:{...evidence,report}};
      const job_receipt={schema:"phimada.admission.receipt.v1",job_id:args.jobId,lane:"foundry",outcome:"succeeded",cancel_requested:false};
      if(cmd==="native_foundry"&&JSON.parse(args.request).operation==="catalog")return {job_receipt,result:{
        authority:"none",backend:"rust-cpu",registry:{schema:"phimada.foundry.registry.v1",authority:"none",worker_sha256:a,native_sha256:b},
        models:Object.entries(manifests).map(([id,manifest])=>({id,manifest,example:{fixture:true}}))}};
      if(cmd==="native_research_pair"){
        if(!window.confirmFixture)throw Error("Declined by fixture");
        return {job_receipt,result:{schema:"phimada.research.pair.v1",authority:"none",backend:"rust-cpu",plan:args.plan,
          example_sha256:b,trials:[10000,12000].map(elapsed_us=>({elapsed_us,artifact_sha256:a})),matched:true}};
      }
      throw Error(cmd);
    }};
  },{evidence,report,manifests});
  const button=name=>page.getByRole("button",{name,exact:true});
  const mode=page.getByRole("switch",{name:"Working Office"});
  await page.goto(url);
  await button("Φ World").click();
  await button("ΦFoundry").click();
  assert.equal(await page.locator(".research").count(),0);
  assert.deepEqual(await page.evaluate(()=>calls),[]);
  await mode.click();
  await button("Inspect archived comparison").click();
  await page.getByText(/144 held out/).waitFor();
  await button("Propose sampling training").click();
  await page.getByText(/80 CPU passes/).waitFor();
  assert.equal(await button("Confirm pair in Windows").count(),0);
  await button("Check nine specialists").click();
  await button("Propose repeatability test").click();
  const approve=button("Confirm pair in Windows");
  assert.ok(await approve.isDisabled());
  const check=page.getByRole("checkbox",{name:/reviewed this pair/});
  await check.check();
  await approve.click();
  await page.getByText(/Declined by fixture/).waitFor();
  assert.ok(await approve.isDisabled());
  await page.evaluate(()=>window.confirmFixture=true);
  await check.check();
  await approve.click();
  await page.getByText("Matching artifacts",{exact:true}).waitFor();
  assert.deepEqual(await page.evaluate(()=>calls),["native_set_working_office","native_desk_inbox","native_cognitive_snapshot","native_foundry","native_research_pair","native_research_pair"]);
  await page.getByRole("combobox",{name:"Research desk"}).selectOption("12");
  assert.equal(await button("Export trial evidence").count(),0);
  await button("Propose repeatability test").click();
  if(process.env.RESEARCH_SHOT)await page.locator(".research").screenshot({path:process.env.RESEARCH_SHOT});
  await page.setViewportSize({width:390,height:820});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await button("Open Cognitive Foundry for review").click();
  await button("Load Cognitive Foundry").waitFor();
  assert.deepEqual(failures,[]);
  console.log("PASS research preview, archive, refusal, two synthetic trials, clearing, mobile and review navigation");
}finally{await browser.close();}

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
  await page.addInitScript(()=>{
    window.isTauri=true;window.calls=[];
    const history=[],records={},digest="b".repeat(64);
    window.__TAURI_INTERNALS__={transformCallback:()=>42,invoke:async(cmd,args)=>{
      calls.push(cmd);
      if(cmd==="native_set_working_office")return args.enabled;
      if(cmd==="native_desk_inbox"&&!args.request)return {head:"f".repeat(64),count:0,tasks:[]};
      if(cmd==="native_local_models")return [{name:"fixture-only",digest,bytes:6*2**30}];
      if(cmd==="dream_sessions")return structuredClone(history);
      if(cmd==="dream_recover")return records[args.jobId];
      if(cmd==="native_preview_first_breath"){
        if(window.low)throw Error("Low RAM");
        if(window.occupied)throw Error("Another job is using the local slot.");
        if(window.unsupported)throw Error("Ollama must confirm a local text completion model.");
        const {model,digest,session,budget}=args.test;
        return {schema:"phimada.first-breath.preview.v1",authority:"none",model,digest,session,
          free_slots:64-history.length,sample:{available:16*2**30,total:32*2**30,
            required:budget.modelBytes+6*2**30,gpu:[8*2**30,12*2**30],hold:null}};
      }
      if(cmd==="native_first_breath"){
        const {test:t,jobId}=args;
        const idea=document.querySelector(".breath pre")?.textContent??window.preview;
        const request={session_id:t.session,role:t.role,model:t.model,idea,mode:"automatic",output_tokens:2048,
          settings:{digest,conversation:true,prior:[],instructions:"",temperature_tenths:0,context:8192}};
        const admission={schema:"phimada.admission.receipt.v1",job_id:jobId,lane:"ollama",cancel_requested:false,outcome:"succeeded"};
        const proposal={role:t.role,model:t.model,observed_model_digest:digest,classification:"OLLAMA_RESPONSE_UNVERIFIED_PROPOSAL",
          dispatch_authority:false,merge_authority:false,requested_tokens:2048,completion:"STOP_REPORTED",response:"FB-"+t.session+" 10",
          runtime:{provider:"ollama_loopback",mode:"automatic",requested_context_tokens:8192,first_text_ms:45,request_wall_ms:520,generation_tokens_per_second:12.5}};
        records[jobId]={schema:"phimada.dream-desk.portable.v1",authority:"none",
          start:{sha256:digest,data:{request,job_id:jobId}},finish:{sha256:"c".repeat(64),data:{start_sha256:digest,admission,proposal}}};
        history.unshift({session_id:t.session,requested_unix_ms:1,job_id:jobId,model:t.model,outcome:"succeeded"});
        return {job_receipt:admission,result:proposal};
      }
      throw Error(cmd);
    }};
  });
  const button=name=>page.getByRole("button",{name,exact:true});
  const count=()=>page.evaluate(()=>calls.filter(c=>c==="native_first_breath").length);
  await page.goto(url);
  await page.getByRole("switch",{name:"Working Office"}).click();
  await page.locator(".inbox-launch").click();
  await button("First Breath").click();
  assert.equal(await page.evaluate(()=>calls.includes("native_local_models")),false);
  await button("Check local Ollama").click();
  await page.getByLabel("Test model").selectOption("0");
  for(const [flag,warning] of [["occupied","Another job"],["unsupported","local text completion"]]){
    await page.evaluate(k=>window[k]=true,flag);
    await button("Preview desk test").click();
    await page.locator(".breath [role=status]").filter({hasText:warning}).waitFor();
    assert.equal(await button("Run one live test").count(),0);
    assert.equal(await count(),0);
    await page.evaluate(k=>window[k]=false,flag);
  }
  await page.evaluate(()=>window.low=true);
  await button("Preview desk test").click();
  await page.getByText(/Low RAM/).waitFor();
  assert.equal(await button("Run one live test").count(),0);
  await page.evaluate(()=>window.low=false);
  await button("Preview desk test").click();
  await button("Discard preview").click();
  await button("Preview desk test").click();
  const run=button("Run one live test");
  await run.waitFor();
  assert.ok(await page.locator(".breath-review").evaluate(panel=>document.activeElement===panel));
  assert.match(await page.locator(".breath-checks").innerText(),/64 of 64 free/);
  assert.ok(await run.isDisabled());
  await page.evaluate(()=>window.preview=document.querySelector(".breath pre").textContent);
  if(process.env.SHOT){
    await page.setViewportSize({width:1450,height:1600});
    const style=await page.addStyleTag({content:".inbox-dialog{height:1400px!important;max-height:1400px!important}"});
    await page.locator(".breath").screenshot({path:process.env.SHOT});
    await style.evaluate(el=>el.remove());
  }
  await page.getByLabel(/I approve this single/).check();
  assert.equal(await count(),0);
  await run.click();
  await page.getByText(/1 \/ 12 exact/).waitFor();
  await page.locator(".breath p").filter({hasText:/12.50 tokens/}).waitFor();
  await button("Return to mission prep").click();
  await button("Open First Breath").click();
  await button("Check local Ollama").click();
  await page.getByLabel("Test model").selectOption("0");
  await button("Check test history").click();
  await page.getByText(/1 \/ 12 exact/).waitFor();
  await page.setViewportSize({width:375,height:790});
  assert.ok(await page.locator(".breath").evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  assert.equal(await count(),1);
  assert.deepEqual(failures,[]);
  console.log("PASS mock-only First Breath, low memory, discard, consent, one request, replay and mobile");
}finally{await browser.close();}

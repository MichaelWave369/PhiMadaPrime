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
    const history=[],records={};let digest="b".repeat(64);
    window.__TAURI_INTERNALS__={transformCallback:()=>42,invoke:async(cmd,args)=>{
      calls.push(cmd);
      if(cmd==="native_set_working_office")return args.enabled;
      if(cmd==="native_desk_inbox"&&!args.request)return {head:"f".repeat(64),count:0,tasks:[]};
      if(cmd==="native_local_models")return [{name:"fixture-only",digest:"b".repeat(64),bytes:6*2**30},{name:"fixture-two",digest:"d".repeat(64),bytes:1024}];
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
        const {test:t,jobId}=args;digest=t.digest;
        const idea=document.querySelector(".breath pre")?.textContent??window.preview;
        const request={session_id:t.session,role:t.role,model:t.model,idea,mode:"automatic",output_tokens:2048,
          settings:{digest,conversation:true,prior:[],instructions:"",temperature_tenths:0,context:8192}};
        const admission={schema:"phimada.admission.receipt.v1",job_id:jobId,lane:"ollama",cancel_requested:false,outcome:"succeeded"};
        const proposal={role:t.role,model:t.model,observed_model_digest:digest,classification:"OLLAMA_RESPONSE_UNVERIFIED_PROPOSAL",
          dispatch_authority:false,merge_authority:false,requested_tokens:2048,completion:"STOP_REPORTED",response:t.model==="fixture-only"?"Use a stable publication key and retry after checking the receipt. Test a crash between publication and acknowledgement.":"Restart the queue and check for duplicates.",
          runtime:{provider:"ollama_loopback",mode:"automatic",requested_context_tokens:8192,first_text_ms:45,request_wall_ms:520,generation_tokens_per_second:12.5}};
        records[jobId]={schema:"phimada.dream-desk.portable.v1",authority:"none",
          start:{sha256:digest,data:{request,job_id:jobId}},finish:{sha256:t.digest,data:{start_sha256:digest,admission,proposal}}};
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
  await button("Mission prep").click();
  await button("Open Aptitude").click();
  await button("Check local Ollama").click();
  for(const n of ["0","1"]){
    await page.getByLabel("Test model").selectOption(n);
    await button("Preview desk test").click();
    await button("Run one live test").waitFor();
    await page.evaluate(()=>window.preview=document.querySelector(".breath pre").textContent);
    await page.getByLabel(/I approve this single/).check();
    await button("Run one live test").click();
    await page.getByText(/Desk 1 · Response recorded/).waitFor();
  }
  async function compare(){
    await button("Compare saved answers").click();
    await page.getByLabel("Comparison model").selectOption("0");
    await button("Read saved pair").click();
  }
  await compare();
  const panel=page.getByRole("region",{name:"Blind scoring"});
  const save=button("Save scores and reveal");
  await save.waitFor();
  assert(await save.isDisabled());
  assert.doesNotMatch(await panel.innerText(),/fixture-|520|12\.5/);
  for(const [i,n] of [..."21221010"].entries())await panel.locator("article select").nth(i).selectOption(n);
  if(process.env.SHOT){
    await page.setViewportSize({width:1450,height:1600});
    const style=await page.addStyleTag({content:".inbox-dialog{height:1300px!important;max-height:1300px!important}"});
    await panel.screenshot({path:process.env.SHOT});
    await style.evaluate(el=>el.remove());
  }
  await save.click();
  const high=panel.locator("strong").filter({hasText:"7 / 8"});
  await high.waitFor();
  const first=await high.innerText();
  await button("Return to Aptitude").click();
  await page.setViewportSize({width:375,height:812});
  await compare();
  await high.waitFor();
  assert.equal(await high.innerText(),first);
  await button("Return to Aptitude").click();
  await button("Open Right Fit").click();
  await page.getByLabel("Other candidate").selectOption("0");
  await button("Review twelve desks").click();
  const fit=page.getByRole("region",{name:"Right Fit"});
  await fit.getByText(/^1 \/ 12 suggested/).waitFor();
  assert.equal(await fit.locator("article").count(),12);
  assert.ok((await fit.locator("article strong").first().innerText()).includes(first.split(" · ")[1]));
  assert.ok(await fit.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  assert.doesNotMatch(await fit.locator("textarea").inputValue(),/Restart the queue|stable publication/);
  assert.equal(await count(),2);
  assert.deepEqual(failures,[]);
  console.log("PASS Aptitude simulated pair, blind review and replay");
}finally{await browser.close();}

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
    window.isTauri=true;
    window.calls=[];
    const digest="b".repeat(64);
    const board=JSON.parse(sessionStorage.getItem("fixture"))??{head:"a".repeat(64),count:3,tasks:[
      ["Mire","gaia","List three offline checks for a new workstation."],
      ["Ren","brainc","Draft a handoff checklist for the evening shift."],
      ["Jun","vessie","Write a short welcome for the morning crew."]
    ].map(([worker,role,brief],i)=>({id:String(i),desk:i+1,created:1,worker,role,brief,stage:"queued",history:[]}))};
    window.__TAURI_INTERNALS__={transformCallback:()=>42,invoke:async(cmd,args)=>{
      calls.push(cmd);
      if(cmd==="native_set_working_office")return args.enabled;
      if(cmd==="dream_sessions")return [];
      if(cmd==="native_desk_inbox"){
        if(args.request){
          const {id,action,head}=args.request;
          if(head!==board.head||action.kind!=="reply")throw Error("invalid link");
          board.tasks[id].history.push({at:1,change:{kind:"replied",jobId:action.jobId,digest}});
          board.head=String(++board.count).repeat(64);sessionStorage.fixture=JSON.stringify(board);
        }
        return structuredClone(board);
      }
      if(cmd==="native_local_models")return [{name:"local-fixture",digest,bytes:6*2**30},{name:"tiny",digest:"c".repeat(64),bytes:2**30}];
      if(cmd==="native_residents")return [{name:"local-fixture",digest,size:6*2**30,size_vram:5*2**30,context_length:8192}];
      if(cmd==="native_residency")return {job_receipt:{schema:"phimada.admission.receipt.v1",job_id:args.jobId,outcome:"succeeded"},result:{reported:args.load?"load":"unload"}};
      if(cmd==="native_shift_resources"){
        const g=2**30;
        return {available:18*g,total:32*g,required:12*g,gpu:[8*g,12*g],hold:args.budget.vramGib>8?"VRAM pressure":null};
      }
      if(cmd==="native_shift_plan"){
        if(args.budget.ramGib!==4||args.budget.modelBytes!==6*2**30)throw Error("Missing budget");
        if(args.head!==board.head||args.digest!==digest||args.idea)throw Error("wrong plan");
        const t=board.tasks[args.taskId];if(t.id==="0")await new Promise(resolve=>window.release=resolve);
        return {job_receipt:{schema:"phimada.admission.receipt.v1",lane:"ollama",outcome:"succeeded",cancel_requested:false,job_id:args.jobId},
          result:{classification:"OLLAMA_RESPONSE_UNVERIFIED_PROPOSAL",role:t.role,model:args.model,
            completion:"STOP_REPORTED",requested_tokens:2048,observed_model_digest:digest,
            runtime:{provider:"ollama_loopback",requested_context_tokens:8192,generation_tokens_per_second:12.5,first_text_ms:50,request_wall_ms:550},
            response:"Synthetic only",dispatch_authority:false,merge_authority:false}};
      }
      throw Error(cmd);
    }};
  });
  const button=name=>page.getByRole("button",{name,exact:true});
  await page.goto(url);
  assert.equal(await page.locator(".inbox-launch").count(),0);
  await page.getByRole("switch",{name:"Working Office"}).click();
  await page.locator(".inbox-launch").click();
  await button("Approved shift").click();
  await button("Check local models").click();
  await page.getByLabel("Shift model").selectOption("0");
  for(const item of await page.locator(".shift input").all())await item.check();
  await page.getByText("Shared model planner").click();
  await button("Compare installed models").click();
  await page.getByText("Suggested · local-fixture").waitFor();
  await button("Prefer local-fixture for gaia").click();
  await button("CPU preload").click();
  await button("Cancel change").click();
  assert.equal(await page.evaluate(()=>calls.includes("native_residency")),false);
  if(process.env.PLANNER){
    await page.setViewportSize({width:1540,height:1700});
    await page.addStyleTag({content:".inbox-dialog{max-height:1500px!important;height:1500px!important}"});
    await page.locator(".routing").evaluate(el=>el.scrollIntoView({block:"start"}));
    await page.locator(".routing").screenshot({path:process.env.PLANNER});
  }
  await button("Unload model").click();
  await button("Confirm unload local-fixture").click();
  await page.getByText(/Ollama acknowledged unload/).waitFor();
  await page.getByLabel("Free VRAM minimum").selectOption("10");
  await button("Review shift").click();
  await page.getByText("VRAM pressure").waitFor();
  assert.equal(await button("Approve and run 3").count(),0);
  await page.getByLabel("Free VRAM minimum").selectOption("4");
  await button("Review shift").click();
  await button("Approve and run 3").waitFor();
  const count=()=>page.evaluate(()=>calls.filter(x=>x==="native_shift_plan").length);
  assert.equal(await count(),0);
  if(process.env.SHOT)await page.locator(".inbox-dialog").screenshot({path:process.env.SHOT});
  await button("Approve and run 3").click();
  await page.waitForFunction(()=>!!window.release);
  await button("Pause after brief").click();
  await page.evaluate(()=>window.release());
  await page.getByText(/Paused after linking/).waitFor();
  assert.equal(await count(),1);
  await page.getByText(/12.50 tokens/).waitFor();
  await page.reload();
  await page.getByRole("switch",{name:"Working Office"}).click();
  await page.locator(".inbox-launch").click();
  await button("Approved shift").click();
  await button("Recheck saved shift").click();
  await button("Resume untouched briefs").waitFor();
  if(process.env.RECOVERY)await page.locator(".inbox-dialog").screenshot({path:process.env.RECOVERY});
  await button("Resume untouched briefs").click();
  await button("Check local models").click();
  await page.getByLabel("Shift model").selectOption("0");
  await button("Review shift").click();
  assert.equal(await count(),0);
  await button("Approve and run 2").click();
  await page.getByText(/Shift finished/).waitFor();
  assert.equal(await count(),2);
  assert.equal(await page.evaluate(()=>calls.filter(x=>x==="native_shift_resources").length),3);
  assert.equal(await page.getByText(/Linked for review/).count(),2);
  await page.setViewportSize({width:375,height:790});
  assert.ok(await page.locator(".shift").evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await button("Back to tasks").click();
  await button("Approved shift").click();
  assert.equal(await page.locator(".shift input").count(),0);
  assert.deepEqual(failures,[]);
  console.log("PASS pause, reload, fresh approval, no automatic planning, review, three ordered links, narrow viewport and no replay");
}finally{await browser.close();}

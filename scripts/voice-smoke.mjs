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
    const model="fixture:4b",digest="a".repeat(64);
    window.__TAURI_INTERNALS__={transformCallback:()=>42,invoke:async(cmd,args)=>{
      calls.push(cmd);
      if(cmd==="native_set_working_office")return args.enabled;
      if(cmd==="native_desk_inbox")return {head:"b".repeat(64),tasks:[]};
      if(cmd==="native_registry")return {ollama_status:"advertised_this_refresh",models:[{name:model,sha256:digest,
        backend:"ollama-local-endpoint",availability:"advertised_not_executed",size_bytes:2**32}]};
      if(cmd==="native_local_models")return [{name:model,digest,bytes:2**32}];
      if(cmd==="native_social_turn"){
        window.turn=args.turn;
        return {job_receipt:{job_id:args.jobId,lane:"ollama",outcome:"succeeded",cancel_requested:false},
          result:{desk:args.turn.desk,model,digest,tokens:9,text:"Synthetic line <b>only</b>",authority:"none"}};
      }
      if(cmd==="native_social_capacity")return {logical:4,total:2**34,available:2**33};
      if(cmd==="native_job_status")return {active:null};
      if(cmd==="native_residents")return [];
      if(cmd==="native_pick_phistream")return {source_schema:"PHISTREAM_HARDWARE_SNAPSHOT_V1",can_admit_gpu:false,reported_observed_utc:"fixture"};
      throw Error(cmd);
    }};
  });
  const button=name=>page.getByRole("button",{name,exact:true});
  const mode=page.getByRole("switch",{name:"Working Office"});
  const panel=page.locator(".local-voice");
  await page.goto(url);
  for(const x of ["Φ World","Neighborhood","The Stack Overflow"])await button(x).click();
  assert.equal(await panel.count(),0);
  assert.deepEqual(await page.evaluate(()=>window.calls),[]);
  await mode.click();
  await button("Refresh local candidates").click();
  await panel.getByRole("combobox",{name:"Ollama model"}).selectOption("fixture:4b");
  await button("Save desk model").click();
  await button("Check hardware and residency").click();
  await panel.getByText(/4 logical CPUs/).waitFor();
  await button("Inspect PhiStream snapshot").click();
  await panel.getByText(/reported free RAM/).waitFor();
  assert.equal(await page.evaluate(()=>window.turn),undefined);
  await button("Generate one local line").click();
  await panel.getByText("Synthetic line <b>only</b>").waitFor();
  assert.deepEqual(await page.evaluate(()=>Object.keys(window.turn).sort()),["budget","desk","digest","humor","model","topic","voice"]);
  if(process.env.VOICE_SHOT)await panel.screenshot({path:process.env.VOICE_SHOT});
  await page.getByRole("combobox",{name:"Resident"}).selectOption("1");
  assert.ok(await button("Generate one local line").isDisabled());
  await page.getByRole("combobox",{name:"Resident"}).selectOption("0");
  assert.match(await panel.innerText(),/Refresh required/);
  await mode.click();
  await panel.waitFor({state:"detached"});
  assert.deepEqual(failures,[]);
  console.log("PASS explicit discovery, assignment, evidence, inert response, worker change, mode revocation");
}finally{await browser.close();}

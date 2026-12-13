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
    window.isTauri=true;window.calls=[];window.writes=[];
    const digest="a".repeat(64);
    const board={head:digest,count:2,tasks:[{id:"src",role:"brainc",brief:"Fixture",desk:1,stage:"queued",created:1,worker:"Fixture",
      history:[{at:2,change:{kind:"replied",jobId:"job",digest}}]}]};
    window.__TAURI_INTERNALS__={transformCallback:()=>42,invoke:async(cmd,args)=>{
      calls.push(cmd);
      if(cmd==="native_set_working_office")return args.enabled;
      if(cmd==="dream_sessions")return [];
      if(cmd==="native_desk_inbox"){
        if(args.request){
          if(args.request.head!==board.head)throw Error("changed");
          writes.push(args.request.action);board.head=String(++board.count).repeat(64);
          board.tasks.push({...args.request.action,id:args.request.id,created:3,stage:"queued",history:[]});
        }
        return structuredClone(board);
      }
      if(cmd==="dream_recover")return {schema:"phimada.dream-desk.portable.v1",authority:"none",
        start:{sha256:digest,data:{job_id:"job",request:{session_id:"src",role:"brainc",idea:"Fixture"}}},
        finish:{sha256:digest,data:{start_sha256:digest,admission:{lane:"ollama",job_id:"job",outcome:"succeeded",cancel_requested:false},
          proposal:{role:"brainc",completion:"STOP_REPORTED",dispatch_authority:false,merge_authority:false,response:"Review this. PRIVATE"}}}};
      throw Error(cmd);
    }};
  });
  const button=name=>page.getByRole("button",{name,exact:true});
  await page.goto(url);
  await page.getByRole("switch",{name:"Working Office"}).click();
  await page.locator(".inbox-launch").click();
  await button("Mission prep").click();
  assert.ok(await button("Save reviewed brief").isDisabled());
  await button("Check local capacity").click();
  await page.getByText(/Storage slots available/).waitFor();
  if(process.env.SHOT)await page.locator(".inbox-dialog").screenshot({path:process.env.SHOT});
  assert.deepEqual(await page.evaluate(()=>writes),[]);
  await button("Save reviewed brief").click();
  await button("Saved to inbox").waitFor();
  await button("Back to tasks").click();
  await page.locator(".inbox-items button").last().click();
  await button("Prepare peer handoff").click();
  await page.getByLabel("Source reply").evaluate(el=>el.setSelectionRange(0,12));
  await button("Use selected text").click();
  await page.getByLabel("Receiving desk").selectOption("2");
  await page.getByLabel("Review question").fill("Check the evidence.");
  await button("Preview handoff").click();
  assert.equal(await page.evaluate(()=>writes.length),1);
  await button("Save reviewed brief").click();
  await button("Saved to inbox").waitFor();
  const [a,b]=await page.evaluate(()=>writes);
  assert.match(a.brief,/Operation Hot Path/);assert.equal(b.desk,2);
  assert.match(b.brief,/Review this/);assert.doesNotMatch(b.brief,/PRIVATE/);
  assert.deepEqual(await page.evaluate(()=>calls.filter(c=>!["native_set_working_office","native_desk_inbox","dream_sessions","dream_recover"].includes(c))),[]);
  await page.setViewportSize({width:375,height:780});
  await button("Mission prep").click();
  assert.ok(await page.locator(".mission").evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  assert.deepEqual(failures,[]);
  console.log("PASS fixture only: preview, capacity, explicit save, excerpt privacy and no execution");
}finally{await browser.close();}

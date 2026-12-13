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
  const {fixture}=await import("../tests/peer-fixture.mjs");
  const f=fixture();
  await page.addInitScript(({tasks,bundles})=>{
    window.isTauri=true;window.calls=[];window.writes=[];
    const board={head:"a".repeat(64),count:4,tasks};
    window.__TAURI_INTERNALS__={transformCallback:()=>42,invoke:async(cmd,args)=>{
      calls.push(cmd);
      if(cmd==="native_set_working_office")return args.enabled;
      if(cmd==="dream_recover")return bundles[args.jobId];
      if(cmd==="native_desk_inbox"){
        if(args.request){
          const {id,action,head}=args.request;
          if(head!==board.head||action.kind!=="assign")throw Error("Invalid save");
          writes.push(action);
          board.tasks.push({id,...action,stage:"queued",created:3,history:[]});
          board.count++;board.head="e".repeat(64);
        }
        return structuredClone(board);
      }
      throw Error(cmd);
    }};
  },{tasks:f.tasks,bundles:f.bundles});
  const button=name=>page.getByRole("button",{name,exact:true});
  async function open(){
    await page.goto(url);
    await page.getByRole("switch",{name:"Working Office"}).click();
    await page.locator(".inbox-launch").click();
  }
  await open();
  await button("Inspect peer review").click();
  await page.getByText(/Same model fingerprint/).waitFor();
  await page.getByLabel("Reviewer reply").evaluate(el=>el.setSelectionRange(0,18));
  await button("Use highlighted critique").click();
  await page.getByLabel("Correction request").fill("Propose a restore test.");
  await button("Preview correction").click();
  await button("Save reviewed brief").waitFor();
  assert.deepEqual(await page.evaluate(()=>writes),[]);
  assert.doesNotMatch(await page.locator(".peer-check").innerText(),/HIDDEN/);
  await button("Save reviewed brief").click();
  await page.locator(".inbox-detail .inbox-paper").filter({hasText:"Correction request · v1"}).waitFor();
  const [action]=await page.evaluate(()=>writes);
  assert.equal(action.desk,1);
  assert.doesNotMatch(action.brief,/HIDDEN/);
  assert.match(action.brief,/One copy can fail/);
  f.add(1,action.brief,"Keep a second copy offline. Restore into an isolated directory and compare every file hash before relying on it.");
  await page.addInitScript(({tasks,bundles})=>{
    window.replay={tasks,bundles};
  },{tasks:f.tasks,bundles:f.bundles});
  await page.reload();
  await page.evaluate(()=>{
    const prev=window.__TAURI_INTERNALS__.invoke;
    window.__TAURI_INTERNALS__.invoke=async(cmd,args)=>{
      if(cmd==="native_desk_inbox"&&!args.request)return {tasks:replay.tasks,head:"e".repeat(64),count:6};
      if(cmd==="dream_recover")return replay.bundles[args.jobId];
      return prev(cmd,args);
    };
  });
  await page.getByRole("switch",{name:"Working Office"}).click();
  await page.locator(".inbox-launch").click();
  await button("Compare revision").click();
  await page.getByText(/No decision recorded/).waitFor();
  await page.locator(".peer-check").evaluate(el=>el.scrollIntoView({block:"start"}));
  if(process.env.SHOT)await page.locator(".inbox-dialog").screenshot({path:process.env.SHOT});
  assert.doesNotMatch(await page.locator(".peer-check").innerText(),/HIDDEN/);
  await page.setViewportSize({width:375,height:800});
  assert.ok(await page.locator(".peer-check").evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  assert.deepEqual(await page.evaluate(()=>writes),[]);
  assert.deepEqual(failures,[]);
  console.log("PASS synthetic peer review, selective correction, reload, comparison and narrow viewport");
}finally{await browser.close();}

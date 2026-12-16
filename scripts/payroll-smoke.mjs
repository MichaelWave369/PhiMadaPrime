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
  const f=fixture(),review=f.bundles["job-2"];
  review.start.data.request.settings.digest=review.finish.data.proposal.observed_model_digest="e".repeat(64);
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
  await button("ANC payroll").click();
  const ledger=()=>page.evaluate(()=>localStorage.getItem("phimada.anc.simulation.v1"));
  const panel=page.locator(".anc");
  await panel.getByText("3690.00 ANC",{exact:true}).waitFor();
  await button(/Inspect Peer review/).click();
  await panel.getByLabel("Human verification").selectOption("pass");
  await panel.getByLabel("Quality %").fill("90");
  await panel.getByLabel("Mission coherence %").fill("80");
  await button("Preview decision").click();
  await panel.getByText(/Assignment · 7.20 ANC/).waitFor();
  assert.equal(await ledger(),null);
  await button("Discard").click();
  assert.equal(await ledger(),null);
  await button("Preview decision").click();
  await button("Approve simulated paycheck").click();
  await panel.getByText(/Posted 7.20 ANC/).waitFor();
  assert.equal(JSON.parse(await ledger()).length,1);
  await open();
  await button("ANC payroll").click();
  await panel.getByText("3682.80 ANC",{exact:true}).waitFor();
  await panel.getByText("5.04 ANC",{exact:true}).waitFor();
  assert.equal(await button(/Inspect Peer review/).count(),0);
  for(const width of [1440,800,390,320]){
    await page.setViewportSize({width,height:800});
    assert.ok(await panel.evaluate(n=>n.scrollWidth<=n.clientWidth+1));
  }
  assert.deepEqual(await page.evaluate(()=>writes),[]);
  assert.deepEqual(failures,[]);
  console.log("PASS simulated payroll, discard, split, persistence, single payment and mobile layout");
}finally{await browser.close()}

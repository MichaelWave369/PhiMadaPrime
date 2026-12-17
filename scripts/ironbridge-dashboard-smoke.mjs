// Checks the built entry point in Chromium with a synthetic native wrapper.
import assert from "node:assert/strict";
import {resolve,sep} from "node:path";
import {existsSync} from "node:fs";
import {chromium} from "playwright";
const root=resolve(process.env.OFFICE_DIST??"dist"),url="http://127.0.0.1:8395/";
const browser=await chromium.launch({args:["--no-sandbox"],executablePath:process.env.OFFICE_CHROMIUM});
try{
  const page=await browser.newPage({viewport:{width:1320,height:900}});
  page.setDefaultTimeout(7500);
  const calls=[],failures=[];
  let observationReads=0,working=false;
  const observed={schema:"IronBridge.LocalObservation.v1",classification:"native_os_snapshot",authority:"none",admission:"not_evaluated",
    os:"windows",arch:"x86_64",available_parallelism:24,physical_ram:{free_bytes:8*2**30,total_bytes:32*2**30},
    collection_ms:0,cpu_load:null,dedicated_guest_disk:null,gpu:null,npu:null,runner:null};
  page.on("pageerror",e=>failures.push(e.message));
  await page.route("**/*",route=>{
    const u=route.request().url(),file=resolve(root,u.slice(url.length).split("?")[0]||"index.html");
    if(!u.startsWith(url)||!file.startsWith(root+sep)){failures.push(u);return route.abort();}
    if(!existsSync(file))return route.fulfill({status:404,body:"Fixture asset unavailable"});
    return route.fulfill({path:file});
  });
  await page.exposeFunction("fixtureIpc",async(cmd,args)=>{
    calls.push(cmd);
    if(cmd==="native_set_working_office"){working=args.enabled;return working;}
    if(cmd==="native_ironbridge_observe"){
      if(!working||Object.keys(args??{}).length)throw Error("Scope refused");
      observationReads++;
      if(observationReads===2)return {...observed,physical_ram:null};
      if(observationReads===3)return {...observed,collection_ms:5000};
      return observed;
    }
    if(cmd==="native_desk_inbox"&&!args.request)return {head:"a".repeat(64),count:0,tasks:[]};
    failures.push(cmd);throw Error("Unexpected IPC");
  });
  await page.addInitScript(()=>{
    window.isTauri=true;
    window.__TAURI_INTERNALS__={transformCallback:()=>42,invoke:(cmd,args)=>fixtureIpc(cmd,args)};
  });
  const board=()=>page.getByRole("button",{name:/^✦ Mission Board/}).click();
  const office=()=>page.getByRole("switch",{name:"Working Office"}).click();
  const open=()=>page.getByText("IronBridge · offline rehearsal",{exact:true}).click();
  const status=s=>page.getByText(s,{exact:true}).waitFor();
  const click=name=>page.getByRole("button",{name,exact:true}).click();
  const select=id=>page.getByLabel("IronBridge fixture",{exact:true}).selectOption(id);
  const evidence=page.getByRole("region",{name:"IronBridge fixture evidence"});
  const storage=()=>page.evaluate(()=>JSON.stringify([Object.entries(localStorage).sort(),Object.entries(sessionStorage).sort()]));
  await page.goto(url);await board();
  assert.equal(await page.getByText("IronBridge · offline rehearsal").count(),0);
  await office();
  if(process.env.IB02_PAGES==="1"){
    await page.getByRole("switch",{name:"Working Office",checked:true}).waitFor();
    assert.equal(await page.getByText("IronBridge · offline rehearsal").count(),0);
    assert.equal(await page.getByRole("button",{name:"Read local IronBridge resources"}).count(),0);
    assert.equal(observationReads,0);
    assert.deepEqual(failures,[]);
    console.log("IB02 absent in built Pages, even with mock native Office enabled.");
  }else{
    await open();
    assert.equal(await evidence.count(),0);
    const beforeCalls=calls.length,beforeStorage=await storage();
    await select("public_target_held");await click("Preview IronBridge fixture");
    await status("Fixture preview ready. Nothing ran.");
    await status("Public or unapproved execution repository");
    await click("Reset IronBridge preview");
    assert.equal(await evidence.count(),0);
    await select("restart_after_reservation");await click("Preview IronBridge fixture");
    await status("Fixture preview ready. Nothing ran.");
    assert.equal(await page.getByRole("list",{name:"IronBridge replay events"}).count(),0);
    await click("Replay IronBridge fixture");
    await status("Fixture replay verified. Nothing ran.");
    await page.getByText(/Unresolved\. No resume/).waitFor();
    const head=await page.locator("[data-ironbridge-head]").textContent();
    assert.match(head,/^[0-9a-f]{64}$/);
    assert.equal(calls.length,beforeCalls);
    assert.equal(await storage(),beforeStorage);
    await office();
    await page.getByText("IronBridge · offline rehearsal").waitFor({state:"detached"});
    await office();await open();assert.equal(await evidence.count(),0);
    await page.reload();await board();
    assert.equal(await page.getByText("IronBridge · offline rehearsal").count(),0);
    await office();await open();assert.equal(await evidence.count(),0);
    await select("restart_after_reservation");await click("Preview IronBridge fixture");
    await status("Fixture preview ready. Nothing ran.");
    await click("Replay IronBridge fixture");
    await status("Fixture replay verified. Nothing ran.");
    assert.equal(await page.locator("[data-ironbridge-head]").textContent(),head);
    await page.evaluate(()=>{
      const real=crypto.subtle.digest.bind(crypto.subtle);
      let armed=true;
      crypto.subtle.digest=(...args)=>{
        if(!armed)return real(...args);
        armed=false;
        return new Promise(resolve=>{window.releaseIronBridge=()=>resolve(real(...args));});
      };
    });
    await click("Preview IronBridge fixture");
    await page.waitForFunction(()=>typeof window.releaseIronBridge==="function");
    await click("Reset IronBridge preview");
    await page.evaluate(()=>window.releaseIronBridge());
    await status("IronBridge preview cleared.");
    assert.equal(await evidence.count(),0);
    assert.equal(observationReads,0);
    const beforeLive=await storage();
    await click("Read local IronBridge resources");
    await status("Local CPU and RAM observation only. Admission remains on hold.");
    await status("8.00 GiB / 32.00 GiB");
    await status("Local observation expired. Read again if needed.");
    assert.equal(await page.getByRole("definition",{name:"Current local resource sample"}).count(),0);
    await click("Read local IronBridge resources");
    await status("Local observation incomplete. Hold.");
    await page.getByText("Unavailable",{exact:true}).waitFor();
    await click("Read local IronBridge resources");
    await status("Local observation unavailable or stale. Hold.");
    assert.equal(await page.getByLabel("Current local resource sample").count(),0);
    assert.equal(await storage(),beforeLive);
    assert.equal(observationReads,3);
    await office();
    await page.getByRole("button",{name:"Read local IronBridge resources"}).waitFor({state:"detached"});
    assert.deepEqual(failures,[]);
    console.log("IB03 built wrapper: fixture actions stay inert; explicit observation, expiry, unknown/refusal, no storage, Office gate.");
  }
}finally{await browser.close();}

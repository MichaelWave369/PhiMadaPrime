// Run after npm run build. Desktop IPC is simulated. Every request is intercepted.
import assert from "node:assert/strict";
import {resolve,sep} from "node:path";
import {chromium} from "playwright";

const root=resolve("dist"),url="http://127.0.0.1:8369/";
const schema="PHISTREAM_HARDWARE_SNAPSHOT_V1",when="2026-12-06T20:00:00.123456+00:00";
const gb=2**30;
const native={
  source_schema:schema,classification:"imported_unverified_historical",
  source_file_sha256:"a".repeat(64),reported_observed_utc:when,
  reported_available_ram_bytes:16*gb,reported_total_ram_bytes:32*gb,
  reported_free_cuda_bytes:9*gb,reported_total_cuda_bytes:12*gb,can_admit_gpu:false
};
const v1={
  schema,status:"OBSERVED_READ_ONLY",provenance:"LOCAL_HARDWARE_COUNTERS_NOT_A_BENCHMARK",
  observed_utc:when,platform:"Windows-private-host",logical_cpu_count:24,drives:[],limitations:["private-note"],
  ram:{total_bytes:32*gb,available_bytes:16*gb,source:"WIN32_GLOBAL_MEMORY_STATUS_EX"},
  gpu_requested:"cuda",gpu:{device:"cuda",name:"private-device",device_index:0,compute_capability:"12.0",
    total_bytes:12*gb,free_bytes:9*gb,source:"TORCH_CUDA_MEM_GET_INFO",torch_version:"2.3.0",cuda_build:"12.1"}
};
const browser=await chromium.launch({args:["--no-sandbox"],executablePath:process.env.OFFICE_CHROMIUM});
try{
  for(const desktop of [true,false]){
    const p=await browser.newPage({viewport:{width:1500,height:1000}});
    p.setDefaultTimeout(7000);
    const failures=[];
    p.on("pageerror",e=>failures.push(e.message));
    await p.route("**/*",route=>{
      const u=route.request().url(),path=resolve(root,u.slice(url.length).split("?")[0]||"index.html");
      if(!u.startsWith(url)||!path.startsWith(root+sep)){
        if(desktop||!u.startsWith("https://api.github.com/"))failures.push(u);
        return route.abort();
      }
      if(u.startsWith(url+"fleet/"))return route.fulfill({status:404,body:""});
      return route.fulfill({path});
    });
    if(desktop)await p.addInitScript(()=>{
      window.isTauri=true;window.calls=[];
      window.__TAURI_INTERNALS__={transformCallback:()=>42,invoke:async cmd=>{
        calls.push(cmd);
        if(cmd==="native_pick_phistream")return window.fixture;
        throw Error(cmd);
      }};
    });
    await p.goto(url);
    const tabs=p.locator(".side-tabs");
    const room=name=>tabs.getByRole("button",{name,exact:true}).click();
    const button=name=>p.locator("main").getByRole("button",{name,exact:true});
    const set=(i,v)=>p.locator(".ps-controls select").nth(i).selectOption(String(v));
    const names=await tabs.locator("button").allTextContents();
    assert.deepEqual(names,["Directory","Signals","Coverage","Contracts","Missions","RepoNerve","Φ World","ThinkTank","Xi-Room","PhiStream"]);
    const [tank,xi,stream]=await tabs.locator("button").evaluateAll(all=>all.slice(-3).map(el=>{
      const {x,y}=el.getBoundingClientRect();return {x,y};
    }));
    assert.ok(stream.x===tank.x&&stream.y===xi.y&&stream.x>xi.x&&stream.y>tank.y);
    await room("PhiStream");
    assert.equal(await p.locator(".elevator-controls").count(),0);
    assert.deepEqual(await p.locator(".ps-totals strong").allTextContents(),["768 MiB","6.5 GiB","1.5 GiB"]);
    assert.equal(await p.locator(".ps-strips button").count(),8);
    await set(2,2);
    assert.equal(await p.locator(".tc-bus").getAttribute("data-route"),"reuse");
    await button("Step").click();
    await button("Step").click();
    assert.equal(await p.locator(".tc-bus").getAttribute("data-route"),"stage");
    await set(1,8);
    await set(0,512);
    assert.deepEqual(await p.locator(".ps-totals strong").allTextContents(),["4 GiB","4 GiB","12 GiB"]);
    await set(2,4);
    await p.locator(".ps-strips button").last().click();
    assert.equal(await button("Step").isDisabled(),true);
    await button("Replay demo").click();
    await p.locator(".ps-strips button:nth-child(2)[aria-pressed=true]").waitFor();
    await button("Pause animation").click();
    assert.ok(await button("Play demo").isVisible());
    assert.equal(await p.locator(".tc-scene").evaluate(el=>el.getAnimations({subtree:true}).filter(a=>a.playState==="running").length),0);
    await button("Resume animation").click();
    await button("Rewind").click();
    await p.getByLabel("Bay light").selectOption("night");
    await button("Hide scene").click();
    assert.equal(await p.locator(".tc-room").count(),0);
    assert.ok(await button("Step").isVisible());
    await button("Show scene").click();
    if(desktop)assert.deepEqual(await p.evaluate(()=>window.calls),[]);
    const before=await p.evaluate(()=>JSON.stringify([localStorage,sessionStorage]));
    const pick=async(i,fixture)=>{
      if(desktop){
        await p.evaluate(f=>{window.fixture=f;},fixture);
        await p.locator(".ps-record").nth(i).locator("button").first().click();
      }else{
        await p.locator(".ps-record input[type=file]").nth(i).setInputFiles({
          name:"private-file.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(fixture))
        });
      }
    };
    await pick(0,desktop?native:v1);
    await button("Clear A").waitFor();
    await pick(1,desktop?{...native,reported_available_ram_bytes:18*gb,reported_free_cuda_bytes:8*gb,source_file_sha256:"b".repeat(64)}:
      {...v1,ram:{...v1.ram,available_bytes:18*gb},gpu:{...v1.gpu,free_bytes:8*gb}});
    await p.locator(".ps-delta").waitFor();
    assert.deepEqual(await p.locator(".ps-delta b").allTextContents(),["+2 GiB","−1 GiB"]);
    if(desktop){
      await pick(0,null);
      await p.getByText(/Selection canceled/).waitFor();
    }
    await pick(0,desktop?{...native,can_admit_gpu:true}:{...v1,platform:"unknown"});
    await p.getByText(/Could not load A/).waitFor();
    assert.doesNotMatch(await p.locator(".ps-room").textContent(),/private-/);
    assert.ok((await p.locator(".ps-delta").textContent()).includes("+2 GiB"));
    assert.equal(await p.evaluate(()=>JSON.stringify([localStorage,sessionStorage])),before);
    if(desktop)assert.deepEqual(await p.evaluate(()=>window.calls),Array(4).fill("native_pick_phistream"));
    await button("Clear B").click();
    assert.equal(await p.locator(".ps-delta").count(),0);
    await p.emulateMedia({reducedMotion:"reduce"});
    for(const [tab,art] of [["Xi-Room",".tc-scan"],["Missions",".tc-lens"],["RepoNerve",".tc-patch"],["PhiStream",".tc-bus"]]){
      await room(tab);
      assert.equal(await p.locator(".tc-scene").getAttribute("data-light"),"night");
      assert.ok(await p.locator(art).count());
      assert.equal(await p.locator(art).first().evaluate(el=>getComputedStyle(el).animationName),"none");
      await p.setViewportSize({width:320,height:800});
      assert.ok(await p.evaluate(()=>{
        const root=document.querySelector("main");
        return root.scrollWidth<=root.clientWidth+1&&[...document.querySelectorAll(".side-tabs button")].every(b=>b.scrollWidth<=b.clientWidth+1);
      }),tab);
      await p.setViewportSize({width:1500,height:1000});
    }
    assert.ok(await button("Import A").isVisible());
    for(const name of ["Signals","Coverage","Contracts","Directory"]){
      await room(name);
      assert.ok((await p.locator(".team-stage .sv-marquee").textContent()).includes(name==="Directory"?"ΦMADA PRIME":name.toUpperCase()));
    }
    assert.deepEqual(failures,[]);
    console.log((desktop?"Simulated desktop":"Web")+" Command Tower passed");
    await p.close();
  }
}finally{await browser.close();}

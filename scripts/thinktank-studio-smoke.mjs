// Built pages with synthetic desktop transport and a blocked public catalog.
// Exercise visual changes separately from real local models and Windows.
import assert from "node:assert/strict";
import {resolve,sep} from "node:path";
import {chromium} from "playwright";

const root=resolve("dist"),url="http://127.0.0.1:8369/";
const browser=await chromium.launch({args:["--no-sandbox"],executablePath:process.env.OFFICE_CHROMIUM});
try{
  for(const desktop of [true,false]){
    const p=await browser.newPage({viewport:{width:1500,height:1000}});
    p.setDefaultTimeout(8000);
    const failures=[];
    p.on("pageerror",e=>failures.push(e.message));
    await p.route("**/*",route=>{
      const u=route.request().url(),path=resolve(root,u.slice(url.length).split("?")[0]||"index.html");
      if(!u.startsWith(url)||!path.startsWith(root+sep)){
        if(desktop||!u.startsWith("https://api.github.com/"))failures.push(u);
        return route.abort();
      }
      return route.fulfill({path});
    });
    if(desktop)await p.addInitScript(()=>{
      window.isTauri=true;window.calls=[];
      window.__TAURI_INTERNALS__={transformCallback:()=>42,invoke:async cmd=>{
        calls.push(cmd);
        if(cmd==="dream_sessions")return [];
        if(cmd==="native_local_models")return [{name:"local-test",digest:"a".repeat(64)}];
        throw Error(cmd);
      }};
    });
    const button=name=>p.getByRole("button",{name,exact:true}).first();
    const click=name=>button(name).click();
    const nav=p.getByRole("navigation",{name:"ThinkTank rooms"});
    const room=name=>nav.getByRole("button",{name,exact:true}).click();
    const calls=()=>p.evaluate(()=>window.calls??[]);
    const tube=p.locator(".tt-studio .tt-tube");
    const lines=()=>tube.locator("g path").evaluateAll(paths=>paths.map(x=>x.getAttribute("d")).join(""));
    const still=async()=>{
      await p.waitForFunction(()=>!document.querySelector(".tt-valley").getAnimations({subtree:true}).some(a=>a.playState==="running"));
      const first=await lines();
      await p.waitForTimeout(160);
      assert.equal(await lines(),first);
    };
    await p.goto(url);
    await p.getByLabel("Bay light").selectOption("night");
    await click("ThinkTank");
    await tube.waitFor();
    assert.equal(await p.locator(".tt-studio").getAttribute("data-light"),"night");
    await p.getByLabel("Bay light").selectOption("day");
    if(desktop){
      const select=p.getByLabel("ThinkTank role");
      await p.getByLabel("Idea or objective").fill("Keep this local draft");
      const baseline=await calls();
      assert.deepEqual(baseline.sort(),["dream_sessions","native_local_models"]);
      const cast=new Set();
      for(const role of ["vessie","gaia","brainc","pocketbrain"]){
        await select.selectOption(role);
        await p.locator(".tt-panorama").getByText(new RegExp("^"+role,"i")).waitFor({state:"attached"});
        cast.add(await p.locator(".tt-panorama .sv-person").first().getAttribute("data-actor"));
      }
      assert.equal(cast.size,4);
    }else{
      assert.equal(await button("Dream Desk").count(),0);
      assert.equal(await nav.locator("button").count(),13);
    }
    const start=await lines();
    await p.waitForFunction(prior=>[...document.querySelectorAll(".tt-studio .tt-tube g path")].map(x=>x.getAttribute("d")).join("")!==prior,start);
    const before=await calls();
    await click("Pause animation");await still();
    const show=button("Open ThinkTank projector");
    await show.focus();await p.keyboard.press("Enter");
    const dialog=p.getByRole("dialog",{name:"ThinkTank projector"});
    await dialog.waitFor();
    const drawings=new Set();
    for(const title of ["Orrery","Ribbon","Ridgeline"]){
      const choice=dialog.getByRole("button",{name:title});
      await choice.click();
      assert.equal(await choice.getAttribute("aria-pressed"),"true");
      drawings.add(await lines());
    }
    assert.equal(drawings.size,3);
    await p.keyboard.press("Escape");
    await dialog.waitFor({state:"detached"});
    assert.ok(await show.evaluate(n=>n===document.activeElement));
    const selected=await lines();
    await click("Hide scene");
    assert.equal(await tube.count(),0);
    await click("Show scene");
    assert.equal(await lines(),selected);
    await click("Resume animation");
    await p.emulateMedia({reducedMotion:"reduce"});await still();
    await p.emulateMedia({reducedMotion:"no-preference"});
    assert.deepEqual(await calls(),before);
    if(desktop){
      assert.equal(await p.getByLabel("Idea or objective").inputValue(),"Keep this local draft");
      assert.equal(await p.getByLabel("ThinkTank role").inputValue(),"pocketbrain");
      await room("Round Table");
      assert.equal(await p.locator(".tt-panorama .sv-person").count(),4);
      await click("Show fleet rooms");
      assert.equal(await nav.locator("button").count(),23);
    }
    for(const [name,count] of [["ThinkTank",4],["Ori Council",5]]){
      await room(name);
      assert.equal(await p.locator(".tt-badge").count(),count);
      for(const card of await p.locator(".tt-persona").all()){
        await card.click();
        assert.equal(await card.getAttribute("aria-pressed"),"true");
        assert.equal(await p.locator(".tt-portrait .sv-person").getAttribute("data-actor"),
          await p.locator(".tt-panorama .sv-person").first().getAttribute("data-actor"));
      }
    }
    await room("PhiBots");
    assert.equal(await p.locator(".tt-bot-art").count(),7);
    await click("Pause animation");await still();
    assert.deepEqual(await calls(),before);
    for(const name of ["PhiBots","PocketBrain","ThinkTank","Ori Council"]){
      await room(name);
      for(const width of [320,390,680,708,1000,1249,1440,1920]){
        await p.setViewportSize({width,height:884});
        const over=await p.locator(".tt-root").evaluate(n=>n.scrollWidth-n.clientWidth);
        assert.ok(over<=1,`${name} at ${width}px is ${over}px too wide`);
      }
    }
    await click("Directory");
    assert.equal(await p.getByLabel("Bay light").inputValue(),"day");
    assert.deepEqual(failures,[]);
    await p.close();
  }
  console.log("PASS ThinkTank studio, desktop and public roles, projection, focus, light, pause, reduced motion, layout, isolation");
}finally{await browser.close()}

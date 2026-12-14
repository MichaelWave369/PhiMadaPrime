// Test the built frontend offline. Simulate only the desktop shell.
import assert from "node:assert/strict";
import {resolve,sep} from "node:path";
import {chromium} from "playwright";
import {key} from "../src/neighborhood.mjs";

const root=resolve("dist"),url="http://127.0.0.1:8369/";
const browser=await chromium.launch({args:["--no-sandbox"],executablePath:process.env.OFFICE_CHROMIUM});
try{
  const page=await browser.newPage({viewport:{width:1520,height:1060}});
  page.setDefaultTimeout(8000);
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  await page.route("**/*",route=>{
    const u=route.request().url(),path=resolve(root,u.slice(url.length).split("?")[0]||"index.html");
    if(!u.startsWith(url)||!path.startsWith(root+sep)){errors.push(u);return route.abort();}
    return route.fulfill({path});
  });
  await page.addInitScript(()=>{
    window.isTauri=true;window.calls=[];
    window.__TAURI_INTERNALS__={transformCallback:()=>42,invoke:async cmd=>{calls.push(cmd);throw Error(cmd);}};
  });
  const click=name=>page.getByRole("button",{name,exact:true}).click();
  const el=selector=>page.locator(selector).first();
  const save=()=>page.evaluate(k=>localStorage.getItem(k),key);
  const hasMotion=async selector=>{
    const before=await el(selector).evaluate(n=>getComputedStyle(n).transform);
    await page.waitForFunction(([sel,previous])=>{
      const node=document.querySelector(sel);
      return node&&getComputedStyle(node).transform!==previous;
    },[selector,before]);
  };
  const frozen=async selector=>{
    await el(selector).waitFor();
    await page.waitForFunction(s=>!document.querySelector(s).getAnimations({subtree:true})
      .some(a=>a.playState==="running"),selector);
  };
  const editPose=async(i,pose)=>{
    await page.locator(".worker-button").nth(i).click();
    await page.getByLabel("Simulated pose").selectOption(pose);
    await page.keyboard.press("Escape");
  };
  await page.goto(url);
  await el(".sv-bay").waitFor();
  assert.equal(new Set(await page.locator(".sv-bay [data-program]").evaluateAll(ns=>ns.map(n=>n.innerHTML))).size,12);
  await editPose(0,"Coffee break");
  await editPose(1,"Reading");
  await hasMotion(".sv-orbit");
  await hasMotion(".sv-cup");
  await hasMotion(".sv-page");
  await click("Pause animation");
  await frozen(".team-stage");
  await click("Resume animation");
  await hasMotion(".sv-comet");
  await click("Living Office");
  await click("Expand scene");
  const focus=el(".sv-viewfinder");
  assert((await focus.boundingBox()).width>800);
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.getByText(/Reduced motion is on/).waitFor();
  for(const [room,part] of [["Break room",".sv-cup"],["Conference room",".sv-page"],["Outdoor patio",".sv-page"],
    ["Parking lot","[data-car]"],["Garage","[data-car]"],["Server room",".sv-rack"],["Lunchroom",".sv-cup"]]){
    await click(room);
    assert(await focus.locator(part).count()>0);
    await frozen(".sv-viewfinder");
  }
  await click("Bathroom");
  assert.equal(await focus.locator(".sv-person,.sv-scene").count(),0);
  assert.equal(await focus.locator(".sv-close use").count(),1);
  assert.equal(await page.locator('.hq-map [data-actor="1"]').count(),0);
  await click("Main office");
  await page.emulateMedia({reducedMotion:"no-preference"});
  await click("Pause walks");
  await frozen(".sv-viewfinder");
  await click("Φ World");
  await click("Neighborhood");
  await frozen(".town-view");
  assert.equal(await el(".town-view .sv-scene").getAttribute("data-hobby"),"Records");
  await click("Expand scene");
  await click("Play clock");
  await hasMotion(".sv-vinyl");
  await click("Pause clock");
  await frozen(".town-view");
  await click("+5 min");
  await page.getByLabel("Hobby").selectOption("2");
  await el(".sv-can").waitFor();
  const after=await save();
  await click("Replay day");
  await el(".sv-vinyl").waitFor();
  await click("Exit replay");
  assert.equal(await save(),after);
  await click("Jump to next routine");
  await el(".sv-tire").waitFor();
  await click("Play clock");
  await hasMotion(".sv-tire");
  await click("Pause clock");
  await frozen(".town-view");
  await click("+60 min");
  await el('.town-view [data-room="office"]').waitFor();
  await click("The Stack Overflow");
  await click("Next pub night");
  assert.equal(await page.locator(".sv-club .sv-cup").count(),12);
  const atPub=await save();
  await click("Director Mode");
  const camera=page.getByLabel("Camera",{exact:true}),event=page.getByLabel("Replay event");
  await camera.selectOption("0");
  await el(".cinema .sv-vinyl").waitFor();
  await page.getByLabel("Episode",{exact:true}).selectOption("1");
  for(const [i,part] of [["0",".sv-vinyl"],["1",".sv-page"],["2",".sv-can"]]){
    await camera.selectOption(i);
    const lastHome=await event.locator("option").evaluateAll(ns=>ns.findLast(n=>n.textContent.includes("21:30"))?.value);
    await event.selectOption(lastHome);
    await el(".cinema "+part).waitFor();
    assert.equal(await el(".cinema .sv-scene").getAttribute("data-light"),"night");
    await frozen(".tv-shot .sv-scene");
  }
  await click("Play episode");
  await hasMotion(".sv-can");
  await page.emulateMedia({reducedMotion:"reduce"});
  await frozen(".tv-shot");
  assert.equal(await save(),atPub);
  assert.deepEqual(await page.evaluate(()=>calls),[]);
  assert.deepEqual(errors,[]);
  console.log("PASS twelve displays, gestures, room focus, privacy, hobby replay, drive, pub, sample isolation, motion and zero native calls.");
}finally{await browser.close();}

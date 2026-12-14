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
  await page.goto(url);
  await el(".sv-bay").waitFor();
  const light=page.getByLabel("Bay light");
  const originalTown=await save();
  const facePaths=async scope=>page.locator(scope+" clipPath:first-child path").evaluateAll(ns=>ns.map(n=>n.getAttribute("d")));
  const seated=await facePaths(".sv-bay");
  assert.equal(new Set(seated).size,12);
  for(const value of ["day","dawn","sunset","night"]){
    await light.selectOption(value);
    assert.equal(await el(".sv-marquee").getAttribute("data-light"),value);
    assert.equal(await page.locator(".sv-gulls").count(),value==="night"?0:2);
  }
  assert.equal(await page.locator(".sv-bay .sv-eyelids").count(),12);
  assert.equal(new Set(await page.locator(".sv-ponder").evaluateAll(ns=>ns.map(n=>getComputedStyle(n).animationDelay))).size,12);
  await hasMotion(".sv-ferry");
  await hasMotion(".sv-fan");
  await hasMotion(".sv-fingers");
  await hasMotion(".sv-patrol");
  await click("Pause animation");
  await frozen(".team-stage");
  await click("Resume animation");

  await el(".worker-button").click();
  await frozen(".team-stage");
  await hasMotion(".worker-print .sv-fingers");
  await click("Pause preview");
  await frozen(".worker-print");
  await click("Show portrait");
  assert.deepEqual(await facePaths(".worker-print"),seated.slice(0,1));
  await page.getByLabel("Simulated pose").selectOption("Coffee break");
  await frozen(".worker-print");
  await click("Resume preview");
  await hasMotion(".worker-print .sv-hold-coffee");
  await page.keyboard.press("Escape");
  await click("Stand team");
  assert.deepEqual(await facePaths(".worker-button .agent-figure"),seated);

  // Classify only the matte connected to the outside of a sheet. Matching
  // colours INSIDE the linework (paper, cream stripes, glasses) must survive.
  const counts=await page.locator(".worker-button .agent-figure").evaluateAll(async nodes=>{
    const canvas=document.createElement("canvas");
    const size=canvas.width=canvas.height=1024;
    const ctx=canvas.getContext("2d",{willReadFrequently:true});
    const pixels=()=>ctx.getImageData(0,0,size,size).data;
    const totals=[];
    let src,background;
    for(const svg of nodes){
      const path=svg.querySelector("clipPath path");
      const url=svg.querySelector("image").getAttribute("href");
      if(src!==url){
        src=url;
        const sheet=new Image();sheet.src=src;await sheet.decode();
        ctx.drawImage(sheet,0,0);
        const rgb=pixels(),sample=ctx.getImageData(5,500,1,1).data;
        background=new Uint8Array(size*size);
        const queue=new Int32Array(size*size);
        background[0]=1;
        let start=0,end=1;
        while(start<end){
          const n=queue[start++];
          for(const q of [n-1,n+1,n-size,n+size]){
            if(q<0||q>=background.length||background[q])continue;
            if([0,1,2].every(c=>Math.abs(rgb[q*4+c]-sample[c])<=9)){
              queue[end++]=q;background[q]=1;
            }
          }
        }
        if(end<400000)throw Error("Insufficient sheet background for measurement");
      }
      ctx.clearRect(0,0,size,size);
      ctx.fill(new Path2D(path.getAttribute("d")),getComputedStyle(path).clipRule);
      const mask=pixels();
      let area=0,matte=0;
      for(let j=0;j<background.length;j++){
        if(mask[j*4+3]>128){area++;matte+=background[j];}
      }
      totals.push({area,matte});
    }
    return totals;
  });
  for(const [i,{matte,area}] of counts.entries()){
    assert.ok(matte<10,`Desk ${i+1} included ${matte} exterior pixels`);
    assert.ok(area>100000&&area<155000,`Desk ${i+1} lost its silhouette`);
  }
  await click("Open Φ World from the arcade");
  await el(".sv-lab").waitFor();
  assert.equal(await light.inputValue(),"night");
  assert.deepEqual(await facePaths(".sv-lab-floor"),seated.slice(0,10));
  assert.equal(await page.locator(".sv-lab-floor [data-actor]").count(),10);
  const buttons=page.locator(".sv-lab-floor button");
  await buttons.nth(6).focus();await page.keyboard.press("Enter");
  assert.match(await el(".sv-glass").innerText(),/Grove/);
  await click("Pause animation");
  await frozen(".trust-world");
  await page.getByLabel("Simulated days (1–15)").fill("2");
  await click("Run simulation");
  assert.equal(await page.locator(".sv-lab-floor .sv-cup").count(),10);
  await frozen(".trust-world");
  await page.getByLabel("Permission model").selectOption("permissive");
  await page.getByLabel("Simulated days (1–15)").fill("15");
  await click("Run simulation");
  assert.equal(await page.locator(".sv-lab-floor [data-actor]").count(),7);
  assert.equal(await page.locator(".sv-lab-floor [data-program]").count(),7);
  await click("Compare both policies");
  assert.equal(await page.locator(".world-compare-card").count(),2);
  await frozen(".trust-world");
  await click("Resume animation");await hasMotion(".sv-lab-floor .sv-fan");
  assert.equal(await save(),originalTown);
  await page.setViewportSize({width:360,height:760});
  await buttons.last().click();
  assert.match(await el(".sv-glass").innerText(),/Juniper/);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await click("Neighborhood");
  await frozen(".town");
  assert.equal(await el(".sv-marquee").getAttribute("data-light"),"dawn");
  await click("Play clock");await hasMotion(".sv-canopy");await hasMotion(".sv-sidewalk");
  await click("Pause clock");await frozen(".town");
  await page.emulateMedia({reducedMotion:"reduce"});
  await click("Trust Gauntlet");await frozen(".trust-world");
  await click("Directory");await frozen(".team-stage");
  assert.deepEqual(await page.evaluate(()=>window.calls),[]);
  assert.deepEqual(errors,[]);
  console.log("PASS all 12 silhouettes, light, pose preview, office movement, lab selection, synthetic outcomes, street, pause, reduced motion, no IPC or network",counts);
}finally{await browser.close();}

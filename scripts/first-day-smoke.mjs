// Exercise the production bundle with real Chromium rendering, empty example
// projects and simulated desktop transport. No model, project or live catalog.
import {chromium} from "playwright";
import {resolve,sep} from "node:path";
import assert from "node:assert/strict";

const root=resolve("dist"),url="http://127.0.0.1:8369/";
const tabs=["Directory","Signals","Coverage","Contracts","Missions","RepoNerve","Φ World","ThinkTank","Xi-Room","PhiStream"];
const browser=await chromium.launch({args:["--no-sandbox"],executablePath:process.env.OFFICE_CHROMIUM});
try{
  for(const mode of ["desktop","working","web"]){
    const page=await browser.newPage({viewport:{width:1440,height:900}});
    const problems=[];
    page.setDefaultTimeout(9000);
    page.on("pageerror",e=>problems.push(e.message));
    await page.route("**/*",async route=>{
      const u=route.request().url(),file=resolve(root,u.slice(url.length).split("?")[0]||"index.html");
      if(!u.startsWith(url)||!file.startsWith(root+sep)){
        if(mode!=="web"||!u.startsWith("https://api.github.com/"))problems.push(u);
        return route.abort();
      }
      if(u.startsWith(url+"fleet/"))return route.fulfill({status:404,body:""});
      return route.fulfill({path:file});
    });
    if(mode!=="web")await page.addInitScript(()=>{
      window.isTauri=true;window.calls=[];
      window.__TAURI_INTERNALS__={transformCallback:()=>42,invoke:async(cmd,args)=>{
        calls.push(cmd);
        if(cmd==="native_set_working_office")return args.enabled;
        if(cmd==="native_desk_inbox"&&!args.request)return {head:"f".repeat(64),count:0,tasks:[]};
        if(cmd==="native_local_models"||cmd==="dream_sessions")return [];
        throw Error(cmd);
      }};
    });
    await page.goto(url);
    const button=label=>page.locator(".side-tabs").getByRole("button",{name:label,exact:true});
    await button("Directory").waitFor();
    if(mode==="working")await page.getByRole("switch",{name:"Working Office"}).click();
    for(const [i,name] of tabs.entries()){
      const item=button(name);
      await item.press("Enter");
      await page.locator(".side-tabs button[aria-pressed=true]").filter({hasText:name}).waitFor();
      const selector=i<4?".team-stage":i===6?".sv-marquee":i===7?".tt-studio":".tc-room";
      await page.locator("main "+selector).first().waitFor();
      const art=await page.evaluate(async()=>{
        await document.fonts.ready;
        const images=[...document.querySelectorAll("main img,main image")];
        const src=new Set(images.map(n=>n.getAttribute("src")||n.getAttribute("href")).filter(Boolean));
        for(const url of src){
          const picture=new Image();
          picture.src=url;await picture.decode();
        }
        return src.size;
      });
      assert.ok(art>0,name+" has no scene assets");
      for(const width of [320,390,800,1024,1280,1440,1920,3840]){
        await page.setViewportSize({width,height:width===800?600:width===1280?720:900});
        const issues=await page.evaluate(selector=>{
          const main=document.querySelector("main"),issues=[];
          const scene=main.querySelector(selector).getBoundingClientRect();
          const frame=main.getBoundingClientRect();
          if(scene.width<=0||scene.height<=0||scene.left<frame.left-1||scene.right>frame.right+1)issues.push("scene");
          if(document.documentElement.scrollWidth>innerWidth+1||main.scrollWidth>main.clientWidth+1)issues.push("overflow");
          if([...document.querySelectorAll(".side-tabs button")].some(b=>b.scrollWidth>b.clientWidth+1||b.scrollHeight>b.clientHeight+1))issues.push("labels");
          if(innerWidth<=680&&document.querySelector(".tower-tools-toggle").getAttribute("aria-expanded")!=="false")issues.push("mobile tools");
          return issues;
        },selector);
        assert.deepEqual(issues,[],mode+" "+name+" at "+width+"px · "+issues.join(", "));
      }
    }
    await page.setViewportSize({width:390,height:844});
    await button("Directory").click();
    await page.getByRole("button",{name:"Show Directory tools"}).click();
    await page.locator("#fleet-search").waitFor();
    await page.getByRole("button",{name:"Hide Directory tools"}).click();
    const zoom=page.getByLabel("Zoom",{exact:true});
    await zoom.selectOption("125");
    assert.ok(await page.locator(".floor-scroll").evaluate(n=>n.scrollWidth>n.clientWidth));
    await zoom.selectOption("0");
    assert.ok(await page.locator(".floor-scroll").evaluate(n=>n.scrollWidth<=n.clientWidth+1));
    const expected=mode==="web"?[]:["native_local_models","dream_sessions"];
    if(mode==="working")expected.push("native_desk_inbox","native_set_working_office");
    assert.deepEqual((await page.evaluate(()=>window.calls??[])).sort(),expected.sort());
    assert.deepEqual(problems,[]);
    console.log(mode,"· 10 tabs, 8 widths, decoded art, keyboard navigation, zoom and command counts passed");
    await page.close();
  }
}finally{await browser.close()}

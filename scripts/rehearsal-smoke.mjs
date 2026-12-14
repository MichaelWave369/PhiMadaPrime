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
    window.__TAURI_INTERNALS__={transformCallback:()=>42,invoke:async(cmd,args)=>{
      calls.push(cmd);
      if(cmd==="native_set_working_office")return args.enabled;
      if(cmd==="native_desk_inbox"&&!args.request)return {head:"f".repeat(64),count:0,tasks:[]};
      throw Error(cmd);
    }};
  });
  const button=name=>page.getByRole("button",{name,exact:true});
  await page.goto(url);
  await page.getByRole("switch",{name:"Working Office"}).click();
  await page.locator(".inbox-launch").click();
  await button("Mission prep").click();
  const state=()=>page.evaluate(()=>({calls,local:{...localStorage},session:{...sessionStorage}}));
  await page.getByRole("button",{name:/2 · Compute/}).click();
  const before=await state();
  await button("Open dress rehearsal").click();
  await page.getByText(/Waiting for you to start/).waitFor();
  assert.equal(await button("Save reviewed brief").count(),0);
  await button("Run rehearsal").click();
  await page.getByText(/Simulation passed/).waitFor();
  const panel=page.locator(".rehearsal");
  assert.equal(await panel.locator("li").count(),12);
  if(process.env.SHOT){
    await page.setViewportSize({width:1400,height:1450});
    const style=await page.addStyleTag({content:".inbox-dialog{height:1150px!important;max-height:1150px!important}"});
    await panel.screenshot({path:process.env.SHOT});
    await style.evaluate(el=>el.remove());
  }
  await page.getByText("Copyable synthetic report").click();
  const raw=await page.getByLabel("Synthetic report").inputValue();
  assert.equal(JSON.parse(raw).desks.length,12);
  await button("Repeat rehearsal").click();
  await page.getByText(/Simulation passed/).waitFor();
  assert.equal(await panel.locator("textarea").inputValue(),raw);
  await page.setViewportSize({width:375,height:780});
  await page.getByText("Desk findings and peer challenges").click();
  assert.ok(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await button("Return to mission prep").click();
  assert.equal(await page.getByRole("button",{name:/2 · Compute/}).getAttribute("aria-pressed"),"true");
  await button("Open dress rehearsal").click();
  await page.getByText(/Waiting for you to start/).waitFor();
  assert.equal(await panel.locator("textarea").count(),0);
  assert.deepEqual(await state(),before);
  assert.deepEqual(failures,[]);
  console.log("PASS isolated rehearsal, replay, disposal, mobile layout, unchanged storage and no extra IPC");
}finally{await browser.close();}

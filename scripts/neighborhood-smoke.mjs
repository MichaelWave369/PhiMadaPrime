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
    window.isTauri=true;
    window.calls=[];
    window.__TAURI_INTERNALS__={transformCallback:()=>42,invoke:async cmd=>{calls.push(cmd);throw Error(cmd);}};
  });
  const button=name=>page.getByRole("button",{name,exact:true});
  const open=async()=>{
    await page.goto(url);
    await button("Φ World").click();
    await button("Neighborhood").click();
  };
  const save=()=>page.evaluate(()=>localStorage.getItem("phimada.fiction.neighborhood.v1"));
  await open();
  await button("+60 min").click();
  await page.getByLabel("Roof").selectOption("3");
  await button("+5 min").click();
  if(process.env.TOWN_SHOT)await page.locator(".town").screenshot({path:process.env.TOWN_SHOT});
  await button("Office · 0").click();
  await page.locator(".town-stop button").first().click();
  await button("Close stop").click();
  const raw=await save();
  assert.equal(JSON.parse(raw).minute,425);
  assert.deepEqual(await page.evaluate(()=>window.calls),[]);
  await open();
  assert.equal(await page.getByLabel("Roof").inputValue(),"3");
  await button("Replay day").click();
  assert.equal(await page.getByLabel("Roof").inputValue(),"0");
  await button("Play clock").click();
  await page.getByText(/06:01/).first().waitFor();
  await button("Exit replay").click();
  assert.equal(await save(),raw);
  await page.setViewportSize({width:390,height:820});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.locator(".town summary").click();
  await button("Reset neighborhood").click();
  await button("Cancel").click();
  assert.equal(await save(),raw);
  await button("Reset neighborhood").click();
  await button("Confirm reset").click();
  assert.equal(JSON.parse(await save()).minute,360);
  await page.evaluate(()=>localStorage.setItem("phimada.fiction.neighborhood.v1","broken"));
  await open();
  await page.getByText(/Temporary preview only/).waitFor();
  await button("+60 min").click();
  assert.equal(await save(),"broken");
  await button("Trust Gauntlet").click();
  assert.deepEqual(await page.evaluate(()=>window.calls),[]);
  assert.deepEqual(failures,[]);
  console.log("PASS local persistence, replay isolation, clock, reset, narrow viewport, corrupt save and no IPC");
}finally{await browser.close();}

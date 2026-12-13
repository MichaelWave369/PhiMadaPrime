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
  const raw=await save();
  await button("Director Mode").click();
  const event=page.getByLabel("Replay event"),tv=page.locator(".director");
  await page.getByLabel("Episode",{exact:true}).selectOption("1");
  await page.getByLabel("Camera",{exact:true}).selectOption("11");
  await event.selectOption("7");
  await tv.locator("q").waitFor();
  await button("Fullscreen").click();
  await button("Exit fullscreen").waitFor();
  await page.evaluate(()=>document.fonts.ready);
  await button("Play episode").click();
  await page.waitForSelector(".director[data-idle=true]");
  if(process.env.SHOT)await page.locator(".cinema").screenshot({path:process.env.SHOT});
  await page.keyboard.press("ArrowUp");
  await button("Pause episode").click();
  await button("Exit fullscreen").click();
  await button("Replay episode").click();
  assert.equal(await event.inputValue(),"0");
  await page.evaluate(()=>Object.defineProperty(window,"speechSynthesis",{value:{
    getVoices:()=>[{lang:"en-US",localService:false}],speak:()=>calls.push("remote voice")
  }}));
  await tv.getByText("Local voice").click();
  await tv.getByText("Ambience").click();
  await button("Play episode").click();
  await tv.getByText(/No local English/).waitFor();
  await page.waitForFunction(()=>document.querySelector('[aria-label="Replay event"]').value==="1",null,{timeout:9500});
  await button("Pause episode").click();
  await page.setViewportSize({width:375,height:800});
  await page.emulateMedia({reducedMotion:"reduce"});
  assert.ok(await tv.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  const download=page.waitForEvent("download");
  await button("Export episode").click();
  assert.match((await download).suggestedFilename(),/fiction-Sample/);
  await button("Trust Gauntlet").click();
  assert.equal(await save(),raw);
  await page.evaluate(()=>localStorage.setItem("phimada.fiction.neighborhood.v1","broken"));
  await button("Director Mode").click();
  await tv.getByText(/Temporary preview/).waitFor();
  assert.equal(await tv.locator('select[aria-label=Episode] option').count(),1);
  assert.equal(await save(),"broken");
  assert.deepEqual(await page.evaluate(()=>calls),[]);
  assert.deepEqual(failures,[]);
  console.log("PASS replay, fullscreen, voice fallback, advance, small screen, export and isolation");
}finally{await browser.close();}

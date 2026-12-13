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
      if(cmd==="native_desk_inbox"&&!args.request)return {head:"c".repeat(64),tasks:[
        {id:"example",worker:"Agent 01",desk:1,stage:"queued",brief:"private fixture",
          created:1,history:[{at:2,change:{kind:"replied",digest:"a".repeat(64)}}]}]};
      if(cmd==="native_job_status")return {active:null};
      if(cmd==="native_residents")return [];
      if(cmd==="native_telemetry")return {telemetry:{host:{cpu_percent:19,memory_available_bytes:1048576}}};
      throw Error("Unplanned call "+cmd);
    }};
  });
  const button=name=>page.getByRole("button",{name,exact:true});
  const worker=page.getByLabel("Map worker",{exact:true});
  const calls=()=>page.evaluate(()=>window.calls);
  const office=page.locator(".hq"),pose=page.locator(".hq-picker strong");
  await page.goto(url);
  const crt=page.locator(".crt");
  await button("▣ Tinkerer CRT · Offline").click();
  await button("Go online").click();
  await crt.locator("textarea").fill("Hello <script> no permission");
  await button("Transmit to cards").click();
  await button("Entire office").click();
  await crt.locator("textarea").fill("All hands · Bring your next idea to the Round Table.");
  await button("Transmit to cards").click();
  await crt.getByLabel("Office humor").check();
  await crt.getByText(/Fictional chatter/).waitFor();
  if(process.env.CRT_SHOT)await crt.screenshot({path:process.env.CRT_SHOT});
  await button("Go offline").click();
  await button("▣ Tinkerer CRT · Offline").click();
  await button("Living Office").click();
  await button("Desk 01 · Agent 01").press("Enter");
  await page.getByLabel("Worker name",{exact:true}).waitFor();
  await page.locator(".card-radio summary").click();
  assert.match(await page.locator(".card-radio").innerText(),/Hello <script>/);
  await page.keyboard.press("Escape");
  await button("Outdoor patio").click();
  await button("Pause walks").click();
  const snapshot=await page.locator(".hq-map").innerHTML();
  await page.waitForTimeout(210);
  assert.equal(await page.locator(".hq-map").innerHTML(),snapshot);
  await button("Resume walks").click();
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.getByText(/Reduced motion is on/).waitFor();
  assert.match(await pose.innerText(),/Fresh air/);
  for(const [i,room] of ["Conference room","Conference room","Garage","Parking lot","Lunchroom","Break room","Server room","Bathroom"].entries()){
    await worker.selectOption(String(i+1));
    await button(room).click();
  }
  await button("Worker 02 · Agent 02").click();
  await page.getByLabel("Worker name",{exact:true}).waitFor();
  await page.keyboard.press("Escape");
  assert.equal(await office.locator('[aria-label^="Worker 09"]').count(),0);
  await worker.selectOption("11");
  await button("Bathroom").click();
  await page.getByText(/Room full/).waitFor();
  await worker.selectOption("1");
  await button("Conference room").click();
  if(process.env.HQ_SHOT)await office.screenshot({path:process.env.HQ_SHOT});
  assert.deepEqual(await calls(),[]);
  await page.getByRole("switch",{name:"Working Office"}).click();
  await worker.selectOption("0");
  await office.getByRole("heading",{name:"Reply linked",exact:true}).waitFor();
  assert.equal(await office.locator(".hq-glow[data-event=replied] + title").textContent(),"Reply linked");
  assert.ok(!(await office.innerText()).includes("private fixture"));
  await page.getByRole("switch",{name:"Working Office"}).click();
  assert.equal(await page.locator(".hq-glow").count(),0);
  await button("Server room").click();
  assert.deepEqual(await calls(),["native_set_working_office","native_desk_inbox","native_set_working_office"]);
  await button("Monitor local runtime").click();
  await page.getByText(/CPU 19.0%/).waitFor();
  await button("Stop monitoring").click();
  await page.setViewportSize({width:390,height:850});
  await page.getByLabel("Zoom",{exact:true}).selectOption("150");
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await button("Conference room").click();
  await button("Open Round Table").click();
  await page.getByRole("region",{name:"Round Table",exact:true}).waitFor();
  assert.deepEqual((await calls()).slice(3),["native_job_status","native_residents","native_telemetry"]);
  await button("Directory").click();
  await page.getByLabel("Office theme").selectOption("foundry");
  await button("Living Office").click();
  await button("Worker card").click();
  await page.keyboard.press("Escape");
  await button("Back to desks").click();
  await page.locator(".foundry-view").waitFor();
  await page.reload();
  assert.equal(await office.count(),0);
  await button("Living Office").click();
  assert.match(await pose.innerText(),/At desk/);
  assert.deepEqual(await calls(),[]);
  assert.deepEqual(failures,[]);
  console.log("PASS Tinkerer CRT, transmissions, Living Office routes, seat limits, privacy, pause, reduced motion, inbox lamps, monitor consent, Round Table navigation, mobile, theme and restart.");
}finally{await browser.close();}

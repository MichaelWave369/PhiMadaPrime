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
  const cards=new Map(),calls=[];
  const tag={name:"qwen3:4b",digest:"a".repeat(64),bytes:1024};
  await page.exposeFunction("transport",(cmd,args)=>{
    calls.push(cmd);
    if(cmd==="native_set_working_office")return args.enabled;
    if(cmd==="native_desk_inbox"&&!args.request)return {head:"b".repeat(64),count:0,tasks:[]};
    if(cmd==="native_local_models")return [tag];
    if(cmd==="native_staffing_inventory")return [{...tag,compatible:true}];
    if(cmd==="dream_sessions")return [];
    if(cmd==="native_preview_first_breath"){
      const {desk,model,digest,session}=args.test;
      assert.equal(desk,2);
      assert.equal(model,tag.name);
      assert.equal(digest,tag.digest);
      return {schema:"phimada.first-breath.preview.v1",authority:"none",model,digest,session,
        free_slots:64,sample:{available:16*2**30,total:32*2**30,required:6*2**30,gpu:null,hold:null}};
    }
    if(cmd==="native_round_list")return [...cards.values()].map(({id,title,head})=>({id,title,head}));
    if(cmd==="native_round_create"){
      const card={...args,head:"c".repeat(64),rows:[]};
      cards.set(args.id,card);return card;
    }
    const card=cards.get(args?.id);
    if(cmd==="native_round_open")return card;
    if(cmd==="native_round_packet"){
      assert.equal(args.head,card.head);
      assert.deepEqual(args.refs,[]);
      card.head="d".repeat(64);
      card.rows.push({seq:1,event:{kind:"packet_prepared",sha256:card.head}});
      return {sha256:card.head};
    }
    if(cmd==="native_round_import"){
      assert.equal(args.head,card.head);
      assert.equal(args.digest,"e".repeat(64));
      card.rows.push({seq:2,event:{kind:"imported",sha256:args.digest,
        reply:{author:"Ori fixture",text:"Disagree with the denominator.",requestSha256:card.head}}});
      card.head="f".repeat(64);return card;
    }
    failures.push(cmd);throw Error(cmd);
  });
  await page.addInitScript(()=>{
    window.isTauri=true;
    window.__TAURI_INTERNALS__={transformCallback:()=>42,invoke:(cmd,args)=>window.transport(cmd,args)};
  });
  const button=name=>page.getByRole("button",{name,exact:true}).first();
  const click=name=>button(name).click();
  const enable=()=>page.getByRole("switch",{name:"Working Office"}).click();
  const staff=async()=>{
    await page.locator(".inbox-launch").click();
    await click("Auto-Assign Brain Models");await click("Preview staffing");
    await button("Apply roster").waitFor();
  };
  const storage=()=>page.evaluate(()=>({...localStorage}));
  await page.goto(url);await enable();
  const baseline=await storage();
  await staff();
  await page.getByLabel(/Provisional defaults/).check();
  await page.getByLabel("Lock desk 1",{exact:true}).check();
  assert.deepEqual(await storage(),baseline);
  await click("Apply roster");await page.getByText(/Roster saved on this PC/).waitFor();
  const after=await storage(),key="phimada.staffing.v1";
  assert.equal(JSON.parse(after[key]).current.filter(d=>d.pin).length,11);
  delete after[key];assert.deepEqual(after,baseline);
  await page.reload();await enable();
  await page.locator(".inbox-launch").click();await click("First Breath");
  const saved=await storage();
  await click("Check saved roster");
  await page.getByText(/11 \/ 12 fingerprints confirmed/).waitFor();
  await page.getByRole("heading",{name:/Desk 2 ·/}).waitFor();
  const report=JSON.parse(await page.getByLabel("Desk test report").inputValue());
  assert.equal(report.authority,"none");
  assert.equal(report.rows[0].status,"Unassigned");
  assert.equal(report.rows[1].assignment.digest,tag.digest);
  assert.ok(!calls.includes("native_preview_first_breath"));
  await click("Preview desk test");await button("Run one live test").waitFor();
  assert.ok(await button("Run one live test").isDisabled());
  assert.deepEqual(await storage(),saved);
  await page.getByRole("checkbox",{name:/I approve this single/}).check();
  await page.evaluate(key=>{
    const value=JSON.parse(localStorage.getItem(key));
    value.revision++;
    localStorage.setItem(key,JSON.stringify(value));
  },key);
  await click("Run one live test");
  await page.getByText(/Roster changed/).waitFor();
  assert.ok(!calls.includes("native_first_breath"));
  tag.digest="f".repeat(64);
  await click("Check saved roster");
  await page.getByText("Digest changed",{exact:true}).first().waitFor();
  assert.ok(await button("Preview desk test").isDisabled());
  tag.digest="a".repeat(64);
  await click("Close task inbox");await staff();
  assert.ok(await page.getByLabel("Lock desk 1",{exact:true}).isChecked());
  await click("Preview rollback");await click("Roll back roster");
  await page.getByText(/Roster saved on this PC/).waitFor();
  assert.equal(JSON.parse((await storage())[key]).current.filter(d=>d.pin).length,0);
  await click("Close task inbox");await click("ThinkTank");await click("Relay’s office");
  const floor=page.getByRole("navigation",{name:"ThinkTank floor plan"});
  assert.deepEqual(await floor.locator("button").allTextContents(),["Mikey","Relay","Ori","Astra"]);
  const visit=name=>floor.getByRole("button",{name,exact:true}).click();
  await visit("Ori");
  await page.getByText("External · not connected").waitFor();
  await page.getByLabel("Mission title").fill("Check ratio");
  await page.getByLabel("Scope and evidence").fill("Audit the denominator.");
  await click("Save brief locally");await click("Preview brief");
  assert.ok(!calls.includes("native_round_packet"));
  await click("Export brief");await page.getByText(/Saved locally. Share manually/).waitFor();
  await page.getByLabel("Separately verified reply SHA-256").fill("e".repeat(64));
  await click("Preview reply import");assert.ok(!calls.includes("native_round_import"));
  await click("Import reply");await page.getByText("Disagree with the denominator.",{exact:true}).waitFor();
  const title="[Office/Ori] Check ratio";
  for(const person of ["Astra","Relay"]){
    await visit(person);await page.getByText("No saved briefs in this view.").waitFor();
    assert.equal(await button(title).count(),0);
  }
  await page.reload();await enable();await click("ThinkTank");await click("Mikey’s office");
  await click(title);await page.getByText(/claimed author Ori fixture/).waitFor();
  await page.getByText("Reply provenance").click();
  await page.getByText(/requestSha256/).waitFor();
  assert.equal(cards.size,1);
  assert.deepEqual(failures,[]);
  console.log("PASS private roster, reload, rollback, navigation, board filters and manual handoff");
}finally{await browser.close();}

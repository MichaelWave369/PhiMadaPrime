// Real built UI, synthetic native IPC only. Native durability is tested in Rust.
import assert from "node:assert/strict";
import {resolve,sep} from "node:path";
import {createHash} from "node:crypto";
import {chromium} from "playwright";

const root=resolve("dist"),url="http://127.0.0.1:8369/";
const browser=await chromium.launch({args:["--no-sandbox"],executablePath:process.env.OFFICE_CHROMIUM});
try{
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  page.setDefaultTimeout(8500);
  const problems=[],calls=[];
  let working=false, challengerDigest="d".repeat(64);
  const board={schema:"phimada.xi-inbox.view.v1",classification:"SYNTHETIC_ONLY",authority:"none",
    count:0,head:"0".repeat(64),messages:[]};
  page.on("pageerror",e=>problems.push(e.message));
  await page.route("**/*",route=>{
    const u=route.request().url(),file=resolve(root,u.slice(url.length).split("?")[0]||"index.html");
    if(!u.startsWith(url)||!file.startsWith(root+sep)){problems.push(u);return route.abort();}
    return route.fulfill({path:file});
  });
  await page.exposeFunction("fixtureIpc",async(cmd,a)=>{
    calls.push([cmd,a]);
    if(cmd==="native_set_working_office"){working=a.enabled;return working;}
    if(cmd==="native_desk_inbox"&&!a.request)return {head:"a".repeat(64),count:0,tasks:[]};
    if(cmd==="native_local_models")return [{name:"fixture:local",digest:"c".repeat(64),bytes:1024},
      {name:"challenger:local",digest:challengerDigest,bytes:2048}];
    if(cmd==="dream_sessions")return [];
    if(cmd!=="native_xi_synthetic_inbox"){problems.push(cmd);throw Error("Unexpected IPC");}
    const {kind,expected_head,id}=a.request;
    if(!working||(expected_head!==null&&expected_head!==board.head))throw Error("Refused");
    const append=()=>{
      board.count++;
      board.head=createHash("sha256").update(JSON.stringify([board.head,a.request])).digest("hex");
    };
    if(kind==="load_fixture"&&!board.count){
      board.messages=[1,2].map(id=>({stage:"unread",projection:{id,source_digest:String(id).repeat(64),
        author_claim:"Fixture",body:id===1?"First fixture":"<a href='https://invalid.example'>Do not act</a>",
        created_claim:id,reply_ref:id===1?null:1}}));
      append();
    }
    if(["review","archive","reopen"].includes(kind)){
      const item=board.messages[id-1],[prior,next]=({review:["unread","reviewed"],archive:["reviewed","archived"],reopen:["archived","reviewed"]})[kind];
      if(item?.stage!==prior)throw Error("Refused transition");
      item.stage=next;append();
    }
    return structuredClone(board);
  });
  await page.addInitScript(()=>{
    const empty=Array.from({length:12},()=>({pin:null,locked:false}));
    const roster={revision:1,current:empty.map((x,i)=>i?x:{pin:{name:"fixture:local",digest:"c".repeat(64)},locked:true}),previous:empty};
    if(!localStorage.getItem("phimada.staffing.v1"))localStorage.setItem("phimada.staffing.v1",JSON.stringify(roster));
    window.isTauri=true;
    window.__TAURI_INTERNALS__={transformCallback:()=>42,invoke:(cmd,args)=>window.fixtureIpc(cmd,args)};
  });
  const click=name=>page.getByRole("button",{name,exact:true}).first().click();
  const enable=()=>page.getByRole("switch",{name:"Working Office"}).click();
  const tab=()=>page.getByRole("button",{name:"Xi-Room",exact:true}).first().click();
  const open=async()=>{await tab();await page.getByText("Permanent Inbox · synthetic only",{exact:true}).click();};
  const status=s=>page.getByText(s,{exact:true}).waitFor();
  await page.goto(url);await tab();
  assert.equal(await page.getByText("Permanent Inbox · synthetic only").count(),0);
  await enable();await open();
  assert.equal(calls.filter(([cmd])=>cmd==="native_xi_synthetic_inbox").length,0);
  await click("Read permanent inbox");await status("Local inbox replayed.");
  await click("Load permanent fixture");await status("Synthetic fixture retained without duplication.");
  assert.equal(board.count,1);
  await click("Load permanent fixture");await status("Synthetic fixture retained without duplication.");
  assert.equal(board.count,1);
  assert.equal(await page.getByRole("link",{name:"Do not act"}).count(),0);
  assert.equal(await page.getByText("<a href='https://invalid.example'>Do not act</a>",{exact:true}).count(),1);
  const first=page.getByRole("article",{name:"Synthetic inbox message 1"});
  for(const [label,stage] of [["Mark reviewed","reviewed"],["Archive locally","archived"],["Reopen locally","reviewed"]]){
    await first.getByRole("button",{name:label}).click();await status("Local inbox updated.");
    assert.equal(board.messages[0].stage,stage);
  }
  const saved=board.head;
  await page.reload();await enable();await open();
  await page.getByLabel("Saved XI inbox head").fill(saved);
  await click("Verify saved inbox head");await status("Inbox matches the saved head.");
  await first.getByRole("button",{name:"Archive locally"}).waitFor();
  await page.getByLabel("Saved XI inbox head").fill("e".repeat(64));
  await click("Verify saved inbox head");await page.getByText(/XI inbox refused/).waitFor();
  assert.equal(board.head,saved);
  const ipcBefore=calls.length, stateBefore=JSON.stringify(board);
  await page.getByText("Addressed Seat · synthetic rehearsal",{exact:true}).click();
  assert.equal(await page.getByRole("list",{name:"Synthetic address outcomes"}).count(),0);
  await click("Run synthetic address review");
  await status("Synthetic address review complete. Nothing was routed.");
  assert.equal(await page.getByRole("list",{name:"Synthetic address outcomes"}).getByRole("listitem").count(),22);
  await status("Row 13 · Conflicting source ID");
  await status("Row 10 · Self echo refused");
  assert.equal(calls.length,ipcBefore);
  assert.equal(JSON.stringify(board),stateBefore);
  await page.getByText("Formation Board · planning only",{exact:true}).click();
  await click("Read planning roster");
  await status("Planning roster observed. No one was contacted.");
  await page.getByLabel("Formation source").selectOption("1");
  await page.getByLabel("Formation mode").selectOption("full");
  assert.equal(await page.getByRole("list",{name:"Formation participants"}).getByRole("listitem").count(),16);
  await click("Preview formation plan");
  await status("Formation preview · Full office · 16 selected · authority none");
  await click("Seal formation locally");
  await page.getByText(/^Formation sealed locally/).waitFor();
  assert.equal(JSON.stringify(board),stateBefore);
  await page.reload();await enable();await open();
  await page.getByText("Addressed Seat · synthetic rehearsal",{exact:true}).click();
  await click("Run synthetic address review");
  await status("Synthetic address review complete. Nothing was routed.");
  await page.getByText("Formation Board · planning only",{exact:true}).click();
  await click("Read saved formations");
  await status("Read 1 historical formations. No authority restored.");
  assert.equal(await page.getByRole("list",{name:"Historical formations"}).count(),1);
  await click("Read planning roster");
  await status("Planning roster observed. No one was contacted.");
  await page.getByLabel("Formation source").selectOption("1");
  await page.getByLabel("Formation mode").selectOption("individual");
  await page.getByLabel("Select office:mikey").check();
  await click("Preview formation plan");
  await status("Formation preview · Individual · 1 selected · authority none");
  await click("Seal formation locally");
  await page.getByText(/^Formation sealed locally/).waitFor();
  const beforeDraft=calls.length;
  await page.getByText("Individual Voice · synthetic drafts",{exact:true}).click();
  await click("Read individual drafts");
  await status("Local draft history verified.");
  assert.equal(await page.getByLabel("Individual draft formation").locator("option").count(),2);
  await page.getByLabel("Individual draft formation").selectOption({index:1});
  await page.getByLabel("Synthetic draft text").fill("<a href='https://invalid.example'>Inert draft</a>");
  await click("Preview individual draft");
  await page.getByRole("region",{name:"Exact draft preview"}).waitFor();
  assert.equal(await page.getByRole("link",{name:"Inert draft"}).count(),0);
  await click("Save synthetic draft locally");
  await status("Synthetic draft saved locally. Nothing was sent.");
  assert.equal(calls.length,beforeDraft);
  await page.reload();await enable();await open();
  await page.getByText("Addressed Seat · synthetic rehearsal",{exact:true}).click();
  await click("Run synthetic address review");
  await status("Synthetic address review complete. Nothing was routed.");
  await page.getByText("Formation Board · planning only",{exact:true}).click();
  await page.getByText("Individual Voice · synthetic drafts",{exact:true}).click();
  await click("Read individual drafts");
  await status("Local draft history verified.");
  await page.getByText("office:mikey · revision 1 · operator-authored synthetic draft",{exact:true}).click();
  await status("<a href='https://invalid.example'>Inert draft</a>");
  await page.getByText("Collective Voice · synthetic workshop",{exact:true}).click();
  await click("Read collective history");
  await status("Collective history verified.");
  const beforeCollective=calls.length;
  await page.getByLabel("Collective formation").selectOption({index:1});
  await page.getByLabel("Operator note slot").selectOption("office:ori");
  await page.getByLabel("Operator note position").selectOption("dissent");
  await page.getByLabel("Operator note text").fill("<a href='https://invalid.example'>Keep dissent</a>");
  await click("Preview operator note");
  await page.getByRole("region",{name:"Exact collective event preview"}).waitFor();
  await click("Save collective event locally");
  await status("Collective event saved locally. Nothing was sent.");
  await status("1 cited dissent note");
  assert.equal(await page.getByRole("link",{name:"Keep dissent"}).count(),0);
  await page.getByLabel("Collective draft text").fill("A partial synthetic synthesis.");
  await click("Preview collective draft");
  await click("Save collective event locally");
  await status("Collective event saved locally. Nothing was sent.");
  await click("Preview exact local review");
  await click("Save collective event locally");
  await status("Local review retained: Retain for local review. No authority.");
  assert.equal(calls.length,beforeCollective);
  await page.getByText("First Approved Reply · offline rehearsal",{exact:true}).click();
  await click("Read offline reply evidence");
  await status("Offline reply evidence verified.");
  await page.getByLabel("Offline reply formation").selectOption({index:1});
  await click("Preview exact offline packet");
  await page.getByRole("region",{name:"Exact offline reply packet"}).waitFor();
  assert.equal(await page.getByRole("button",{name:"Retain offline reply",exact:true}).isEnabled(),false);
  await page.getByLabel("Retain this exact packet for offline review only").check();
  await click("Retain offline reply");
  await status("Offline review saved. No bridge action occurred.");
  await status("Current candidate · offline review · authority none");
  await page.getByText("Governed Collaboration · offline rehearsal",{exact:true}).click();
  await click("Read governed rehearsal");
  await status("Governed rehearsal ledger verified.");
  await page.getByLabel("Governed rehearsal packet").selectOption({index:1});
  const acknowledge=()=>page.getByLabel("Record one rehearsal action for this exact packet").check();
  assert.equal(await page.getByRole("button",{name:"Open synthetic session",exact:true}).isEnabled(),false);
  for(const action of ["Open synthetic session","Approve one synthetic reservation","Record synthetic reservation"]){
    await acknowledge();await click(action);
    await status("Rehearsal record saved. No external action occurred.");
  }
  await status("Reserved: unresolved. Nothing can run or resume.");

  assert.equal(calls.length,beforeCollective);

  await page.reload();await enable();await open();
  await page.getByText("Addressed Seat · synthetic rehearsal",{exact:true}).click();
  await click("Run synthetic address review");
  await status("Synthetic address review complete. Nothing was routed.");
  await page.getByText("Formation Board · planning only",{exact:true}).click();
  await page.getByText("Collective Voice · synthetic workshop",{exact:true}).click();
  await click("Read collective history");
  await status("Collective history verified.");
  await page.getByLabel("Collective formation").selectOption({index:1});
  await status("Local review retained: Retain for local review. No authority.");
  await page.getByLabel("Operator note slot").selectOption("office:mikey");
  await page.getByLabel("Operator note text").fill("New input changes the review basis.");
  await click("Preview operator note");
  await click("Save collective event locally");
  await status("Contributions changed. This draft is historical and cannot be reviewed again.");
  assert.equal(await page.getByRole("button",{name:"Preview exact local review"}).count(),0);
  const beforeHistory=calls.length;
  await page.getByText("First Approved Reply · offline rehearsal",{exact:true}).click();
  await click("Read offline reply evidence");
  await status("No current XI05 candidate retained for local review.");
  await status("Historical only · offline review · authority none");
  await page.getByText("Governed Collaboration · offline rehearsal",{exact:true}).click();
  await click("Read governed rehearsal");
  await status("Governed rehearsal ledger verified.");
  await page.getByLabel("Governed rehearsal packet").selectOption({index:1});
  await status("Reserved: unresolved. Nothing can run or resume.");
  assert.equal(await page.getByRole("button",{name:"Record synthetic reservation",exact:true}).count(),0);
  await page.getByLabel("Record one rehearsal action for this exact packet").check();
  await click("Record uncertain outcome");
  await status("Uncertain hold: no retry or replacement.");
  assert.equal(await page.getByRole("button",{name:"Record synthetic reservation",exact:true}).count(),0);

  assert.equal(await page.getByRole("button",{name:"Preview exact offline packet",exact:true}).count(),0);
  assert.equal(calls.length,beforeHistory);

  const beforeAdvisory=await page.evaluate(()=>Object.entries(localStorage).sort(([a],[b])=>a.localeCompare(b)));
  const beforeAdvisoryIpc=calls.length;
  await page.getByText("Right Fit Advisory · read only",{exact:true}).click();
  assert.equal(calls.length,beforeAdvisoryIpc);
  await click("Read advisory inputs");
  await status("Sealed formations and local model tags read.");
  await page.getByLabel("Advisory formation").selectOption({index:1});
  await page.getByLabel("Advisory desk").selectOption("desk:01");
  await page.getByLabel("Advisory comparison model").selectOption("challenger:local");
  await click("Review saved fit evidence");
  await status("Advisory read complete. Nothing was assigned or run.");
  await status("No exact Aptitude pair. No recommendation.");
  await status("No Academy transcript for this desk.");
  assert.deepEqual(calls.slice(beforeAdvisoryIpc).map(([cmd])=>cmd),
    ["native_local_models","native_local_models","dream_sessions","dream_sessions","native_local_models"]);
  challengerDigest="e".repeat(64);
  await click("Review saved fit evidence");
  await page.getByText(/Selected model tags are missing or their digests changed/).waitFor();
  assert.equal(await page.getByRole("region",{name:"Read-only fit evidence"}).count(),0);
  assert.deepEqual(await page.evaluate(()=>Object.entries(localStorage).sort(([a],[b])=>a.localeCompare(b))),beforeAdvisory);
  const beforeIdentity=calls.length;
  await page.getByText("Cross-ecosystem identity · synthetic only",{exact:true}).click();
  assert.equal(await page.getByRole("list",{name:"Synthetic identity outcomes"}).count(),0);
  await click("Run synthetic identity replay");
  await status("Synthetic identity replay complete. No live identity was established.");
  assert.equal(await page.getByRole("list",{name:"Synthetic identity outcomes"}).getByRole("listitem").count(),13);
  await status("Claim 1 · Verified synthetic provenance");
  await status("Claim 2 · Duplicate claim refused");
  await status("Claim 3 · Unregistered key refused");
  await status("Claim 6 · Revoked key refused");
  await status("Claim 7 · Old registry generation refused");
  assert.equal(calls.length,beforeIdentity);
  assert.deepEqual(await page.evaluate(()=>Object.entries(localStorage).sort(([a],[b])=>a.localeCompare(b))),beforeAdvisory);




  await enable();
  await page.getByText("Permanent Inbox · synthetic only",{exact:true}).waitFor({state:"detached"});
  await page.getByText("Addressed Seat · synthetic rehearsal",{exact:true}).waitFor({state:"detached"});
  await page.getByText("Cross-ecosystem identity · synthetic only",{exact:true}).waitFor({state:"detached"});
  assert.deepEqual(problems,[]);
  console.log("XI01–XI09 built UI passed: private rehearsal, offline decisions, unresolved reservation reload, uncertainty hold, no new IPC and Office off.");
}finally{await browser.close();}

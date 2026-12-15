// An isolated browser test, not a Windows WebView or hardware acceptance claim.
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFile,stat} from "node:fs/promises";
import {resolve,extname,sep} from "node:path";
import {chromium} from "playwright";

const root=resolve("dist");
await stat(resolve(root,"index.html"));
const types={".html":"text/html",".js":"application/javascript",".css":"text/css",".json":"application/json",".svg":"image/svg+xml",".jpg":"image/jpeg"};
const server=createServer(async(req,res)=>{
  try{
    const uri=new URL(req.url,"http://127.0.0.1");
    const file=resolve(root,"."+decodeURIComponent(uri.pathname==="/"?"/index.html":uri.pathname));
    if(!file.startsWith(root+sep))throw Error("refused");
    const fileBytes=await readFile(file);
    res.writeHead(200,{"content-type":types[extname(file)]||"application/octet-stream"});
    res.end(fileBytes);
  }catch{res.writeHead(404);res.end();}
});
await new Promise(ok=>server.listen(0,"127.0.0.1",ok));
const url=`http://127.0.0.1:${server.address().port}/`;
let browser;
try{
  browser=await chromium.launch({args:["--no-sandbox"],...(process.env.OFFICE_CHROMIUM?{executablePath:process.env.OFFICE_CHROMIUM}:{})});
  async function page(){
    const p=await browser.newPage({viewport:{width:1440,height:900}});
    await p.route("**/*",r=>r.request().url().startsWith(url)?r.continue():r.abort());
    const errors=[];
    p.on("pageerror",e=>errors.push(String(e)));
    return [p,errors];
  }
  async function assertRoomLabelsFit(page, widths){
    const rooms=page.getByRole("navigation",{name:"ThinkTank rooms",exact:true});
    for(const width of widths){
      await page.setViewportSize({width,height:900});
      const layout=await rooms.evaluate(nav=>{
        const frame=nav.getBoundingClientRect();
        const buttons=[...nav.querySelectorAll("button")];
        const clipped=buttons.filter(button=>{
          const box=button.getBoundingClientRect();
          const range=document.createRange();
          range.selectNodeContents(button);
          const label=range.getBoundingClientRect();
          return box.left<frame.left-1 || box.right>frame.right+1 ||
            label.left<box.left-1 || label.right>box.right+1 ||
            label.top<box.top-1 || label.bottom>box.bottom+1;
        }).map(button=>button.textContent.trim());
        return {clipped,rows:new Set(buttons.map(button=>button.offsetTop)).size,
          overflow:nav.scrollWidth-nav.clientWidth};
      });
      assert.deepEqual(layout.clipped,[],`Room labels clipped at ${width}px`);
      assert.ok(layout.overflow<=1,`Room navigation scrolls sideways at ${width}px`);
      assert.ok(layout.rows>1,`Rooms should wrap onto more than one row at ${width}px`);
    }
    await page.setViewportSize({width:1440,height:900});
  }
  async function inspectTeam(p){
    const stage=p.locator(".team-stage");
    await stage.locator(".floor-art").evaluate(img=>img.decode());
    const desks=stage.locator(".worker-button .sv-bay");
    assert.equal(await desks.count(),12);
    const art=await desks.evaluateAll(nodes=>nodes.map(svg=>[
      svg.querySelector("[data-actor]").dataset.actor,svg.querySelector("image").getAttribute("href")
    ]));
    await p.getByRole("button",{name:"Stand team",exact:true}).click();
    const figures=stage.locator(".worker-button svg");
    assert.equal(await figures.count(),12);
    const portraits=await figures.evaluateAll(async nodes=>Promise.all(nodes.map(async svg=>{
      const sheet=svg.querySelector("image").getAttribute("href");
      const img=new Image();img.src=sheet;await img.decode();
      return {sheet,size:img.naturalWidth,box:svg.getAttribute("viewBox")};
    })));
    assert.equal(new Set(portraits.map(x=>x.box)).size,12);
    const sheets=[...new Set(portraits.map(x=>x.sheet))];
    assert.equal(sheets.length,4);
    for(const [i,x] of portraits.entries()){
      assert.equal(x.sheet,sheets[Math.floor(i/3)]);
      assert.equal(x.size,1024);
      assert.deepEqual(art[i],[String(i+1),x.sheet]);
    }
    for(const width of [1464,1080,800,390]){
      await p.setViewportSize({width,height:900});
      const fit=await stage.evaluate(el=>{
        const rect=el.getBoundingClientRect();
        const buttons=[...el.querySelectorAll(".worker-button")];
        return {ratio:rect.width/rect.height,rows:new Set(buttons.map(b=>b.getBoundingClientRect().top)).size,
          overflow:document.documentElement.scrollWidth>innerWidth,
          positions:buttons.map(b=>{
            const box=b.getBoundingClientRect();
            return [(box.left+box.width/2-rect.left)*1152/rect.width,(box.bottom-rect.top)*864/rect.height];
          })};
      });
      assert.ok(Math.abs(fit.ratio-4/3)<.001);
      assert.equal(fit.rows,2);
      assert.equal(fit.overflow,false);
      for(const [idx,[x,y]] of fit.positions.entries()){
        assert.ok(Math.abs(x-(182+182*(idx%6)))<5&&Math.abs(y-(idx<6?407:792))<4,"Misaligned desk "+(idx+1));
      }
    }
    await p.setViewportSize({width:1440,height:900});
  }
  const [publicPage,publicErrors]=await page();
  await publicPage.goto(url);
  await inspectTeam(publicPage);
  await publicPage.locator(".worker-button").last().click();
  assert.equal(await publicPage.getByRole("dialog").getByRole("textbox").count(),0);
  await publicPage.keyboard.press("Escape");
  await publicPage.getByRole("button",{name:"ThinkTank",exact:true}).first().click();
  assert.equal(await publicPage.getByRole("button",{name:"Dream Desk"}).count(),0);
  assert.equal(await publicPage.getByRole("button",{name:"Model Registry"}).count(),0);
  assert.equal(await publicPage.getByRole("button",{name:"Model Foundry"}).count(),0);
  assert.equal(await publicPage.getByRole("button",{name:"Monday Local",exact:true}).count(),0);
  assert.equal(await publicPage.getByRole("button",{name:"Personality Lab",exact:true}).count(),0);
  const offices=["Mikey’s office","Relay’s office","Ori’s office","Astra’s office"];
  for(const name of ["ΦEpisteme","Project review","Cognitive Foundry",...offices]){
    assert.equal(await publicPage.getByRole("button",{name,exact:true}).count(),0);
  }
  assert.equal(await publicPage.getByRole("switch",{name:"Working Office"}).count(),0);
  await assertRoomLabelsFit(publicPage,[900,600]);
  assert.deepEqual(publicErrors,[]);
  const [native,errors]=await page();
  await native.addInitScript(()=>{
    globalThis.isTauri=true;
    globalThis.officeCalls=[];
    let pending=null,working=false,selection=0,mission=null,confirmed=false;
    let check=null,decline=true;
    const raw="## Synthetic plan\n\n|Task|Evidence|\n|---|---|\n|A|B|\n\n" + String.fromCharCode(96).repeat(3) +
      "\nexample()\n" + String.fromCharCode(96).repeat(3) + "\n<img src='https://bad.invalid/' alt='unsafe preview'>";
    const saved={role:"brainc",model:"synthetic:1",response:raw,completion:"STOP_REPORTED",
      runtime:{mode:"gpu_preferred",requested_context_tokens:8192,request_wall_ms:120,provider_timing_ns:{load_duration:1200},
      generation_tokens_per_second:15,provider_reported_residency:{size_vram:0}}};
    const row={id:"gguf:test",name:"Test weights.gguf",sha256:"42".repeat(32),capabilities:[],
      backend:"none",format:"GGUF v3",availability:"inventory_only_no_verified_backend"};
    const registry=rows=>({generation:Number(rows.length!==0),storage_status:"ok",
      ollama_status:"unavailable_or_refused",foundry_status:"pinned_not_observed",models:rows});
    globalThis.__TAURI_INTERNALS__={transformCallback:()=>42,invoke:(cmd,args)=>{
      officeCalls.push({cmd,args});
      switch(cmd){
        case "native_set_working_office":working=args.enabled;return Promise.resolve(working);
        case "native_desk_inbox":{
          if(!working)return Promise.reject("Working Office is off");
          const board=JSON.parse(sessionStorage.getItem("tasks")||"null")??{tasks:[],head:"0".repeat(64),count:0};
          if(!args.request)return Promise.resolve(board);
          const {id,head,action}=args.request;
          if(head!==board.head)return Promise.reject("Refresh task inbox.");
          const row=board.tasks.find(t=>t.id===id);
          const at=Date.now();
          if(action.kind==="assign"&&!row)board.tasks.push({...action,id,created:at,stage:"queued",history:[]});
          else if(action.kind==="move"&&row){
            row.stage=action.stage;row.history.push({at,change:{kind:"moved",stage:action.stage}});
          }else if(action.kind==="convene"&&row){
            row.history.push({at,change:{kind:"convened",genesis:"a".repeat(64),objective:action.objective}});
          }else return Promise.reject("Unexpected test action.");
          board.head=(++board.count).toString(16).padStart(64,"0");
          sessionStorage.setItem("tasks",JSON.stringify(board));return Promise.resolve(board);
        }
        case "native_round_open":{
          const t=JSON.parse(sessionStorage.getItem("tasks")).tasks.find(t=>t.id===args.id);
          const objective=t.history.find(e=>e.change.kind==="convened").change.objective;
          return Promise.resolve({id:t.id,title:"Desk 08 · task "+t.id.slice(0,8),objective,head:"a".repeat(64),
            rows:[{seq:1,head:"a".repeat(64),event:{kind:"created",objective}}],remaining:12,people:[]});
        }
        case "native_prepare_worktree":{
          const q=args.proposal;
          if(!working||q.selectionId!==String(selection))return Promise.reject("Expired");
          check={digest:"3".repeat(64),manifest:{...q,desk:8,repo:"MichaelWave369/Example",schema:"phimada.first-worktree.v1",
            policy:"one_file_private_copy_no_execution",approval:"operator_checkbox_and_native_confirmation",
            outputRoot:"worktrees-v1",maxFiles:1,maxFileBytes:65536,maxRuns:32,budgetMs:5000,expiresMs:Date.now()+600000,
            network:false,credentials:false,shell:false,checkoutWrite:false,projectTests:false}};
          return Promise.resolve(check);
        }
        case "native_run_worktree":{
          const plan=check;check=null;
          if(!working||plan?.digest!==args.digest)return Promise.reject("Expired");
          if(decline){decline=false;return Promise.resolve(null);}
          const row={...plan,state:"verified",report:{manifestSha:plan.digest,approvedMs:Date.now(),gitHead:"6".repeat(64),authority:"none",
            outcome:"improved",before:{required:false,forbiddenAbsent:false,jsonObject:null},
            after:{required:true,forbiddenAbsent:true,jsonObject:null}}};
          sessionStorage.setItem("worktrees",JSON.stringify([row]));
          return Promise.resolve(row);
        }
        case "native_worktree_history":return Promise.resolve(JSON.parse(sessionStorage.getItem("worktrees")||"[]"));
        case "native_create_document":{
          if(!working||args.approval.selectionId!==String(selection)||args.approval.ledgerHead!==mission.head)
            return Promise.reject("Stale confirmation");
          if(!confirmed){confirmed=true;return Promise.resolve(null);}
          return Promise.resolve({schema:"phimada.operator-create-receipt.v1",readback:true,authority:"none",
            sha256:args.approval.artifactSha,path:mission.manifest.path,bytes:mission.artifact.length});
        }
        case "native_project_snapshot":return Promise.resolve({selectionId:working?String(++selection):null,authority:"none",network:false,checkout_write:false,
          name:"Example",head:"e".repeat(40),skipped:[],files:[{name:"README.md",text:"First line\nA blue test notebook.",sha256:"0a64567eb26c1a752680055d65fbc9c55f5ff552ea53d2af3fc7ea28062e8d5e"}]});
        case "native_workforce_list":return Promise.resolve(mission?[mission]:[]);
        case "native_workforce_propose":{
          mission={id:"a".repeat(64),manifestSha:"a".repeat(64),state:"PROPOSED",expired:false,
            head:"1".repeat(64),events:[],manifest:{...args,source_sha:args.sourceSha}};
          return Promise.resolve(mission);
        }
        case "native_workforce_action":{
          if(args.action==="scope")mission={...mission,state:"SCOPED",head:"2".repeat(64)};
          else if(args.action==="authorize"&&args.manifestSha===mission.id)mission={...mission,
            state:"REVIEW_READY",head:"3".repeat(64),artifact:"# "+mission.manifest.title+"\n\n"+mission.manifest.body+"\n"};
          else return Promise.reject("Unexpected action");
          return Promise.resolve(mission);
        }
        case "native_registry":return Promise.resolve(registry([]));
        case "native_job_status":return Promise.resolve({active:null,last_receipt:null});
        case "native_pick_gguf":return Promise.resolve(registry([row]));
        case "native_local_models":return Promise.resolve([{name:"synthetic:1",digest:"b".repeat(64),bytes:1024}]);
        case "native_models":return Promise.resolve(["synthetic:1"]);
        case "native_monday_status":return Promise.resolve({schema:"phimada.monday.status.v1",models:["synthetic:1"],ready:true});
        case "native_monday_specialists":return Promise.resolve([{specialist:"scientist",intent_schema:"phiscientist.question.v1",brief_fields:["schema"]}]);
        case "native_monday_clear_candidate":return Promise.resolve();
        case "native_monday_chat":return Promise.resolve({
          result:{answer:args.input.text.startsWith("Review the following")?"Mock review: inert proposal read.":'{"specialist":"scientist","brief":{"schema":"phiscientist.question.v1"}}',notes:[]},
          job_receipt:{schema:"phimada.admission.receipt.v1",job_id:args.jobId,outcome:"succeeded"}});
        case "native_monday_stage":return Promise.resolve({id:"a".repeat(64),specialist:"scientist",authority:"none"});
        case "native_monday_approve":return Promise.resolve({result:{specialist:"scientist",authority:"none",proposal:{synthetic:true}},
          job_receipt:{schema:"phimada.admission.receipt.v1",job_id:args.jobId,outcome:"succeeded"}});
        case "native_mpfb_blind":return Promise.resolve({cards:[],next_after:null});
        case "dream_sessions":return Promise.resolve(JSON.parse(sessionStorage.getItem("dream-fixture")||"[]"));
        case "dream_recover":return Promise.resolve({
          start:{data:{request:{role:"brainc",model:"synthetic:1",output_tokens:4096,idea:"Fixture completed",mode:"gpu_preferred",session_id:"abcdef00-0000-4000-8000-000000000007"}}},
          finish:{data:{proposal:saved,admission:{schema:"phimada.admission.receipt.v1",job_id:args.jobId,outcome:"succeeded"}}}});
        case "dream_export":return Promise.resolve("a".repeat(64));
        case "dream_stage_review":return Promise.resolve({id:args.jobId});
        case "native_plan":{
          if(args.idea==="Fixture completed"){
            sessionStorage.setItem("dream-fixture",JSON.stringify([{job_id:args.jobId,role:"brainc",model:"synthetic:1",
               session_id:args.sessionId,requested_unix_ms:1710000000000,outcome:"succeeded"}]));
            return Promise.resolve({result:saved,job_receipt:{schema:"phimada.admission.receipt.v1",job_id:args.jobId,outcome:"succeeded"}});
          }
          args.onText.onmessage("Pending reply");return new Promise(ok=>{pending={ok,id:args.jobId};});
        }
        case "native_job_cancel":{
          if(!pending||pending.id!==args.jobId)return Promise.reject("Invalid cancel ID");
          const job_id=pending.id,ok=pending.ok;
          pending=null;
          setTimeout(()=>ok({result:null,job_receipt:{schema:"phimada.admission.receipt.v1",job_id,
            outcome:"canceled_provider_unconfirmed",worker_effect:"provider_unconfirmed"}}),100);
          return Promise.resolve({active:{job_id,cancel_requested:true}});
        }
        default:return Promise.reject("Unplanned mock IPC: "+cmd);
      }
    }};
  });
  const external=[];
  native.on("request",r=>{if(!r.url().startsWith(url))external.push(r.url());});
  await native.goto(url);
  await native.getByRole("region",{name:"Virtual fleet office, floor 1"}).waitFor();
  assert.equal(await native.locator(".worker-button").count(),12);
  assert.equal(await native.evaluate(()=>officeCalls.length),0);
  assert.deepEqual(external,[]);
  assert.equal(await native.evaluate(()=>officeCalls.filter(x=>x.cmd==="native_plan").length),0);
  await inspectTeam(native);
  const workers=native.locator(".worker-button");
  const computers=native.locator("button.desk-slot");
  assert.equal(await computers.count(),12);
  for(let i=0;i<12;i++){
    await workers.nth(i).focus();
    await workers.nth(i).press("Enter");
    const card=native.getByRole("dialog",{name:"Agent "+String(i+1).padStart(2,"0"),exact:true});
    await card.waitFor();
    assert.equal(await card.getByLabel("Local brief").count(),0);
    assert.equal(await card.locator("svg").getAttribute("viewBox"),await workers.nth(i).locator("svg").getAttribute("viewBox"));
    await native.keyboard.press("Escape");
    await card.waitFor({state:"detached"});
    assert.ok(await workers.nth(i).evaluate(el=>document.activeElement===el));
    await computers.nth(i).click();
    await native.getByRole("dialog",{name:/Repository inspector/}).waitFor();
    await native.keyboard.press("Escape");
    await native.getByRole("dialog").waitFor({state:"detached"});
    assert.ok(await computers.nth(i).evaluate(el=>document.activeElement===el));
  }
  await native.getByRole("button",{name:"Projects",exact:true}).click();
  assert.equal(await native.locator(".worker-label:visible").count(),0);
  await native.getByRole("button",{name:"Workers",exact:true}).click();
  await workers.nth(7).click();
  await native.getByLabel("Worker name").fill("Local eight");
  await native.getByLabel("ThinkTank role").selectOption("vessie");
  await native.getByRole("button",{name:"Save worker profile"}).click();
  await native.getByRole("button",{name:"Close worker card"}).click();
  const search=native.locator("#fleet-search");
  await search.fill("unmatched-000");
  assert.equal(await computers.count(),0);
  assert.equal(await workers.count(),12);
  assert.ok(await workers.nth(7).getAttribute("aria-label").then(s=>s.includes("Local eight")));
  const theme=native.getByLabel("Office theme");
  const personnel=native.getByRole("button",{name:"Personnel · 12"});
  const members=native.locator(".citizens button");
  await personnel.click();
  assert.equal(await members.count(),12);
  assert.match(await members.nth(7).innerText(),/Blackout/);
  assert.deepEqual(await members.evaluateAll(nodes=>nodes.map(n=>n.dataset.citizen)),
    await workers.evaluateAll(nodes=>nodes.map(n=>n.dataset.citizen)));
  await members.nth(7).click();
  await native.getByLabel("Simulated pose").selectOption("Reading");
  await native.keyboard.press("Escape");
  assert.equal(await workers.nth(7).getAttribute("data-pose"),"Reading");
  await search.fill("");
  if(process.env.PERSONNEL_SHOT)await native.locator(".citizens").screenshot({path:process.env.PERSONNEL_SHOT});
  await personnel.click();
  await theme.selectOption("foundry");
  assert.equal(await native.locator(".foundry-view .desk-scene").count(),12);
  await native.emulateMedia({reducedMotion:"reduce"});
  assert.equal(await native.locator(".desk-avatar").first().evaluate(e=>getComputedStyle(e).animationName),"none");
  if(process.env.FOUNDRY_SHOT)await native.locator(".team-office").screenshot({path:process.env.FOUNDRY_SHOT});
  await native.setViewportSize({width:390,height:850});
  await native.getByLabel("Zoom",{exact:true}).selectOption("150");
  assert.ok(await native.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await computers.last().click();
  await native.getByRole("dialog",{name:/Repository inspector/}).waitFor();
  await native.keyboard.press("Escape");
  await native.setViewportSize({width:1440,height:900});
  await native.reload();
  await native.locator(".foundry-view").waitFor();
  assert.equal(await theme.inputValue(),"foundry");
  await personnel.click();
  await members.nth(7).click();
  assert.equal(await native.getByLabel("Worker name").inputValue(),"Local eight");
  assert.equal(await native.getByLabel("ThinkTank role").inputValue(),"vessie");
  assert.equal(await native.getByLabel("Simulated pose").inputValue(),"Idle");
  await native.keyboard.press("Escape");
  assert.equal(await native.evaluate(()=>officeCalls.length),0);
  await native.getByRole("button",{name:"Open ThinkTank from Fleet Control"}).click();
  await native.getByRole("navigation",{name:"ThinkTank rooms"}).waitFor();
  await native.getByRole("button",{name:"Directory",exact:true}).click();
  const afterRoom=await native.evaluate(()=>officeCalls.map(c=>c.cmd));
  assert.deepEqual([...afterRoom].sort(),["dream_sessions","native_local_models"]);
  await native.getByRole("button",{name:"Open Φ World from the arcade"}).click();
  await native.getByRole("heading",{name:/Φ World · Trust Gauntlet/}).first().waitFor();
  await native.getByRole("button",{name:"Directory",exact:true}).click();
  await theme.selectOption("retro-1995");
  assert.deepEqual(await native.evaluate(()=>officeCalls.map(c=>c.cmd)),afterRoom);
  await native.reload();
  await native.getByRole("switch",{name:"Working Office"}).click();
  await workers.nth(7).click();
  assert.equal(await native.getByLabel("Worker name").inputValue(),"Local eight");
  const tasks=native.getByRole("dialog",{name:"Task inbox"});
  const mode=native.getByRole("switch",{name:"Working Office"});
  const inboxButton=native.locator(".inbox-launch");
  const button=name=>native.getByRole("button",{name,exact:true});
  await native.getByLabel("Local brief").fill("Inspect a synthetic notebook.");
  await button("Save to inbox").click();
  await tasks.waitFor();
  await button("On hold").click();
  await tasks.locator('button[aria-pressed="true"]').getByText("On hold").first().waitFor();
  await native.keyboard.press("Escape");
  assert.equal(await workers.nth(7).locator(".task-count").textContent(),"1");
  await native.reload();
  await workers.first().waitFor();
  assert.equal(await inboxButton.count(),0);
  assert.equal(await native.evaluate(()=>officeCalls.length),0);
  await mode.click();
  await inboxButton.click();
  await tasks.getByRole("heading",{name:"Local eight"}).waitFor();
  await button("Archived").click();
  await tasks.getByText("No open tasks").waitFor();
  await button("Archived · 1").click();
  await button("Reopen task").click();
  await button("Open · 1").click();
  await tasks.getByText("Start a Round Table").click();
  await tasks.getByLabel("Shared objective").fill("Only this objective.");
  await button("Create linked table").click();
  await button("Open linked table").click();
  await native.getByText("Task session replayed.",{exact:false}).waitFor();
  assert.equal(await native.getByText("Inspect a synthetic notebook.",{exact:true}).count(),0);
  assert.ok(await button("Link human review to task").isDisabled());
  await inboxButton.click();
  await button("Open in Dream Desk").click();
  assert.equal(await native.getByLabel("Idea or objective").inputValue(),"Inspect a synthetic notebook.");
  assert.ok(await native.evaluate(()=>!officeCalls.some(c=>["native_plan","native_round_run","native_project_snapshot","native_create_document"].includes(c.cmd))));
  await button("Directory").click();
  await workers.nth(7).click();
  await native.getByLabel("Local brief").fill("Staged only");
  await native.getByRole("button",{name:"Open in Dream Desk"}).click();
  assert.equal(await native.getByLabel("Idea or objective").inputValue(),"Staged only");
  assert.equal(await native.getByLabel("ThinkTank role").inputValue(),"vessie");
  assert.equal(await native.evaluate(()=>officeCalls.some(c=>c.cmd==="native_plan"||c.cmd==="native_create_document")),false);
  await native.reload();
  assert.equal(await native.getByRole("switch",{name:"Working Office"}).getAttribute("aria-checked"),"false");
  await native.getByRole("button",{name:"Open ThinkTank from the central console"}).click();
  await native.getByRole("heading",{name:"Dream Desk",exact:true}).waitFor();
  assert.equal(await native.getByLabel("Idea or objective").inputValue(),"");
  await native.getByRole("button",{name:"Directory",exact:true}).click();
  await native.getByRole("button",{name:"ThinkTank",exact:true}).first().click();
  await native.getByRole("heading",{name:"Dream Desk",exact:true}).waitFor();
  await assertRoomLabelsFit(native,[1440,1000,600]);
  const rooms=native.getByRole("navigation",{name:"ThinkTank rooms"});
  // The compact desktop must keep the original operator overview and every fleet room reachable.
  const fleet=["ThinkTank","Mission Router","Pipeline Factory","PhiBots","Repo Health","Build Queue",
    "Human Oversight","Ori Council","PocketBrain","Evidence & Trust","Council Provenance",
    "Three-Brain Ledger","Inference Observatory"];
  const local=["Dream Desk","Model Foundry","Model Registry","Monday Local","Personality Lab",
    "ORI Memory","Round Table","Cognitive Foundry","Project review","ΦEpisteme"];
  const room=name=>rooms.getByRole("button",{name,exact:true});
  for(const name of local)assert.ok(await room(name).isVisible(),name);
  await native.getByRole("button",{name:"Show fleet rooms",exact:true}).click();
  for(const name of fleet){
    await room(name).click();
    assert.equal(await room(name).getAttribute("aria-current"),"page",name);
  }
  await room("ThinkTank").click();
  assert.deepEqual(await native.locator(".tt-persona strong").allTextContents(),
    ["Vessie","Gaia","BrainC","PocketBrain"]);
  await assertRoomLabelsFit(native,[1440,1000,600]);
  assert.deepEqual(external,[]);
  await native.getByRole("button",{name:"Hide fleet rooms",exact:true}).click();
  assert.equal(await room("Dream Desk").getAttribute("aria-current"),"page");
  assert.equal(await room("Mission Router").count(),0);
  assert.equal(await rooms.getByRole("button",{name:"ΦEpisteme",exact:true}).count(),1);
  assert.equal(await native.evaluate(()=>officeCalls.some(x=>x.cmd==="episteme_ft0"||x.cmd==="native_project_snapshot")),false);
  await rooms.getByRole("button",{name:"Project review",exact:true}).click();
  await native.getByRole("button",{name:"Choose local checkout"}).click();
  await native.getByLabel("Search selected files").fill("blue");
  await native.getByRole("button",{name:"Cite README.md#L2"}).click();
  await native.getByText("Local research note · 1 citations").waitFor();
  await native.getByRole("button",{name:"Confirm repository for local review"}).click();
  await native.getByRole("button",{name:"Open repository missions"}).click();
  await native.getByText("Propose one bounded development objective").click();
  assert.equal(await native.getByLabel("Exact source SHA").inputValue(),"e".repeat(40));
  assert.equal(await native.getByLabel("Exact source SHA").evaluate(el=>el.readOnly),true);
  await native.getByLabel("New documentation path").fill("../README.md");
  assert.ok(await native.getByRole("button",{name:"Record local proposal"}).isDisabled());
  assert.deepEqual(external,[]);
  assert.equal(await native.evaluate(()=>officeCalls.some(x=>x.cmd==="native_workforce_propose"||x.cmd==="native_workforce_action")),false);
  const registryButton=rooms.getByRole("button",{name:"Model Registry",exact:true});
  await registryButton.focus();
  await registryButton.press("Enter");
  assert.equal(await registryButton.getAttribute("aria-current"),"page");
  assert.equal(await rooms.locator('[aria-current="page"]').count(),1);
  await native.getByText("Saved evidence loaded. No provider was contacted.").waitFor();
  await native.getByRole("button",{name:"Select local GGUF"}).click();
  await native.getByText("Test weights.gguf · inventory only no verified backend").waitFor();
  await native.getByRole("button",{name:"Dream Desk"}).click();
  await native.getByRole("button",{name:"Refresh installed models"}).click();
  await native.getByLabel("Idea or objective").fill("Test-only planning prompt");
  await native.getByRole("button",{name:"Generate planning proposal"}).click();
  await native.getByText("Pending reply").waitFor();
  await native.getByRole("button",{name:"Cancel planning job"}).click();
  await native.getByText(/canceled provider unconfirmed/).waitFor();
  assert.equal(await native.getByText("Pending reply").count(),0);
  assert.equal(await native.getByRole("heading",{name:/Unverified proposal/}).count(),0);
  await native.getByRole("button",{name:"Monday Local",exact:true}).click();
  await native.getByRole("button",{name:"Connect to paired Monday"}).click();
  await native.getByLabel("Message Monday").fill("Propose a test");
  await native.getByRole("button",{name:"Send to Monday"}).click();
  await native.getByRole("button",{name:"Validate last reply as a specialist proposal"}).click();
  assert.equal(await native.evaluate(()=>officeCalls.filter(x=>x.cmd==="native_monday_approve").length),0);
  await native.getByRole("button",{name:"Approve and run once"}).click();
  await native.getByRole("button",{name:"Send this evidence to Monday for review"}).click();
  await native.getByText("Mock review: inert proposal read.").waitFor();
  await native.getByRole("button",{name:"Personality Lab",exact:true}).click();
  await native.getByLabel("Benchmark plan fingerprint").fill("e".repeat(64));
  await native.getByRole("button",{name:"Open blind review"}).click();
  await native.getByText("No sealed responses available on this page.").waitFor();
  const calls=await native.evaluate(()=>officeCalls);
  assert.equal(calls.filter(c=>c.cmd==="native_monday_approve").length,1);
  assert.equal(calls.find(c=>c.cmd==="native_monday_approve").args.candidateId,"a".repeat(64));
  assert.equal(calls.filter(c=>c.cmd==="native_monday_chat").every(c=>c.args.input.memory===false),true);
  assert.equal(calls.filter(c=>c.cmd==="native_mpfb_trial").length,0);
  assert.deepEqual(calls.find(c=>c.cmd==="native_pick_gguf").args,{});
  assert.equal(calls.find(c=>c.cmd==="native_plan").args.jobId,calls.find(c=>c.cmd==="native_job_cancel").args.jobId);
  await native.getByRole("button",{name:"Dream Desk"}).click();
  await native.getByRole("button",{name:"Refresh installed models"}).click();
  await native.getByLabel("Device mode").selectOption("gpu_preferred");
  await native.getByLabel("Idea or objective").fill("Fixture completed");
  await native.getByRole("button",{name:"Generate planning proposal"}).click();
  await native.getByRole("table",{name:"Proposal table"}).waitFor();
  assert.equal(await native.locator(".dream-markdown img, .dream-markdown a, .dream-markdown iframe").count(),0);
  assert.match(await native.locator(".dream-markdown pre").innerText(),/example/);
  await native.getByText("Raw generated text",{exact:true}).click();
  assert.match(await native.locator("details pre").innerText(),/<img src=/);
  await native.getByLabel("Round Table review objective").fill("Only stage a local review.");
  await native.getByRole("button",{name:"Stage review draft only"}).click();
  await native.getByText(/No participant was called/).waitFor();
  await native.getByRole("button",{name:"Export private JSON"}).click();
  await native.getByText(/Private JSON export saved/).waitFor();
  await native.reload();
  await native.getByRole("button",{name:"ThinkTank",exact:true}).first().click();
  await native.getByRole("button",{name:"Dream Desk"}).click();
  await native.getByRole("button",{name:/brainc \/ synthetic:1.*succeeded/}).click();
  await native.getByText(/Nothing was sent to Ollama/).waitFor();
  assert.equal(await native.evaluate(()=>officeCalls.filter(x=>x.cmd==="native_plan").length),0);
  const toggle=native.getByRole("switch",{name:"Working Office"});
  const callsTo=cmd=>native.evaluate(cmd=>officeCalls.filter(x=>x.cmd===cmd),cmd);
  assert.equal(await toggle.getAttribute("aria-checked"),"false");
  assert.equal(await button("Draft project document").count(),0);
  await toggle.evaluate(el=>el.click());
  assert.equal((await callsTo("native_set_working_office")).length,0);
  await toggle.click();
  await room("ThinkTank").click();
  const workingRooms=[...local,...fleet,...offices];
  assert.equal(await rooms.getByRole("button").count(),workingRooms.length);
  for(const name of workingRooms)assert.ok(await room(name).isVisible(),name);
  await assertRoomLabelsFit(native,[1440,1000,600]);
  await native.locator(".tt-persona").filter({hasText:"Gaia"}).click();
  await native.getByLabel("Brief for Gaia").fill("Fixture completed");
  await button("Open in Dream Desk").click();
  assert.equal(await native.getByLabel("ThinkTank role").inputValue(),"gaia");
  assert.equal(await native.getByLabel("Idea or objective").inputValue(),"Fixture completed");
  assert.equal((await callsTo("native_plan")).length,0);
  await button("Generate planning proposal").click();
  await button("Draft project document").click();
  assert.equal((await callsTo("native_project_snapshot")).length,0);
  await button("Choose local checkout").click();
  await native.getByText("Compare a proposed source change",{exact:true}).click();
  const proposed=native.getByLabel("Proposed full file");
  await proposed.fill("First line\n<img src='https://bad.invalid'>");
  await button("Preview changes").click();
  await native.getByRole("region",{name:"Source comparison"}).waitFor();
  assert.equal(await native.locator(".source-lines [data-op='+'] code").textContent(),"<img src='https://bad.invalid'> ⏎ No final newline");
  assert.equal(await native.locator(".source-lines img").count(),0);
  assert.equal(await button("Review check plan").count(),0);
  await proposed.fill("Another draft");
  assert.equal(await native.locator(".source-lines").count(),0);
  assert.equal((await callsTo("native_create_document")).length,0);
  await button("Confirm repository for local review").click();
  await button("Open repository missions").click();
  assert.match(await native.getByLabel("Proposed Markdown body").inputValue(),/<img src=/);
  assert.equal((await callsTo("native_workforce_propose")).length,0);
  await native.getByLabel("New documentation path").fill("docs/brief.md");
  await native.getByLabel("Project objective").fill("Summarize the brief");
  await native.getByLabel("Document title").fill("Brief");
  assert.ok(await button("Record local proposal").isDisabled());
  await native.getByLabel("Proposed Markdown body").fill("Checked.");
  await button("Record local proposal").click();
  await button("Validate and show bounded scope").click();
  await native.getByLabel(/I approve one bounded local run/).check();
  await button("Authorize exact local mission").click();
  const approval=native.getByLabel(/I approve creating this exact new file/);
  const confirm=button("Confirm file in Windows");
  await approval.waitFor();
  assert.ok(await confirm.isDisabled());
  await approval.check();
  await toggle.click();
  await approval.waitFor({state:"detached"});
  await toggle.click();
  assert.equal(await approval.count(),0);
  await button("Choose local checkout").click();
  await button("Confirm repository for local review").click();
  await button("Open repository missions").click();
  await native.getByRole("combobox",{name:/Local mission/}).selectOption("a".repeat(64));
  await approval.waitFor();
  assert.equal(await approval.isChecked(),false);
  assert.equal((await callsTo("native_create_document")).length,0);
  await approval.check();
  await confirm.click();
  await native.getByText("Cancelled. No document created.").waitFor();
  assert.equal(await approval.isChecked(),false);
  await approval.check();
  await confirm.click();
  await native.getByText(/Created and verified docs\/brief.md/).waitFor();
  assert.equal(await confirm.count(),0);
  const creations=await callsTo("native_create_document");
  assert.equal(creations.length,2);
  assert.deepEqual(creations[1].args,{approval:{selectionId:"2",ledgerHead:"3".repeat(64),
    manifestSha:"a".repeat(64),artifactSha:(await import("node:crypto")).createHash("sha256")
      .update("# Brief\n\nChecked.\n").digest("hex")}});
  await button("Hide fleet rooms").click();
  await button("Show fleet rooms").click();
  await native.reload();
  await native.getByRole("button",{name:"ThinkTank",exact:true}).first().click();
  assert.equal(await toggle.getAttribute("aria-checked"),"false");
  assert.equal(await rooms.getByRole("button").count(),local.length+fleet.length);
  for(const name of offices)assert.equal(await room(name).count(),0,name);
  assert.equal((await callsTo("native_create_document")).length,0);
  assert.deepEqual(external,[]);
  assert.deepEqual(errors,[]);
  await mode.click();
  await inboxButton.click();
  await button("Compare source").click();
  await button("Choose local checkout").click();
  await proposed.fill("First line\nA gold test notebook.");
  await button("Preview changes").click();
  const reviewPlan=button("Review check plan"),confirmRun=button("Confirm checks in Windows");
  assert.ok(await reviewPlan.isDisabled());
  await native.getByLabel("Must contain").fill("gold");
  await reviewPlan.click();
  assert.ok(await confirmRun.isDisabled());
  await native.getByLabel("Must exclude (optional)").fill("blue");
  assert.equal(await confirmRun.count(),0);
  assert.equal((await callsTo("native_run_worktree")).length,0);
  for(let i=0;i<2;i++){
    await reviewPlan.click();
    const approveCopy=native.getByLabel(/I reviewed the diff/);
    assert.equal(await approveCopy.isChecked(),false);
    await approveCopy.check();
    await confirmRun.evaluate(el=>el.click());
    assert.equal((await callsTo("native_run_worktree")).length,i);
    await confirmRun.click();
    if(!i)await native.getByText("Cancelled. No worktree created.").waitFor();
  }
  const receipt=native.getByRole("article",{name:"Private worktree result"});
  await receipt.getByText("Proposal passed · original failed").waitFor();
  assert.deepEqual(await receipt.locator("td").allTextContents(),["Fail","Pass","Fail","Pass"]);
  assert.deepEqual((await callsTo("native_run_worktree")).at(-1).args,{digest:"3".repeat(64)});
  assert.equal((await callsTo("native_prepare_worktree")).at(-1).args.proposal.draft,"First line\nA gold test notebook.");
  assert.equal((await callsTo("native_worktree_history")).length,0);
  if(process.env.WORKTREE_SHOT){
    const panel=native.locator(".wt-panel");
    await panel.evaluate(el=>el.scrollIntoView({block:"center"}));
    await panel.screenshot({path:process.env.WORKTREE_SHOT,animations:"disabled"});
  }
  await native.reload();
  await workers.first().waitFor();
  assert.equal(await button("Recheck saved worktrees").count(),0);
  assert.equal(await native.evaluate(()=>officeCalls.length),0);
  await mode.click();
  await inboxButton.click();
  await button("Recheck saved worktrees").click();
  await tasks.getByText("Proposal passed · original failed").waitFor();
  const next=tasks.getByRole("region",{name:"Implementation follow-up"});
  const destination=next.getByRole("combobox");
  await destination.selectOption("2",{timeout:4000});
  assert.equal(await destination.locator('option[value="8"]').count(),0);
  const preview=await next.locator("pre").innerText();
  assert.match(preview,/Peer verification/);
  assert.doesNotMatch(preview,/gold|blue|notebook|README/);
  if(process.env.SHOT)await next.screenshot({path:process.env.SHOT,animations:"disabled"});
  await native.evaluate(()=>{
    const [row]=JSON.parse(sessionStorage.worktrees);
    row.report.after.required=false;
    row.report.outcome="failed";
    sessionStorage.worktrees=JSON.stringify([row]);
  });
  await button("Recheck saved worktrees").click();
  await next.getByText("Request a repair").waitFor({timeout:4000});
  await destination.selectOption("8");
  const repair=await next.locator("pre").innerText();
  assert.match(repair,/fail → fail/);
  const before=await native.evaluate(()=>JSON.parse(sessionStorage.tasks).tasks);
  await next.getByText("Save reviewed brief").click();
  const after=await native.evaluate(()=>JSON.parse(sessionStorage.tasks).tasks);
  assert.deepEqual(after.slice(0,-1),before);
  assert.equal(after.at(-1).brief,repair);
  assert.equal(after.at(-1).stage,"queued");
  await tasks.locator(".inbox-items button").filter({hasText:"Inspect a synthetic notebook."}).click();
  await button("Recheck saved worktrees").click();
  await destination.selectOption("8",{timeout:4000});
  assert.ok(await next.getByText("Already assigned").isDisabled());
  assert.equal((await callsTo("native_run_worktree")).length,0);
  assert.equal((await callsTo("native_create_document")).length,0);
  assert.deepEqual(external,[]);
  assert.deepEqual(errors,[]);
  console.log("PASS: Foundry and retro theme switching, roster, motion preference, private worktree preview, decline, confirmation and task replay, original artwork, twelve desks, local profiles and briefs, persistent tasks, table link, inert source diff, reviewed document, cancel, reselect, reload, public isolation, native registry and pathless picker, exact-job cancel, human-approved Monday round trip and blind review (mocked IPC).");
}finally{
  await browser?.close();
  await new Promise(ok=>server.close(ok));
}

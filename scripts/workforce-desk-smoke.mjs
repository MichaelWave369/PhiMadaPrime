// Isolated built UI with fake IPC, not WaveLab/WebView/local-model execution.
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {resolve,extname,sep} from "node:path";
import {chromium} from "playwright";

const root=resolve("dist");
const types={".html":"text/html",".js":"application/javascript",".css":"text/css",".json":"application/json",".svg":"image/svg+xml"};
const server=createServer(async(req,res)=>{
  try{
    const uri=new URL(req.url,"http://127.0.0.1");
    const file=resolve(root,"."+decodeURIComponent(uri.pathname==="/"?"/index.html":uri.pathname));
    if(!file.startsWith(root+sep))throw Error("refused");
    const data=await readFile(file);
    res.writeHead(200,{"content-type":types[extname(file)]||"application/octet-stream"});
    res.end(data);
  }catch{res.writeHead(404);res.end();}
});
await new Promise(ok=>server.listen(0,"127.0.0.1",ok));
const url=`http://127.0.0.1:${server.address().port}/`;
let browser;
try{
  browser=await chromium.launch({args:["--no-sandbox"],...(process.env.OFFICE_CHROMIUM?{executablePath:process.env.OFFICE_CHROMIUM}:{})});
  const repo={id:42,name:"PhiMadaPrime",full_name:"MichaelWave369/PhiMadaPrime",owner:{login:"MichaelWave369"},private:false,archived:false};
  const page=async()=>{
    const p=await browser.newPage();
    await p.route("**/*",r=>{
      if(r.request().url().startsWith(url))return r.continue();
      if(r.request().url().startsWith("https://api.github.com/users/MichaelWave369/repos?"))
        return r.fulfill({json:[repo],headers:{"access-control-allow-origin":"*"}});
      return r.abort();
    });
    return p;
  };
  const enter=async p=>{
    await p.goto(url);
    if(await p.evaluate(()=>!!globalThis.isTauri)){
      await p.getByRole("button",{name:"Directory",exact:true}).click();
      await p.getByRole("button",{name:"Load public GitHub catalog"}).click();
    }
    await p.getByRole("button",{name:/Inspect repository: PhiMada Prime|Inspect repository: PhiMadaPrime/i}).first().click();
    await p.getByRole("dialog").waitFor();
  };
  const pub=await page();
  await enter(pub);
  assert.equal(await pub.getByRole("region",{name:"Governed Workforce desk"}).count(),0);
  const p=await page();
  const errors=[];
  p.on("pageerror",e=>errors.push(String(e)));
  await p.addInitScript(()=>{
    globalThis.isTauri=true;
    globalThis.workforceCalls=[];
    let view=null;
    const advance=(state,evidence={})=>{
      const seq=view.events.length+1;
      const head=String(seq).repeat(64);
      view={...view,head,state,events:[...view.events,{seq,head,state,...evidence}]};
      return view;
    };
    globalThis.__TAURI_INTERNALS__={invoke:async(cmd,args)=>{
      workforceCalls.push({cmd,args});
      switch(cmd){
        case "native_workforce_list":
          if(args.repo!=="MichaelWave369/PhiMadaPrime")throw Error("Wrong desk.");
          return view?[view]:[];
        case "native_workforce_propose":
          view={id:"a".repeat(64),manifest:{...args,operation:"create_docs_markdown",network:false},
            manifestSha:"a".repeat(64),head:"0".repeat(64),events:[]};
          return advance("PROPOSED");
        case "native_workforce_action":
          if(args.id!==view.id||args.head!==view.head)throw Error("Stale action");
          if(args.action==="scope")return advance("SCOPED");
          if(args.action==="authorize"){
            if(args.manifestSha!==view.manifestSha)throw Error("Wrong binding");
            advance("AUTHORIZED");advance("QUEUED");advance("RUNNING");advance("VERIFYING");
            view={...view,artifact:"<img src=x onerror=window.BAD=1>"};
            return advance("REVIEW_READY",{verification:"SYNTHETIC_MACHINE_CHECKED"});
          }
          if(args.action==="close")return advance("CLOSED");
          if(args.action==="revoke")return advance("REVOKED");
          throw Error("Unexpected action.");
        case "native_workforce_export":
          if(view.state!=="REVIEW_READY"||args.head!==view.head)throw Error("Wrong export state");
          return {sha256:"b".repeat(64)};
        default:return null;
      }
    }};
  });
  await enter(p);
  const section=p.getByRole("region",{name:"Governed Workforce desk"});
  assert.equal((await p.evaluate(()=>workforceCalls)).filter(x=>x.cmd.startsWith("native_workforce")).length,0);
  await section.getByRole("button",{name:"Open repository missions"}).click();
  await section.getByText("No stored missions for this repository.").waitFor();
  await section.getByText("Propose one bounded development objective",{exact:true}).click();
  await section.getByLabel("Exact source SHA").fill("1".repeat(40));
  await section.getByLabel("New documentation path").fill("../outside.md");
  await section.getByLabel("Project objective").fill("Document the policy review stages.");
  await section.getByLabel("Document title").fill("Synthetic workforce playbook");
  await section.getByLabel("Proposed Markdown body").fill("Inspect the immutable scope before approving.");
  assert.equal(await section.getByRole("button",{name:"Record local proposal"}).isDisabled(),true);
  await section.getByLabel("New documentation path").fill("docs/workforce-playbook.md");
  await section.getByRole("button",{name:"Record local proposal"}).click();
  await section.getByRole("button",{name:"Validate and show bounded scope"}).click();
  const authorize=section.getByRole("button",{name:"Authorize exact local mission"});
  assert.equal(await authorize.isDisabled(),true);
  await section.getByRole("checkbox").check();
  await authorize.evaluate(button=>button.click());
  assert.equal((await p.evaluate(()=>workforceCalls)).filter(x=>x.args?.action==="authorize").length,0);
  await authorize.click();
  await section.getByRole("heading",{name:"Mission: REVIEW READY"}).waitFor();
  assert.equal((await p.evaluate(()=>workforceCalls)).filter(x=>x.args?.action==="authorize").length,1);
  await section.getByText("Inspect generated document (plain text)",{exact:true}).click();
  await section.getByText("<img src=x onerror=window.BAD=1>",{exact:true}).waitFor();
  assert.equal(await p.evaluate(()=>globalThis.BAD),undefined);
  await section.getByRole("button",{name:"Save draft PR handoff package"}).click();
  await section.getByText(/No branch or PR was published/).waitFor();
  await section.getByRole("button",{name:"Reload repository missions"}).click();
  await section.getByRole("heading",{name:"Mission: REVIEW READY"}).waitFor();
  assert.equal((await p.evaluate(()=>workforceCalls)).filter(x=>x.args?.action==="authorize").length,1);
  await section.getByRole("button",{name:"Revoke local mission authorization"}).click();
  await section.getByRole("heading",{name:"Mission: REVOKED"}).waitFor();
  assert.equal(await section.getByRole("button",{name:"Save draft PR handoff package"}).count(),0);
  assert.deepEqual(errors,[]);
  // Independent fresh workspace for the fixed pilot. No route to a real native worker.
  const fixed=await page();
  await fixed.addInitScript(()=>{
    globalThis.isTauri=true;
    globalThis.pilotCalls=[];
    let view;
    const id="b".repeat(64);
    globalThis.__TAURI_INTERNALS__={invoke:async(cmd,args)=>{
      if(!cmd.startsWith("native_workforce_"))return null;
      pilotCalls.push({cmd,args});
      if(cmd==="native_workforce_list")return view?[view]:[];
      if(cmd==="native_workforce_propose"){
        if(view)throw Error("Duplicate");
        view={id,manifestSha:id,head:"1".repeat(64),state:"PROPOSED",events:[],
          manifest:{repo:args.repo,source_sha:args.sourceSha,path:args.path,objective:args.objective,
            title:args.title,body:args.body}};
        return view;
      }
      if(args.id!==id||args.manifestSha!==id||args.head!==view.head)throw Error("Stale scope");
      if(args.action==="scope"){view={...view,state:"SCOPED",head:"2".repeat(64)};return view;}
      if(args.action==="authorize"&&view.state==="SCOPED"){
        view={...view,state:"REVIEW_READY",head:"3".repeat(64),artifact:view.manifest.body};
        return view;
      }
      throw Error("Unexpected action");
    }};
  });
  await enter(fixed);
  const pilot=fixed.getByRole("region",{name:"Governed Workforce desk"});
  await pilot.getByRole("button",{name:"Open repository missions"}).click();
  const prepare=pilot.getByRole("button",{name:"Prepare fixed local pilot"});
  assert.equal(await prepare.isDisabled(),true);
  await pilot.getByLabel("Reviewed pilot source SHA").fill("9".repeat(40));
  await prepare.click();
  await pilot.getByRole("heading",{name:"Mission: SCOPED"}).waitFor();
  let calls=await fixed.evaluate(()=>globalThis.pilotCalls);
  assert.deepEqual(calls.map(x=>x.args.action??x.cmd),
    ["native_workforce_list","native_workforce_propose","scope"]);
  assert.equal(calls[1].args.sourceSha,"9".repeat(40));
  assert.equal(calls[1].args.path,"docs/local-pilot-review-card.md");
  const allow=pilot.getByRole("button",{name:"Authorize exact local mission"});
  assert.equal(await allow.isDisabled(),true);
  await pilot.getByRole("checkbox").check();
  await allow.evaluate(button=>button.click());
  calls=await fixed.evaluate(()=>globalThis.pilotCalls);
  assert.equal(calls.length,3);
  await allow.click();
  await pilot.getByRole("heading",{name:"Mission: REVIEW READY"}).waitFor();
  await pilot.getByRole("button",{name:"Reload repository missions"}).click();
  await pilot.getByRole("heading",{name:"Mission: REVIEW READY"}).waitFor();
  calls=await fixed.evaluate(()=>globalThis.pilotCalls);
  assert.deepEqual(calls.map(x=>x.args.action??x.cmd),
    ["native_workforce_list","native_workforce_propose","scope","authorize","native_workforce_list"]);
  console.log("PASS: native-only verified desk, no automatic calls, exact trusted authorization, inert artifacts, handoff without publish, revocation, and replay without rerunning (mock IPC).");
}finally{
  await browser?.close();
  await new Promise(ok=>server.close(ok));
}

// An isolated browser test, not a Windows WebView or hardware acceptance claim.
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFile,stat} from "node:fs/promises";
import {resolve,extname,sep} from "node:path";
import {chromium} from "playwright";

const root=resolve("dist");
await stat(resolve(root,"index.html"));
const types={".html":"text/html",".js":"application/javascript",".css":"text/css",".json":"application/json",".svg":"image/svg+xml"};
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
  const [publicPage,publicErrors]=await page();
  await publicPage.goto(url);
  await publicPage.getByRole("button",{name:"ThinkTank",exact:true}).first().click();
  assert.equal(await publicPage.getByRole("button",{name:"Model Registry"}).count(),0);
  assert.equal(await publicPage.getByRole("button",{name:"Model Foundry"}).count(),0);
  assert.deepEqual(publicErrors,[]);
  const [native,errors]=await page();
  await native.addInitScript(()=>{
    globalThis.isTauri=true;
    globalThis.officeCalls=[];
    let pending=null;
    const row={id:"gguf:test",name:"Test weights.gguf",sha256:"42".repeat(32),capabilities:[],
      backend:"none",format:"GGUF v3",availability:"inventory_only_no_verified_backend"};
    const registry=rows=>({generation:Number(rows.length!==0),storage_status:"ok",
      ollama_status:"unavailable_or_refused",foundry_status:"pinned_not_observed",models:rows});
    globalThis.__TAURI_INTERNALS__={invoke:(cmd,args)=>{
      officeCalls.push({cmd,args});
      switch(cmd){
        case "native_registry":return Promise.resolve(registry([]));
        case "native_job_status":return Promise.resolve({active:null,last_receipt:null});
        case "native_pick_gguf":return Promise.resolve(registry([row]));
        case "native_models":return Promise.resolve(["synthetic:1"]);
        case "native_plan":return new Promise(ok=>{pending={ok,id:args.jobId};});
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
  await native.goto(url);
  await native.getByRole("button",{name:"ThinkTank",exact:true}).first().click();
  await native.getByRole("button",{name:"Model Registry"}).click();
  await native.getByText("Saved evidence loaded. No provider was contacted.").waitFor();
  await native.getByRole("button",{name:"Select local GGUF"}).click();
  await native.getByText("Test weights.gguf · inventory only no verified backend").waitFor();
  await native.getByRole("button",{name:"Dream Desk"}).click();
  await native.getByRole("button",{name:"Refresh installed models"}).click();
  await native.getByLabel("Idea or objective").fill("Test-only planning prompt");
  await native.getByRole("button",{name:"Generate planning proposal"}).click();
  await native.getByRole("button",{name:"Cancel planning job"}).click();
  await native.getByText(/canceled provider unconfirmed/).waitFor();
  assert.equal(await native.getByRole("heading",{name:/Unverified proposal/}).count(),0);
  const calls=await native.evaluate(()=>officeCalls);
  assert.deepEqual(calls.find(c=>c.cmd==="native_pick_gguf").args,{});
  assert.equal(calls.find(c=>c.cmd==="native_plan").args.jobId,calls.find(c=>c.cmd==="native_job_cancel").args.jobId);
  assert.deepEqual(errors,[]);
  console.log("PASS: public isolation, native registry and pathless picker, exact-job cancel and discarded proposal (mocked IPC).");
}finally{
  await browser?.close();
  await new Promise(ok=>server.close(ok));
}

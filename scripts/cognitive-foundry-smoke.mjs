// Isolated built UI with fake IPC, not WaveLab/WebView/local-model training or promotion.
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
  const page=async()=>{
    const p=await browser.newPage();
    await p.route("**/*",r=>r.request().url().startsWith(url)?r.continue():r.abort());
    return p;
  };
  const enter=async p=>{
    await p.goto(url);
    await p.getByRole("button",{name:"ThinkTank",exact:true}).first().click();
  };
  const pub=await page();
  await enter(pub);
  assert.equal(await pub.getByRole("button",{name:"Cognitive Foundry",exact:true}).count(),0);
  const p=await page();
  const errors=[];
  p.on("pageerror",e=>errors.push(String(e)));
  await p.addInitScript(()=>{
    globalThis.isTauri=true;
    globalThis.cfCalls=[];
    let view={
      head:"a".repeat(64),current:"origin",history:[],
      datasets:[{id:"fiction",label:"Synthetic local test only",rights:"fixture",trainSha256:"d".repeat(64),holdoutSha256:"e".repeat(64),trainCount:12,holdoutCount:3}],
      versions:[
        {id:"origin",label:"Inherited",checkpointSha256:"1".repeat(64),eligible:false,kind:"pinned"},
        {id:"candidate",label:"Candidate A",checkpointSha256:"2".repeat(64),eligible:true,kind:"trained",
          detail:"<img src=bad onerror=window.BAD=1>"},
        {id:"rejected",label:"Failed evidence",checkpointSha256:"3".repeat(64),eligible:false,kind:"failed"}],
      experiment:{outcome:"FAIL",report:{primary_metric:"sampling_policy_mae",lower_is_better:true,comparison:{
        candidate:{sampling_policy_mae:3,valid_fraction:1},inherited:{sampling_policy_mae:2,valid_fraction:1},
        ridge:{sampling_policy_mae:1,valid_fraction:1}}},source:"MOCK_NOT_REAL"},
      admission:{policy:"MOCK_NOT_REAL"},personality:{identity:"Synthetic portable spec"},monday:{status:"UNSCORED"}
    };
    globalThis.__TAURI_INTERNALS__={invoke:async(cmd,args)=>{
      cfCalls.push({cmd,args});
      if(cmd==="native_sampling_lab"){
        const done=args.action==="train",dataset="d".repeat(64);
        return {job_receipt:{schema:"phimada.admission.receipt.v1",job_id:args.jobId,outcome:"succeeded"},
          result:{train:96,holdout:24,authority:"none",dataset,checkpoint_sha256:done?"f".repeat(64):null,
          checkpoint:done?{authority:"none",dataset,denominator:720000,holdout_absolute_error:13273,mean_baseline_error:167366}:null}};
      }
      if(cmd==="native_cognitive_snapshot")return view;
      if(cmd==="native_cognitive_decide"){
        if(args.head!==view.head)throw Error("Stale test ledger head");
        if(!["candidate","origin"].includes(args.target))throw Error("Non-reviewable target");
        const head=(args.decision==="promote"?"b":"c").repeat(64);
        view={...view,head,current:args.target,history:[...view.history,{kind:args.decision,from:view.current,
          to:args.target,head,at:1,reason:args.reason}]};
        return view;
      }
      return null;
    }};
  });
  await enter(p);
  await p.getByRole("button",{name:"Cognitive Foundry",exact:true}).click();
  const calls=(cmd)=>p.evaluate(name=>cfCalls.filter(x=>x.cmd===name),cmd);
  assert.equal((await calls("native_cognitive_snapshot")).length,0);
  assert.equal((await calls("native_sampling_lab")).length,0);
  await p.getByRole("button",{name:"Register synthetic dataset"}).click();
  const train=p.getByRole("button",{name:"Train once on CPU and save checkpoint"});
  await train.evaluate(el=>el.click());
  assert.deepEqual((await calls("native_sampling_lab")).map(c=>c.args.action),["register"]);
  await train.click();
  await p.getByText(/Research checkpoint verified/).waitFor();
  assert.equal(await train.count(),0);
  assert.deepEqual((await calls("native_sampling_lab")).map(c=>c.args.action),["register","train"]);
  assert.equal((await calls("native_cognitive_decide")).length,0);
  await p.getByRole("button",{name:"Load Cognitive Foundry"}).click();
  await p.getByText("Synthetic local test only",{exact:true}).waitFor();
  const comparison=p.getByRole("table",{name:/Isolated holdout comparison/});
  await comparison.getByRole("row",{name:"Trained candidate 3 100%"}).waitFor();
  await comparison.getByRole("row",{name:"Deterministic ridge baseline 1 100%"}).waitFor();
  await p.getByText("Current research pointer:",{exact:false}).first().waitFor();
  assert.equal(await p.evaluate(()=>Boolean(window.BAD)),false);
  assert.equal(await p.locator("img[src=bad]").count(),0);
  assert.equal(await p.getByRole("button",{name:"Review promotion of Failed evidence"}).isEnabled(),false);
  assert.equal(await p.getByRole("button",{name:"Review promotion of Candidate A"}).isEnabled(),false);
  await p.getByLabel("Review reason").fill("Outcome and source fingerprint independently reviewed.");
  await p.getByRole("button",{name:"Review promotion of Candidate A"}).click();
  await p.getByLabel("I reviewed the exact checkpoint and this local research decision.").check();
  await p.getByRole("button",{name:"Record reviewed decision"}).evaluate(el=>el.click());
  assert.equal((await calls("native_cognitive_decide")).length,0);
  await p.getByRole("button",{name:"Record reviewed decision"}).click();
  await p.getByText(/Research pointer updated/).waitFor();
  assert.deepEqual((await calls("native_cognitive_decide"))[0].args,{
    head:"a".repeat(64),decision:"promote",target:"candidate",reason:"Outcome and source fingerprint independently reviewed."
  });
  await p.getByRole("button",{name:"Load Cognitive Foundry"}).click();
  await p.getByText(/Local research evidence loaded/).waitFor();
  assert.equal((await calls("native_cognitive_decide")).length,1);
  await p.getByLabel("Review reason").fill("Restore the previous accepted checkpoint.");
  await p.getByRole("button",{name:"Review rollback to Inherited"}).click();
  await p.getByLabel("I reviewed the exact checkpoint and this local research decision.").check();
  await p.getByRole("button",{name:"Record reviewed decision"}).click();
  await p.getByText(/Research pointer updated/).waitFor();
  assert.deepEqual((await calls("native_cognitive_decide"))[1].args,{
    head:"b".repeat(64),decision:"rollback",target:"origin",reason:"Restore the previous accepted checkpoint."
  });
  assert.equal(await p.getByRole("button",{name:/Review rollback/}).count(),0);
  assert.deepEqual(errors,[]);
  console.log("PASS: Cognitive Foundry native-only, explicit load, ineligible failure, trusted reviewed promotion, exact rollback, and no mutation on replay (mock IPC).");
}finally{
  if(browser)await browser.close();
  await new Promise(ok=>server.close(ok));
}

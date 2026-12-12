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
  assert.equal(await pub.getByRole("button",{name:"ORI Memory",exact:true}).count(),0);
  const p=await page();
  const errors=[];
  p.on("pageerror",e=>errors.push(String(e)));
  await p.addInitScript(()=>{
    globalThis.isTauri=true;
    globalThis.oriCalls=[];
    let current={head:"0".repeat(64),rows:[],claims:[],selfModel:{executionAuthority:false},roles:["analyst","skeptic"]};
    globalThis.__TAURI_INTERNALS__={invoke:async(cmd,args)=>{
      oriCalls.push({cmd,args});
      switch(cmd){
        case "native_ori_view":return current;
        case "native_mpfb_blind":return {cards:[],next_after:null};
        case "native_ori_apply":{
          if(args.expectedHead!==current.head)throw "Stale head.";
          const row={seq:current.rows.length+1,at:"synthetic",head:"1".repeat(64),action:args.action};
          current={...current,head:row.head,rows:[...current.rows,row]};
          return current;
        }
        case "native_models":return ["stub:1"];
        case "native_ori_deliberate":{
          if(args.expectedHead!==current.head)throw "Stale head.";
          const row={seq:current.rows.length+1,at:"synthetic",head:"2".repeat(64),action:{
            kind:"deliberation",role:args.role,refs:args.refs,output:"<script>globalThis.executed=1</script>",authority:"none"}};
          current={...current,head:row.head,rows:[...current.rows,row]};
          return {result:current,job_receipt:{schema:"phimada.admission.receipt.v1",job_id:args.jobId,outcome:"succeeded"}};
        }
        case "native_ori_experiments":return ["genesis","contradiction","contamination","reconsolidation","speculation_firewall"].map(id=>({id,passed:true,detail:"synthetic"}));
        case "native_ori_backup":return {sha256:"a".repeat(64),head:current.head};
        default:throw "Unexpected IPC: "+cmd;
      }
    }};
  });
  await enter(p);
  await p.getByRole("button",{name:"ORI Memory",exact:true}).click();
  assert.deepEqual(await p.evaluate(()=>oriCalls.map(x=>x.cmd)),["dream_sessions","native_local_models"]);
  await p.getByRole("button",{name:"Open local memory"}).click();
  await p.getByLabel("Source ID",{exact:true}).fill("source-a");
  await p.getByLabel("Original source lineage ID").fill("root-a");
  await p.getByLabel("Subject").fill("cube");
  await p.getByLabel("As-of key").fill("t1");
  await p.getByLabel("Reported value").fill("red");
  await p.getByLabel("Original source wording (optional)").fill("  The cube looks red.  ");
  await p.getByRole("button",{name:"Consent and append observation"}).evaluate(el=>el.click());
  assert.equal(await p.evaluate(()=>oriCalls.filter(x=>x.cmd==="native_ori_apply").length),0);
  await p.getByRole("button",{name:"Consent and append observation"}).click();
  await p.getByText(/#1 · observe/).waitFor();
  const read=()=>p.evaluate(()=>oriCalls);
  assert.deepEqual((await read()).find(x=>x.cmd==="native_ori_apply").args.action,{
    kind:"observe",source:"source-a",lineage:"root-a",subject:"cube",asOf:"t1",value:"red",consent:true,report:"  The cube looks red.  "});
  assert.equal(await p.getByRole("button",{name:"Verify and restore backup…"}).isDisabled(),true);
  await p.getByRole("button",{name:"Refresh observed local models"}).click();
  await p.getByRole("combobox",{name:/^Perspective/}).selectOption("skeptic");
  await p.getByLabel("Question for this perspective").fill("What is unknown?");
  await p.getByLabel("Send only the selected ledger entries to this local model").check();
  await p.getByLabel("Authorized event numbers, comma-separated").fill("1,1");
  await p.getByRole("button",{name:"Request one local perspective"}).click();
  await p.getByRole("status").filter({hasText:"Each event reference"}).waitFor();
  assert.equal((await read()).filter(x=>x.cmd==="native_ori_deliberate").length,0);
  await p.getByLabel("Authorized event numbers, comma-separated").fill("1");
  await p.getByRole("button",{name:"Request one local perspective"}).click();
  await p.getByText(/#2 · deliberation/).click();
  await p.getByText(/globalThis.executed/).waitFor();
  assert.equal(await p.evaluate(()=>globalThis.executed),undefined);
  const model=(await read()).find(x=>x.cmd==="native_ori_deliberate").args;
  assert.equal(model.role,"skeptic");
  assert.deepEqual(model.refs,[1]);
  await p.getByRole("button",{name:"Run five synthetic experiments"}).click();
  await p.getByText("speculation_firewall: PASS").waitFor();
  await p.getByRole("button",{name:"Export private backup…"}).click();
  await p.getByText(/Backup SHA-256/).waitFor();
  await p.getByRole("button",{name:"Personality Lab",exact:true}).click();
  await p.getByRole("button",{name:"Open ORI synthetic experiments"}).click();
  assert.equal(await p.getByRole("button",{name:"Run five synthetic experiments"}).evaluate(el=>document.activeElement===el),true);
  assert.deepEqual(errors,[]);
  console.log("PASS: public isolation, backed UI intake, explicit consent, bounded reference selection, inert deliberation, synthetic experiment display and custody controls (fake IPC).");
}finally{
  if(browser)await browser.close();
  await new Promise(ok=>server.close(ok));
}

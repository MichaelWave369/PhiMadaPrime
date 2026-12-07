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
  assert.equal(await pub.getByRole("button",{name:"Round Table",exact:true}).count(),0);
  const p=await page();
  const errors=[];
  p.on("pageerror",e=>errors.push(String(e)));
  await p.addInitScript(()=>{
    globalThis.isTauri=true;
    globalThis.rtCalls=[];
    let view=null;
    const people=[{id:"relay",label:"Relay",kind:"external",status:"packet_only"},
      {id:"monday",label:"Monday Local",kind:"paired_runtime",status:"not_checked"},
      {id:"ori:skeptic",label:"Skeptic",kind:"prompted_role",status:"not_checked"}];
    const append=event=>{
      const seq=view.rows.length+1;
      view={...view,head:String(seq).repeat(64),rows:[...view.rows,{seq,head:String(seq).repeat(64),event}]};
      return view;
    };
    globalThis.__TAURI_INTERNALS__={invoke:async(cmd,args)=>{
      rtCalls.push({cmd,args});
      switch(cmd){
        case "native_round_list":return view?[{id:view.id,title:view.title,head:view.head}]:[];
        case "native_round_create":view={...args,head:"0".repeat(64),rows:[],remaining:3,people,pending:null};return view;
        case "native_round_open":return view;
        case "native_round_probe":return {monday:["mock:local"],ollama:["mock:local"],foundry:"not_checked"};
        case "native_round_apply":return append(args.action);
        case "native_round_run":return {result:append({kind:"finished",contribution:{origin:"MOCK_NOT_REAL",text:"<img src=bad onerror=window.BAD=1>"}}),job_receipt:{outcome:"succeeded"}};
        case "native_round_packet":append({kind:"packet_prepared",sha256:"a".repeat(64)});return {sha256:"a".repeat(64)};
        case "native_round_import":if(args.head!==view.head)throw Error("Stale post-export head.");return append({kind:"imported",reply:{author:"Mock Relay",text:"Unsigned external reply."}});
        default:return null;
      }
    }};
  });
  await enter(p);
  await p.getByRole("button",{name:"Round Table",exact:true}).click();
  assert.equal((await p.evaluate(()=>rtCalls)).filter(x=>x.cmd.startsWith("native_round")).length,0);
  await p.getByRole("button",{name:"Load saved sessions"}).click();
  await p.getByLabel("Session title").fill("Synthetic design review");
  await p.getByLabel("Shared objective").fill("Find the smallest useful design experiment.");
  await p.getByRole("button",{name:"Create local session"}).click();
  await p.getByText(/packet only/).waitFor();
  await p.getByLabel("Record text").fill("Public synthetic context.");
  await p.getByRole("button",{name:"Append human record"}).click();
  await p.getByText("Public synthetic context.",{exact:true}).waitFor();
  await p.getByRole("button",{name:"Probe local participant availability"}).click();
  await p.getByLabel("Paired Monday model").selectOption("mock:local");
  await p.getByLabel("Bounded request or Foundry JSON").fill("Critique; do not perform anything.");
  await p.getByLabel("Event numbers, comma separated").fill("1");
  await p.getByRole("button",{name:"Preview participant turn"}).click();
  await p.getByText("Confirm this participant turn").waitFor();
  await p.getByRole("button",{name:"Confirm explicitly"}).evaluate(el=>el.click());
  const calls=()=>p.evaluate(()=>rtCalls);
  assert.equal((await calls()).filter(x=>x.cmd==="native_round_run").length,0);
  await p.getByRole("button",{name:"Confirm explicitly"}).click();
  await p.getByText("<img src=bad onerror=window.BAD=1>",{exact:true}).waitFor();
  assert.equal(await p.evaluate(()=>Boolean(window.BAD)),false);
  const sent=(await calls()).find(x=>x.cmd==="native_round_run").args;
  assert.equal(sent.model,"mock:local");assert.equal(sent.role,"monday");assert.deepEqual(sent.refs,[1]);
  await p.getByRole("button",{name:"Reload and replay"}).click();
  await p.getByText(/Replayed from local history/).waitFor();
  assert.equal((await calls()).filter(x=>x.cmd==="native_round_run").length,1);
  await p.getByRole("button",{name:"Preview packet export"}).click();
  await p.getByRole("button",{name:"Confirm explicitly"}).click();
  await p.getByText(/Nothing transmitted/).waitFor();
  await p.getByLabel("Separately supplied reply SHA-256").fill("d".repeat(64));
  await p.getByRole("button",{name:"Preview reply import"}).click();
  await p.getByRole("button",{name:"Confirm explicitly"}).click();
  await p.getByText("Unsigned external reply.",{exact:true}).waitFor();
  assert.deepEqual(errors,[]);
  console.log("PASS: native-only Round Table, explicit capability probe, no synthetic confirmation, selected evidence, inert replies, replay without a rerun, and explicit packet transfer (mock IPC).");
}finally{
  if(browser)await browser.close();
  await new Promise(ok=>server.close(ok));
}

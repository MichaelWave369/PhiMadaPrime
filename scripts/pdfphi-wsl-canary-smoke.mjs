// Built desktop frontend. Native IPC is synthetic here, not a Windows witness.
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {resolve,sep,extname} from "node:path";
import {chromium} from "playwright";

const root=resolve("dist");
const mime={".html":"text/html",".css":"text/css",".js":"text/javascript",".svg":"image/svg+xml"};
const server=createServer(async(req,res)=>{
  try{
    const path=new URL(req.url,"http://127.0.0.1").pathname;
    const file=resolve(root,"."+(path==="/"?"/index.html":path));
    if(!file.startsWith(root+sep))throw Error();
    const bytes=await readFile(file);
    res.writeHead(200,{"content-type":mime[extname(file)]??"application/octet-stream"}).end(bytes);
  }catch{res.writeHead(404).end();}
});
await new Promise(ok=>server.listen(0,"127.0.0.1",ok));
const url=`http://127.0.0.1:${server.address().port}/`;
let browser;
try{
  browser=await chromium.launch({executablePath:process.env.OFFICE_CHROMIUM});
  const page=await browser.newPage();
  await page.addInitScript(()=>{
    globalThis.isTauri=true;
    globalThis.calls=[];
    globalThis.__TAURI_INTERNALS__={invoke:async (cmd,args)=>{
      globalThis.calls.push([cmd,args??{}]);
      if(cmd==="native_workforce_list")return [];
      if(cmd==="native_pdfphi_wsl_canary"||cmd==="native_pdfphi_wsl_canary_receipt"){
        const row={classification:"SYNTHETIC_ONLY",result:"PhiP02-fixture-391",
          requestSha:"1".repeat(64),receiptSha:"2".repeat(64),pdfSha:"3".repeat(64)};
        if(globalThis.bad)return {...row,classification:"REVIEW_READY"};
        return globalThis.declined?null:row;
      }
      return null;
    }};
  });
  await page.route("**/*",r=>{
    if(r.request().url().startsWith(url))return r.continue();
    if(r.request().url().startsWith("https://api.github.com/users/MichaelWave369/repos?"))
      return r.fulfill({json:[{id:13,name:"PDFPhi",full_name:"MichaelWave369/PDFPhi",owner:{login:"MichaelWave369"},
        private:false,archived:false}],headers:{"access-control-allow-origin":"*"}});
    return r.abort();
  });
  await page.goto(url);
  await page.getByRole("button",{name:"Directory",exact:true}).click();
  await page.getByRole("button",{name:"Load public GitHub catalog"}).click();
  await page.getByRole("button",{name:/Inspect repository: PDFPhi/i}).first().click();
  await page.getByRole("button",{name:"Open repository missions",exact:true}).click();
  const region=page.getByRole("region",{name:"PDFPhi pinned Office mission"});
  assert.equal(await region.getByRole("button",{name:/run dummy job/}).count(),0);
  await page.getByLabel("Fixed PDFPhi pilot").selectOption("p02");
  const run=region.getByRole("button",{name:/run dummy job/});
  await run.waitFor();
  assert.equal(await run.count(),1);
  const calls=()=>page.evaluate(()=>globalThis.calls.filter(([name])=>name.startsWith("native_pdfphi_wsl")));
  assert.deepEqual(await calls(),[]);
  await run.dispatchEvent("click");
  assert.deepEqual(await calls(),[]);
  await page.evaluate(()=>{globalThis.declined=true;});
  await run.click();
  assert.equal(await region.getByText("Dummy job verified.",{exact:false}).count(),0);
  await page.evaluate(()=>{globalThis.declined=false;globalThis.bad=true;});
  await run.click();
  await region.getByRole("alert").getByText(/Unexpected qualification receipt/).waitFor();
  await page.evaluate(()=>{globalThis.bad=false;});
  await region.getByRole("button",{name:"Recover dummy receipt"}).click();
  await region.getByText(/Dummy job verified/).waitFor();
  const seen=await calls();
  assert.deepEqual(seen.map(([method])=>method),["native_pdfphi_wsl_canary","native_pdfphi_wsl_canary","native_pdfphi_wsl_canary_receipt"]);
  for(const [,args] of seen.slice(0,2)){
    assert.deepEqual(Object.keys(args),["nonce"]);
    assert.match(args.nonce,/^[a-f0-9]{32}$/);
  }
  assert.notEqual(seen[0][1].nonce,seen[1][1].nonce);
  assert.deepEqual(seen[2][1],{});
  console.log("PASS desktop UI: explicit trigger, synthetic click ignored, native decline, false live receipt refused, recovery only.");
}finally{
  await browser?.close();
  await new Promise(ok=>server.close(ok));
}

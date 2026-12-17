// Exact lab file through the built Office UI. Tauri status/IPC are synthetic.
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {resolve,sep,extname} from "node:path";
import {chromium} from "playwright";
import {packetDigest} from "../src/pdfphi-office-return.mjs";

if(!process.env.PDFPHI_PACKET)throw Error("Supply the retained lab return packet path.");
const packet=await readFile(process.env.PDFPHI_PACKET);
const pin=await packetDigest(packet);
assert.equal(pin,process.env.PDFPHI_PACKET_SHA256,"External packet digest required.");
const mailboxRequest=process.env.PDFPHI_REQUEST?await readFile(process.env.PDFPHI_REQUEST,"utf8"):null;
const root=resolve("dist");
const types={".html":"text/html",".js":"application/javascript",".css":"text/css",".json":"application/json",".svg":"image/svg+xml"};
const server=createServer(async(req,res)=>{
  try{
    const path=new URL(req.url,"http://127.0.0.1").pathname;
    const file=resolve(root,"."+(path==="/"?"/index.html":path));
    if(!file.startsWith(root+sep))throw Error("Refused.");
    res.writeHead(200,{"content-type":types[extname(file)]??"application/octet-stream"}).end(await readFile(file));
  }catch{if(!res.headersSent)res.writeHead(404);res.end();}
});
await new Promise(ok=>server.listen(0,"127.0.0.1",ok));
const url=`http://127.0.0.1:${server.address().port}/`;
let browser;
try{
  browser=await chromium.launch({args:["--no-sandbox"],executablePath:process.env.OFFICE_CHROMIUM});
  const p=await browser.newPage();
  await p.addInitScript(({returnText,requestText})=>{
    globalThis.isTauri=true;globalThis.observed=[];
    globalThis.__TAURI_INTERNALS__={invoke:async (cmd,payload)=>{
      globalThis.observed.push(cmd);
      if(cmd==="native_pdfphi_mailbox_recover")return requestText;
      if(cmd==="native_pdfphi_mailbox_read")return returnText;
      if(cmd==="native_pdfphi_mailbox_queue")globalThis.queued=payload;
      return cmd==="native_workforce_list"?[]:null;
    }};
  },{returnText:packet.toString("utf8"),requestText:mailboxRequest});
  await p.route("**/*",r=>{
    if(r.request().url().startsWith(url))return r.continue();
    if(r.request().url().startsWith("https://api.github.com/users/MichaelWave369/repos?"))
      return r.fulfill({json:[{id:13,name:"PDFPhi",full_name:"MichaelWave369/PDFPhi",owner:{login:"MichaelWave369"},private:false,archived:false}],
        headers:{"access-control-allow-origin":"*"}});
    return r.abort();
  });
  await p.goto(url);
  await p.getByRole("button",{name:"Directory",exact:true}).click();
  await p.getByRole("button",{name:"Load public GitHub catalog"}).click();
  await p.getByRole("button",{name:/Inspect repository: PDFPhi/i}).first().click();
  await p.getByRole("button",{name:"Open repository missions",exact:true}).click();
  const mission=p.getByRole("region",{name:"PDFPhi pinned Office mission"});
  await mission.getByText(/A provisioned private mailbox/).waitFor();
  await mission.getByLabel("PDFPhi lab return JSON",{exact:true}).setInputFiles({name:"pdfphi-return.json",mimeType:"application/json",buffer:packet});
  const digest=mission.getByLabel("Separately recorded PDFPhi packet SHA-256");
  await digest.fill("0".repeat(64));
  await mission.getByRole("button",{name:"Verify returned lab evidence"}).click();
  await mission.getByText("Packet SHA-256 mismatch.").waitFor();
  await digest.fill(pin);
  await mission.getByRole("button",{name:"Verify returned lab evidence"}).click();
  await mission.getByText(/Imported lab evidence: review ready/).waitFor();
  await mission.locator("summary").click();
  const inline=mission.locator("textarea");
  await inline.fill(packet.toString("utf8")+" ");
  await mission.getByRole("button",{name:"Verify returned lab evidence"}).click();
  await mission.getByText("Packet SHA-256 mismatch.").waitFor();
  await inline.fill(packet.toString("utf8"));
  await mission.getByRole("button",{name:"Verify returned lab evidence"}).click();
  await mission.getByText(/Imported lab evidence: review ready/).waitFor();
  assert.equal(await mission.getByRole("button",{name:/launch|publish|dispatch/i}).count(),0);
  if(mailboxRequest){
    await mission.getByRole("button",{name:"Recover private mailbox request"}).click();
    await mission.getByText(/Recovered for review/).waitFor();
    assert.equal(await mission.getByRole("button",{name:"Place request in private mailbox"}).isEnabled(),false);
    await digest.fill("0".repeat(64));
    await mission.getByRole("button",{name:"Check private mailbox receipt"}).click();
    await mission.getByText("Packet SHA-256 mismatch.").waitFor();
    await digest.fill(pin);
    await mission.getByRole("button",{name:"Check private mailbox receipt"}).click();
    await mission.getByText("Verified evidence returned through the private mailbox.").waitFor();
    await p.getByRole("button",{name:"Close inspector"}).click();
    await p.getByRole("button",{name:/Inspect repository: PDFPhi/i}).first().click();
    await p.getByRole("button",{name:"Open repository missions",exact:true}).click();
  }
  await mission.getByRole("button",{name:"Prepare PDFPhi Linux request",exact:true}).click();
  const prepared=mission.locator("[aria-label='Prepared PDFPhi request']");
  await prepared.getByText(/Request only/).waitFor();
  const link=prepared.getByRole("link",{name:"Save request JSON"});
  const href=await link.getAttribute("href");
  assert.ok(href?.startsWith("data:application/json;charset=utf-8,"));
  const requestText=decodeURIComponent(href.split(",").slice(1).join(","));
  const request=JSON.parse(requestText);
  assert.equal(request.authority,"none");
  assert.equal(request.repository,"MichaelWave369/PDFPhi");
  await prepared.getByText(await packetDigest(new TextEncoder().encode(requestText)),{exact:true}).waitFor();
  await mission.getByRole("button",{name:"Place request in private mailbox"}).click();
  await mission.getByText(/No job has been approved or started/).waitFor();
  assert.deepEqual(await p.evaluate(()=>globalThis.queued),{text:requestText,requestSha:await packetDigest(new TextEncoder().encode(requestText))});
  const native=(await p.evaluate(()=>globalThis.observed)).filter(x=>x.startsWith("native_workforce")||x.startsWith("native_pdfphi"));
  assert.deepEqual(native,mailboxRequest?["native_workforce_list","native_pdfphi_mailbox_recover","native_pdfphi_mailbox_read",
    "native_pdfphi_mailbox_read","native_workforce_list","native_pdfphi_mailbox_queue"]:
    ["native_workforce_list","native_pdfphi_mailbox_queue"]);
  console.log("PASS: verified actual Linux packet in desktop build, wrong digest refused, no dispatch or publication.");
}finally{
  await browser?.close();
  await new Promise(ok=>server.close(ok));
}

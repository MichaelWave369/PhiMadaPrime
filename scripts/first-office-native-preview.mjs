// Synthetic Tauri IPC integration, not a native executable or real model test.
// Run after npm run build with Playwright Chromium installed.
import {preview} from "vite";
import {chromium} from "playwright";
import assert from "node:assert/strict";

const server=await preview({preview:{host:"127.0.0.1",port:4173,strictPort:true}});
let browser;
try {
  browser=await chromium.launch({headless:true});
  const page=await browser.newPage();
  await page.route("**/*",route=>route.request().url().startsWith("http://127.0.0.1:4173/")?route.continue():route.abort());
  await page.addInitScript(()=>{
    window.isTauri=true;
    window.nativeCalls=[];
    window.__TAURI_INTERNALS__={transformCallback:()=>42,invoke:async (command,args)=>{
      window.nativeCalls.push({command,args});
      if(command==="native_local_models")return [{name:"qwen3:4b",digest:"a".repeat(64)}];
      if(command==="dream_sessions")return [];
      if(command!=="native_plan")throw Error("Unexpected IPC");
      const number=window.nativeCalls.filter(c=>c.command==="native_plan").length;
      return {job_receipt:{schema:"phimada.admission.receipt.v1",job_id:args.jobId,outcome:"succeeded"},result:{role:args.role,model:args.model,requested_tokens:args.outputTokens,
        generated_tokens:number===1?4096:18,
        completion:["TOKEN_LIMIT_REACHED","STOP_REPORTED","COMPLETION_UNCONFIRMED"][number-1],
        response:number===1?"":number===2?"A complete-looking proposal.":"Unconfirmed ending",
        dispatch_authority:false,merge_authority:false}};
    }};
  });
  await page.goto("http://127.0.0.1:4173/");
  await page.getByRole("button",{name:"ThinkTank",exact:true}).first().click();
  await page.getByRole("button",{name:"Dream Desk"}).click();
  await page.getByRole("button",{name:"Refresh installed models"}).click();
  await page.getByLabel("Idea or objective").fill("Investigate computation");
  assert.equal(await page.getByLabel("Output budget").inputValue(),"4096");
  await page.getByRole("button",{name:"Generate planning proposal"}).click();
  await page.getByText("Incomplete proposal:",{exact:false}).waitFor();
  await page.getByText(/Token limit reached \(partial\)/).waitFor();
  await page.getByLabel("Output budget").selectOption("8192");
  await page.getByRole("button",{name:"Generate planning proposal"}).click();
  await page.getByText("Ollama reported a normal stop.",{exact:false}).waitFor();
  await page.locator(".dream-markdown").getByText("A complete-looking proposal.").waitFor();
  await page.getByLabel("Output budget").selectOption("2048");
  await page.getByRole("button",{name:"Generate planning proposal"}).click();
  await page.getByText("Response received, but completion is unconfirmed.",{exact:false}).waitFor();
  await page.getByText("Dispatch authority: NONE · Merge authority: NONE").waitFor();
  const calls=await page.evaluate(()=>window.nativeCalls.filter(c=>c.command==="native_plan").map(c=>c.args));
  assert.deepEqual(calls.map(c=>c.outputTokens),[4096,8192,2048]);
  assert.ok(calls.every(c=>c.idea==="Investigate computation"&&c.model==="qwen3:4b"&&c.role==="brainc"));
  const publicPage=await browser.newPage();
  await publicPage.route("**/*",route=>route.request().url().startsWith("http://127.0.0.1:4173/")?route.continue():route.abort());
  await publicPage.goto("http://127.0.0.1:4173/");
  await publicPage.getByRole("button",{name:"ThinkTank",exact:true}).first().click();
  assert.equal(await publicPage.getByRole("button",{name:"Dream Desk"}).count(),0);
  console.log("PASS: synthetic desktop IPC budgets, partial/stop/unknown states, authority boundary and public-room isolation");
} finally {
  await browser?.close();
  await new Promise(resolve=>server.httpServer.close(resolve));
}

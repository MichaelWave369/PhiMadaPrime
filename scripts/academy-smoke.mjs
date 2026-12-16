// Local production UI against synthetic Dream Desk receipts. No real generation.
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {createTransferExam,gradeTransfer} from "../src/academy-transfer.mjs";
import {verifyDreamExperience} from "../src/dream-consolidation.mjs";
import {reviewContinuity} from "../src/academy-continuity.mjs";
import {exportFormation,inspectFormation} from "../src/academy-formation.mjs";
import {identity} from "../src/first-breath.mjs";
import {resolve,sep} from "node:path";
import {chromium} from "playwright";
import {exportSkillPack} from "../src/academy-skillpack.mjs";
const root=resolve("dist"),url="http://127.0.0.1:8369/";
const browser=await chromium.launch({args:["--no-sandbox"],executablePath:process.env.OFFICE_CHROMIUM});
try{
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  page.setDefaultTimeout(6500);
  const problems=[];
  page.on("pageerror",e=>problems.push(e.message));
  await page.route("**/*",route=>{
    const u=route.request().url(),file=resolve(root,u.slice(url.length).split("?")[0]||"index.html");
    if(!u.startsWith(url)||!file.startsWith(root+sep)){problems.push(u);return route.abort();}
    return route.fulfill({path:file});
  });
  await page.addInitScript(()=>{
    window.isTauri=true;window.sent=[];window.inventoryReads=0;window.inventoryDigest="b".repeat(64);
    const history=[],records={},digest="b".repeat(64);
    window.__TAURI_INTERNALS__={transformCallback:()=>42,invoke:async(cmd,a)=>{
      if(cmd==="native_set_working_office")return a.enabled;
      if(cmd==="native_desk_inbox"&&!a.request)return {head:"a".repeat(64),count:0,tasks:[]};
      if(cmd==="dream_sessions")return structuredClone(history);
      if(cmd==="dream_recover")return a.educationWitness?records[a.jobId]:{...records[a.jobId],education_witness:undefined};
      if(cmd==="native_local_models"){window.inventoryReads++;return [{name:"qwen3:4b",bytes:12345,digest:window.inventoryDigest},
        ...(window.activationCandidate?[{name:"alternate:local",digest:window.activationCandidate}]:[])];}
      if(cmd!=="native_plan")throw Error(cmd);
      const {sessionId:session_id,jobId:job_id,model,settings,role,mode,idea,outputTokens:output_tokens}=a;
      const request={session_id,model,settings,role,mode,idea,output_tokens};
      sent.push(request);
      const proposal={classification:"OLLAMA_RESPONSE_UNVERIFIED_PROPOSAL",model,role,completion:"STOP_REPORTED",
        requested_tokens:output_tokens,observed_model_digest:digest,dispatch_authority:false,merge_authority:false,
        response:idea.startsWith("Independent transfer exam ")?"111":settings.instructions?"11 46":"0 0",runtime:{mode,provider:"ollama_loopback",requested_context_tokens:settings.context}};
      const admission={schema:"phimada.admission.receipt.v1",job_id,lane:"ollama",outcome:"succeeded",cancel_requested:false};
      const sha=async raw=>[...new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(raw)))]
        .map(b=>b.toString(16).padStart(2,"0")).join("");
      const start={schema:"phimada.dream-desk.history.v1",data:{job_id,request,requested_unix_ms:1000+sent.length}};
      const start_json=JSON.stringify(start.data); start.sha256=await sha(start_json);
      const finish={schema:"phimada.dream-desk.history.v1",data:{start_sha256:start.sha256,admission,proposal}};
      const finish_json=JSON.stringify(finish.data);finish.sha256=await sha(finish_json);
      records[job_id]={schema:"phimada.dream-desk.portable.v1",authority:"none",missing_finish:"If missing, no proposal or successful completion is asserted.",start,finish,education_witness:{start_json,finish_json}};
      history.unshift({job_id,session_id,model,role,requested_unix_ms:1000+sent.length,outcome:"succeeded"});
      return {job_receipt:admission,result:proposal};
    }};
  });
  const button=name=>page.getByRole("button",{name,exact:typeof name==="string"}).first();
  const click=name=>button(name).click();
  const open=async()=>{
    await page.locator(".inbox-launch").click();
    await click("Academy");
  };
  const enable=()=>page.getByRole("switch",{name:"Working Office"}).click();
  await page.goto(url);await enable();await open();
  await page.getByLabel("Practice brief").fill("GPU scheduling and memory buffers");
  await click("Use suggestion");
  assert.equal(await page.locator('.academy-courses [aria-pressed=true]').count(),2);
  await click("Save study plan");await page.getByText(/Study plan saved/).waitFor();
  for(const width of [320,390,800,1440]){
    await page.setViewportSize({width,height:800});
    assert.ok(await page.locator(".academy").evaluate(n=>n.scrollWidth<=n.clientWidth+1));
  }
  await page.reload();await enable();await open();
  for(const [i,arm] of ["baseline","guided"].entries()){
    await click("Stage "+arm);
    await button("Send local message").waitFor();
    assert.equal(await page.evaluate(()=>sent.length),i);
    await click("Send local message");await page.getByText(/Normal stop reported/).waitFor();
    await open();
  }
  const [a,b]=await page.evaluate(()=>sent);
  assert.equal(a.idea,b.idea);assert.notEqual(a.session_id,b.session_id);
  assert.equal(a.settings.instructions,"");assert.match(b.settings.instructions,/Scheduling/);
  assert.match(b.settings.instructions,/Memory/);
  await click("Compare saved runs");
  await page.getByText("guided · 1 / 1 exact",{exact:true}).waitFor();
  await page.getByText("baseline · 0 / 1 exact",{exact:true}).waitFor();
  await page.getByText("Permanent Student · private transcript",{exact:true}).click();
  await click("Preview evidence capture");
  await page.getByText(/5 new records/).waitFor();
  assert.equal(await page.evaluate(()=>localStorage.getItem("phimada.academy.transcript.v1.1")),null);
  await click("Retain reviewed evidence");await page.getByText("Educational records retained.",{exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>sent.length),2);
  await page.reload();await enable();await open();
  await page.getByText("Permanent Student · private transcript",{exact:true}).click();
  await click("Read transcript");
  await page.getByText(/5 retained records/).waitFor();
  assert.equal(await page.evaluate(()=>sent.length),0);
  await page.getByText("ΦSkillPacks · portable curricula",{exact:true}).click();
  const raw=await exportSkillPack({stage:1,modules:[0]});
  const storage=()=>page.evaluate(()=>JSON.stringify(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)])));
  const before=await storage();
  const input=page.getByLabel("Choose a SkillPack");
  const file=body=>({name:"fixture.phiskillpack",mimeType:"application/json",buffer:Buffer.from(body)});
  await input.setInputFiles(file(raw.replace('"authority":"none"','"authority":"run"')));
  await click("Inspect SkillPack");
  await page.getByText(/SkillPack bytes differ/).waitFor();
  assert.equal(await storage(),before);
  await input.setInputFiles(file(raw));
  await click("Inspect SkillPack");
  await page.getByText(/Known curriculum verified/).waitFor();
  await click("Use as unsaved study plan");
  await page.getByText(/Loaded as an unsaved draft/).waitFor();
  assert.equal(await page.getByLabel("Learning stage").inputValue(),"1");
  assert.equal(await storage(),before);
  const [dl]=await Promise.all([page.waitForEvent("download"),click("Download current curriculum")]);
  assert.equal(dl.suggestedFilename(),"academy.1.systems.phiskillpack");
  assert.equal(await page.evaluate(()=>sent.length),0);
  await click("Restore previous plan");await page.getByText(/Study plan saved/).waitFor();
  assert.equal(await page.locator('.academy-courses [aria-pressed=true]').count(),1);
  const worker={name:"Agent 01",role:"brainc"},profile=await identity(1,worker);
  const transfer=await createTransferExam({desk:1,profile,role:worker.role,
    config:{stage:0,modules:[0]},model:{name:"qwen3:4b",digest:"b".repeat(64)},
    question:"A read takes 83 ms and overlaps the last 16 ms of a 44 ms scan. What is the total elapsed time?"},"111");
  const examPin=JSON.parse(transfer.exam).sha256;
  const inspect=async()=>{
    await page.getByText("Independent transfer exam · private",{exact:true}).click();
    await page.getByLabel("Choose a transfer exam").setInputFiles({
      name:"exam.phitransfer",mimeType:"application/json",buffer:Buffer.from(transfer.exam)});
    await page.getByLabel("Expected exam digest").fill(examPin);
    await click("Inspect transfer exam");
    await page.getByText(/Nothing has been sent/).waitFor();
  };
  const preTransfer=await storage();
  await inspect();
  assert.equal(await storage(),preTransfer);
  await click("Stage transfer exam in Dream Desk");
  await button("Send local message").waitFor();
  assert.equal(await page.evaluate(()=>sent.length),0);
  await click("Send local message");
  await page.getByText(/Normal stop reported/).waitFor();
  const [sentExam]=await page.evaluate(()=>sent);
  assert.equal(sentExam.session_id,JSON.parse(transfer.exam).body.id);
  assert.deepEqual(sentExam.settings.prior,[]);
  assert.equal(sentExam.settings.instructions,"");
  const beforeExperience=await storage();
  await page.getByText("Consolidate Dream Desk experience",{exact:true}).click();
  await page.getByLabel(/brainc \/ qwen3:4b · succeeded · request/).check();
  await page.getByLabel("Human interpretation").fill("The test fixture returned an exact integer.");
  await click("Preview experience archive");
  await page.getByText(/Nothing saved or promoted/).waitFor();
  const [experience]=await Promise.all([page.waitForEvent("download"),click("Download private experience archive")]);
  const exRaw=await readFile(await experience.path(),"utf8");
  const retained=await verifyDreamExperience(exRaw,JSON.parse(exRaw).sha256);
  assert.equal(retained.body.sources[0].original.finish.data.proposal.response,"111");
  assert.equal(await storage(),beforeExperience);
  assert.equal(await page.evaluate(()=>sent.length),1);
  await open();await inspect();
  const [submission]=await Promise.all([page.waitForEvent("download"),click("Download private submission")]);
  const submissionRaw=await readFile(await submission.path(),"utf8");
  const verdict=JSON.parse(await gradeTransfer(transfer.exam,examPin,submissionRaw,
    JSON.parse(submissionRaw).sha256,transfer.key));
  assert.equal(verdict.body.result,"exact_on_this_exam");
  await click("Stage transfer exam in Dream Desk");
  await click("Send local message");
  await page.getByText(/Transfer exam already attempted/).waitFor();
  assert.equal(await page.evaluate(()=>sent.length),1);
  await open();
  await page.getByLabel("Practice brief").fill("GPU scheduling and memory buffers");
  await click("Use suggestion");
  const formationBefore=await storage();
  await page.getByText("ΦGenome · private formation manifest",{exact:true}).click();
  await click("Read formation model inventory");
  await page.getByText(/1 model manifests reported/).waitFor();
  await page.getByLabel("Formation model").selectOption({label:"qwen3:4b · bbbbbbbbbbbb"});
  await page.getByLabel(/Uncertainty ·/).check();
  await page.getByLabel(/Identity transparency ·/).check();
  await page.getByLabel("Reference current private transcript head").check();
  await click("Preview formation");await page.getByText(/Formation preview ready/).waitFor();
  await page.evaluate(()=>window.inventoryDigest="c".repeat(64));
  await click("Download private formation");await page.getByText(/Model manifest changed/).waitFor();
  await page.evaluate(()=>window.inventoryDigest="b".repeat(64));
  const [formed]=await Promise.all([page.waitForEvent("download"),click("Download private formation")]);
  const formationRaw=await readFile(await formed.path(),"utf8"),formationDigest=JSON.parse(formationRaw).sha256;
  const formation=await inspectFormation(formationRaw,formationDigest);
  assert.match(formation.body.evidence.transcriptHead,/^[0-9a-f]{64}$/);
  assert(!formationRaw.includes("Agent 01"));
  const reads=await page.evaluate(()=>window.inventoryReads);
  await page.getByLabel("Choose a formation file").setInputFiles({
    name:"fixture.phigenome",mimeType:"application/json",buffer:Buffer.from(formationRaw)});
  await page.getByLabel("Expected formation digest").fill(formationDigest);
  await click("Inspect formation offline");
  await page.getByText(/Canonical formation verified/).waitFor();
  assert.equal(await page.evaluate(()=>window.inventoryReads),reads);
  await page.getByText(/current_head_match/).waitFor();
  await click("Compare advertised model pin");
  await page.getByText(/Model: advertised_match/).waitFor();
  assert.equal(await page.evaluate(()=>sent.length),1);
  assert.equal(await storage(),formationBefore);
  const continuation=await exportFormation({desk:1,profile,role:worker.role,config:formation.body.curriculum.config,
    model:{name:"qwen3:4b",digest:"c".repeat(64)},moduleIds:formation.body.genome.modules.map(m=>m.id),
    transcriptHead:formation.body.evidence.transcriptHead,transferVerdict:null});
  const replacementPin=JSON.parse(continuation).sha256;
  await page.getByText("Model replacement · educational continuity",{exact:true}).click();
  const selectFormation=(label,raw)=>page.getByLabel(label+" formation file").setInputFiles({
    name:"fixture.phigenome",mimeType:"application/json",buffer:Buffer.from(raw)});
  await selectFormation("Prior",formationRaw);await selectFormation("Replacement",continuation);
  await page.getByLabel("Prior formation digest").fill(formationDigest);
  await page.getByLabel("Replacement formation digest").fill(replacementPin);
  const noInventory=await page.evaluate(()=>window.inventoryReads);
  const beforeReview=await storage();
  await click("Review replacement continuity");
  await page.getByText(/No credit transferred/).waitFor();
  const [continuity]=await Promise.all([page.waitForEvent("download"),click("Download private continuity record")]);
  const saved=await readFile(await continuity.path(),"utf8");
  const transcriptRaw=await page.evaluate(()=>localStorage.getItem("phimada.academy.transcript.v1.1"));
  assert.equal(saved,await reviewContinuity({beforeRaw:formationRaw,beforePin:formationDigest,
    afterRaw:continuation,afterPin:replacementPin,transcriptRaw}));
  const result=JSON.parse(saved).body;
  assert.equal(result.before.evidence.guidedExact,1);
  assert.equal(result.replacement.evidence.guidedExact,0);
  assert.equal(await page.evaluate(()=>window.inventoryReads),noInventory);
  assert.equal(await page.evaluate(()=>sent.length),1);
  assert.equal(await storage(),beforeReview);
  await page.getByText("Temporary multi-model formation",{exact:true}).click();
  await selectFormation("Proposer",formationRaw);await selectFormation("Challenger",continuation);
  await page.getByLabel("Proposer formation digest").fill(formationDigest);
  await page.getByLabel("Challenger formation digest").fill(replacementPin);
  await click("Preview two-model formation");
  await page.getByText(/Two pinned seats verified/).waitFor();
  await click("Open temporary review");
  await page.getByText(/Review status: open/).waitFor();
  await click("Close temporary review");
  await page.getByText("Review status: closed",{exact:true}).waitFor();
  const [ensemble]=await Promise.all([page.waitForEvent("download"),click("Download private formation review")]);
  const record=JSON.parse(await readFile(await ensemble.path(),"utf8"));
  assert.equal(record.body.execution,"not_attempted");
  assert.deepEqual(record.body.plan.body.seats.map(s=>s.formationSha256),[formationDigest,replacementPin]);
  assert.equal(await page.evaluate(()=>window.inventoryReads),noInventory);
  assert.equal(await page.evaluate(()=>sent.length),1);
  assert.equal(await storage(),beforeReview);
  const alternate=await exportFormation({desk:1,profile,role:worker.role,config:formation.body.curriculum.config,
    model:{name:"alternate:local",digest:"c".repeat(64)},moduleIds:[],
    transcriptHead:formation.body.evidence.transcriptHead,transferVerdict:null});
  await page.evaluate(()=>window.activationCandidate="c".repeat(64));
  await page.getByText("Adaptive activation · evidence review only",{exact:true}).click();
  for(const [j,raw] of [formationRaw,alternate].entries()){
    await page.getByLabel("Candidate "+(j+1)+" formation").setInputFiles({
      name:"candidate.phigenome",mimeType:"application/json",buffer:Buffer.from(raw)});
    await page.getByLabel("Candidate "+(j+1)+" SHA-256").fill(JSON.parse(raw).sha256);
  }
  await click("Review activation evidence");
  await page.getByText("No recommendation: neither candidate has sufficient active baseline evidence.",{exact:true}).waitFor();
  const [activation]=await Promise.all([page.waitForEvent("download"),click("Download private activation review")]);
  assert.equal(JSON.parse(await readFile(await activation.path(),"utf8")).body.activation,"not_attempted");
  await page.getByText("Governed architectural evolution · proposal only",{exact:true}).click();
  await page.getByLabel("Architecture control").selectOption(formationDigest);
  await page.getByLabel("One change axis").selectOption("modules");
  await page.getByLabel("Architecture hypothesis").fill("Compare module sequences on the same model.");
  await page.getByLabel("Future acceptance criteria").fill("Score the same held-out items.");
  await page.getByLabel("Stop and rollback condition").fill("Stop if the model pin changes.");
  await page.getByLabel("Review disposition reason").fill("Send for independent review only.");
  await page.getByLabel("Architecture disposition").selectOption("retain_for_review");
  await click("Preview architecture review");
  await page.getByText("Architecture proposal · not applied",{exact:true}).waitFor();
  const [architecture]=await Promise.all([page.waitForEvent("download"),click("Download private architecture review")]);
  const arc=JSON.parse(await readFile(await architecture.path(),"utf8")).body;
  assert.equal(arc.proposal.axis,"modules");
  assert.equal(arc.proposal.control.model.digest,arc.proposal.candidate.model.digest);
  assert.equal(arc.authority,"none");
  await page.evaluate(()=>window.activationCandidate="d".repeat(64));
  await click("Download private architecture review");
  await page.getByText(/Model inventory or evidence changed/).waitFor();
  await page.evaluate(()=>window.activationCandidate="c".repeat(64));
  await page.evaluate(()=>window.activationCandidate="d".repeat(64));
  await click("Download private activation review");
  await page.getByText(/Model inventory or evidence changed/).waitFor();
  assert.equal(await page.evaluate(()=>sent.length),1);
  assert.equal(await storage(),beforeReview);
  await page.reload();await enable();await open();
  await page.getByText("Temporary multi-model formation",{exact:true}).click();
  assert.equal(await page.getByText(/Review status:/).count(),0);
  assert.deepEqual(problems,[]);
  console.log("Academy passed · routing, layouts, reload, separate sends, evidence and rollback");
}finally{await browser.close()}

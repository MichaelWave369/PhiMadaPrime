import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {archive, checkPair, checkCatalog, proposal} from '../src/research.mjs';

const pin='a'.repeat(64);
test('training review has no runnable plan and pins the actual fixture',()=>{
  const p=proposal(12,null,null,true);
  assert.equal(p.plan,undefined);
  assert.equal(p.authority,'none');
  assert.equal(p.dataset,createHash('sha256').update(readFileSync('integrations/sovereign-office/sampling-v1.json')).digest('hex'));
  assert.throws(()=>proposal(13,null,null,true));
});
test('duplicate specialists cannot substitute for the complete registry',()=>{
  const model={id:'designer',manifest:{checkpoint_sha256:pin},example:{}};
  assert.throws(()=>checkCatalog({authority:'none',backend:'rust-cpu',registry:{
    authority:'none',schema:'phimada.foundry.registry.v1',worker_sha256:pin,native_sha256:pin},models:Array(9).fill(model)}));
});
test('reject incomplete, stale, elevated and contradictory receipts',()=>{
  const plan={desk:1,specialist:'scientist',worker:pin,engine:pin,checkpoint:pin};
  const trial={elapsed_us:300,artifact_sha256:pin};
  const job_receipt={lane:'foundry',outcome:'succeeded',job_id:'pair',cancel_requested:false};
  const r={schema:'phimada.research.pair.v1',plan,example_sha256:pin,authority:'none',
    backend:'rust-cpu',matched:true,trials:[trial,trial],job_receipt};
  assert.equal(checkPair(r,plan),r);
  for(const patch of [{matched:false},{authority:'approve'},{plan:{...plan,desk:2}},
    {trials:[trial]},{job_receipt:{...job_receipt,cancel_requested:true}},{job_receipt:null}])
    assert.throws(()=>checkPair({...r,...patch},plan));
});
test('archive requires disjoint datasets and complete comparable holdout scores',()=>{
  const read=file=>JSON.parse(readFileSync('experiments/cognitive-foundry/'+file));
  const e=read('native-evidence.json'),report=read('evidence/evaluation.json');
  const view={head:pin,datasets:e.datasets,experiment:{...e,report}};
  assert.equal(archive(view).scores.length,3);
  assert.throws(()=>archive({...view,datasets:[{...e.datasets[0],overlap:1}]}));
  report.holdout_count=143;
  assert.throws(()=>archive(view));
  report.holdout_count=144;
  delete report.comparison.ridge;
  assert.throws(()=>archive(view));
});

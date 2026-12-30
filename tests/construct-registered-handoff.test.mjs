import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { reviewRegisteredHandoff } from '../src/construct-registered-handoff.mjs';
const read = name => readFileSync(new URL('../integrations/construct/' + name, import.meta.url), 'utf8');
const proposal = read('funk-sync.synthetic.json'), catalog = read('capability-catalog-r2.json');
const receipt = JSON.parse(read('review-receipt.synthetic.json'));
test('pinned catalog matches but no authorization or receipt by default', async () => {
  assert.deepEqual(await reviewRegisteredHandoff(proposal,catalog), {accepted:true,authority:'none',execution:'blocked',receipt:null});
});
test('explicit export produces only redacted synthetic fields', async () => {
  const result = await reviewRegisteredHandoff(proposal,catalog,{exportReceipt:true});
  assert.deepEqual(result.receipt,receipt);
  const alternative = {...JSON.parse(proposal),id:'another-id',parameters:{leftHz:110,rightHz:115,offsetHz:5,durationSeconds:20}};
  assert.deepEqual((await reviewRegisteredHandoff(JSON.stringify(alternative),catalog,{exportReceipt:true})).receipt,receipt);
  assert.equal((await reviewRegisteredHandoff(proposal,catalog,{exportReceipt:'true'})).receipt,null);
});
test('altered bytes including metadata edits or whitespace fail closed', async () => {
  for(const input of [catalog+' ', catalog.replace('review-only','execute'), '', null, 'x'.repeat(4097)]) {
    assert.deepEqual(await reviewRegisteredHandoff(proposal,input,{exportReceipt:true}),{accepted:false,authority:'none',execution:'blocked',receipt:null});
  }
});
test('catalog match does not override R1 proposal guards', async () => {
  for(const change of [{authority:'execute'},{producer:'unknown'},{capability:'read:repo-metadata'},{evidence:'observed'},{command:'start'}]) {
    assert.equal((await reviewRegisteredHandoff(JSON.stringify({...JSON.parse(proposal),...change}),catalog,{exportReceipt:true})).accepted,false);
  }
});

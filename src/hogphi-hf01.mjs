/* HogPhi HΦ01 admission verifier adapted for browser Web Crypto.
 * Upstream: MichaelWave369/HogPhi c6242c0aa1ca4a04ba741189453ddfa764516035 src/admissions.mjs
 * Changes: asynchronous digest, verifier-only API. No filesystem or CLI.
 *
MIT License

Copyright (c) 2026 Michael Hughes

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/


const REQUEST_SCHEMA = 'hogphi.admission.request.v1';
const RECORD_SCHEMA = 'hogphi.enrollment.record.v1';
const STAGES = new Set(['foundational', 'intermediate', 'advanced', 'vocational', 'university', 'postgraduate', 'faculty']);
const UTC = /^\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\dZ$/;
const KEY = /^[a-z][a-z0-9-]{1,39}$/;
const STUDENT = /^([a-z][a-z0-9-]{1,39}):([a-z0-9][a-z0-9._-]{0,63})$/;
const SHA256 = /^[a-f0-9]{64}$/;

function object(value, keys, path) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new Error(`${path}: expected object`);
  const actual = Object.keys(value);
  if (actual.length !== keys.length || !keys.every(k => Object.hasOwn(value, k))) throw new Error(`${path}: missing or unknown field`);
  return value;
}
function string(value, path, max = 160) {
  if (typeof value !== 'string' || !value.length || value.length > max || value.trim() !== value || /[\u0000-\u001f\u007f]/.test(value)) throw new Error(`${path}: invalid string`);
  return value;
}
function timestamp(value, path) {
  string(value, path);
  if (!UTC.test(value) || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().replace('.000Z','Z') !== value) throw new Error(`${path}: invalid canonical UTC timestamp`);
  return value;
}
function canonical(value) {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (value !== null && typeof value === 'object') return '{' + Object.keys(value).sort().map(key => JSON.stringify(key) + ':' + canonical(value[key])).join(',') + '}';
  return JSON.stringify(value);
}
async function sha256(value) {
  const result=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(canonical(value)));
  return Array.from(new Uint8Array(result),v=>v.toString(16).padStart(2,"0")).join("");
}
function validateAdmission(input) {
  const r = object(input, ['schema','student_id','home_ecosystem','display_name','model','stage','requested_at','approval'], 'request');
  if (r.schema !== REQUEST_SCHEMA) throw new Error('request: incompatible schema');
  string(r.student_id, 'student_id', 105);
  const match = STUDENT.exec(r.student_id);
  if (!match) throw new Error('student_id: invalid identity');
  string(r.home_ecosystem, 'home_ecosystem', 40);
  if (!KEY.test(r.home_ecosystem) || match[1] !== r.home_ecosystem) throw new Error('home_ecosystem: namespace mismatch');
  string(r.display_name, 'display_name', 100);
  const m = object(r.model, ['name','digest'], 'model');
  string(m.name, 'model.name', 160);
  if (typeof m.digest !== 'string' || !SHA256.test(m.digest)) throw new Error('model.digest: expected lowercase SHA-256 digest');
  if (!STAGES.has(r.stage)) throw new Error('stage: unrecognized stage');
  const requested = timestamp(r.requested_at, 'requested_at');
  const a = object(r.approval, ['approved_by','approval_id','approved_at'], 'approval');
  string(a.approved_by, 'approval.approved_by', 100);
  string(a.approval_id, 'approval.approval_id', 100);
  const approved = timestamp(a.approved_at, 'approval.approved_at');
  if (approved < requested) throw new Error('approval: predates request');
  return {
    schema: REQUEST_SCHEMA,
    student_id: r.student_id,
    home_ecosystem: r.home_ecosystem,
    display_name: r.display_name,
    model: { name: m.name, digest: m.digest },
    stage: r.stage,
    requested_at: requested,
    approval: { approved_by: a.approved_by, approval_id: a.approval_id, approved_at: approved }
  };
}
async function createEnrollment(input) {
  const admission = validateAdmission(input);
  const enrollmentId = await sha256(admission);
  const record = {
    schema: RECORD_SCHEMA,
    enrollment_id: enrollmentId,
    admission,
    competence_status: 'unverified',
    execution_authority: 'none'
  };
  return { record, receipt: await sha256(record) };
}
async function verifyEnvelope(envelope) {
  const e = object(envelope, ['record','receipt'], 'envelope');
  const r = object(e.record, ['schema','enrollment_id','admission','competence_status','execution_authority'], 'record');
  if (r.schema !== RECORD_SCHEMA || r.competence_status !== 'unverified' || r.execution_authority !== 'none') throw new Error('record: incompatible status or schema');
  const generated = await createEnrollment(r.admission);
  if (canonical(generated) !== canonical(e)) throw new Error('envelope: corruption or incompatible record');
  return true;
}

export const HOGPHI_RECORD_LIMIT=16*1024;

// Accept the upstream canonical CLI file, with or without its final LF.
// Check typed fields before walking input, then require exact canonical bytes.
export async function readHogPhiEnvelope(raw,expectedReceipt=null) {
  if(typeof raw!=="string"||raw.length>HOGPHI_RECORD_LIMIT||
    new TextEncoder().encode(raw).length>HOGPHI_RECORD_LIMIT)throw Error("Enrollment record exceeds 16 KiB.");
  if(expectedReceipt!==null&&(typeof expectedReceipt!=="string"||!SHA256.test(expectedReceipt)))
    throw Error("Expected receipt must be a lowercase SHA-256.");
  const e=JSON.parse(raw);
  // Bound traversal: exact scalar schema validation, plus explicitly typed receipt fields.
  if(typeof e?.receipt!=="string"||!SHA256.test(e.receipt)||
    typeof e?.record?.enrollment_id!=="string"||!SHA256.test(e.record.enrollment_id))
    throw Error("Invalid enrollment receipt.");
  await verifyEnvelope(e);
  const normalized=canonical(e);
  if(raw!==normalized&&raw!==normalized+"\n")throw Error("Enrollment JSON differs from canonical bytes.");
  if(expectedReceipt!==null&&e.receipt!==expectedReceipt)throw Error("Expected receipt does not match this enrollment.");
  return e;
}

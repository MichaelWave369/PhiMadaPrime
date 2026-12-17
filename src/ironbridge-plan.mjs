// IB01: canonical synthetic contracts. No runtime adapters or effects.
const enc=new TextEncoder();
export const SCHEMA=Object.freeze({node:"IronBridge.NodeObservation.v1",plan:"IronBridge.MissionPlan.v1",
  context:"IronBridge.PolicyContext.v1",trace:"IronBridge.Trace.v1",event:"IronBridge.Event.v1"});
export function need(ok,reason){if(!ok)throw Error(reason);}
export const exact=(x,fields)=>x!==null&&typeof x==="object"&&!Array.isArray(x)&&
  [Object.prototype,null].includes(Object.getPrototypeOf(x))&&Object.keys(x).sort().join(",")===fields;
export const int=(x,min,max)=>Number.isSafeInteger(x)&&!Object.is(x,-0)&&x>=min&&x<=max;
export const sha=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
export const oid=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x);
export const uuid=x=>typeof x==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(x);
export const repo=x=>typeof x==="string"&&/^[1-9][0-9]{0,19}$/.test(x);
const time=x=>int(x,0,8_640_000_000_000_000);
const nullable=(x,f)=>x===null||f(x);
const one=(x,values)=>values.includes(x);
const keyPattern=/^[a-zA-Z_][a-zA-Z0-9_]{0,63}$/;
export function canonical(value,depth=0){
  need(depth<=18,"Canonical data exceeds nesting limit.");
  if(value===null||typeof value==="boolean")return JSON.stringify(value);
  if(typeof value==="string"){
    need(value.length<=256&&/^[\x20-\x7e]*$/.test(value),"Only bounded printable ASCII values are supported in IB01.");
    return JSON.stringify(value);
  }
  if(typeof value==="number"){
    need(Number.isSafeInteger(value)&&!Object.is(value,-0),"Use a canonical safe integer.");
    return JSON.stringify(value);
  }
  if(Array.isArray(value)){
    need(value.length<=64&&Object.keys(value).length===value.length,"Invalid canonical array.");
    const parts=[];
    for(let i=0;i<value.length;i++){
      need(Object.hasOwn(value,i),"Invalid canonical array.");
      parts.push(canonical(value[i],depth+1));
    }
    return "["+parts.join(",")+"]";
  }
  need(value&&typeof value==="object"&&[Object.prototype,null].includes(Object.getPrototypeOf(value)),"Invalid canonical value.");
  const keys=Object.keys(value).sort();
  need(keys.length<=48&&keys.every(k=>keyPattern.test(k)&&!["__proto__","prototype","constructor"].includes(k)),"Invalid canonical field name or count.");
  return "{"+keys.map(k=>JSON.stringify(k)+":"+canonical(value[k],depth+1)).join(",")+"}";
}
export function parseCanonical(raw,max=262144){
  need(typeof raw==="string"&&raw.length<=max&&enc.encode(raw).length<=max,"Input byte limit exceeded.");
  const v=JSON.parse(raw);
  need(canonical(v)===raw,"Noncanonical or duplicate JSON fields.");
  return v;
}
export async function fingerprint(v){
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",enc.encode(canonical(v)))),
    b=>b.toString(16).padStart(2,"0")).join("");
}

const memory=x=>x===null||(exact(x,"free,total")&&int(x.total,1,1048576)&&int(x.free,0,x.total));
const capability=x=>one(x,["cpu","gpu","npu"]);
export function node(v){
  need(exact(v,"arch,at,cpu,disk,epoch,gpu,native,node,npu,os,ram,runner,schema,source,user")&&
    v.schema===SCHEMA.node&&v.source==="synthetic_fixture"&&uuid(v.node)&&time(v.at)&&int(v.epoch,1,1000000)&&
    one(v.os,["windows","other","unknown"])&&one(v.arch,["x64","other","unknown"])&&
    one(v.runner,["not_configured","idle","busy","offline","unknown"])&&one(v.native,["idle","busy","unknown"])&&
    one(v.user,["available","busy","unknown"])&&memory(v.ram)&&memory(v.disk)&&
    (v.cpu===null||(exact(v.cpu,"load,logical")&&int(v.cpu.logical,1,256)&&int(v.cpu.load,0,1000)))&&
    (v.gpu===null||(exact(v.gpu,"evidence,vram")&&sha(v.gpu.evidence)&&v.gpu.vram!==null&&memory(v.gpu.vram)))&&
    (v.npu===null||(exact(v.npu,"evidence")&&sha(v.npu.evidence))),"Invalid synthetic resource observation.");
  return v;
}
function pinset(v){
  need(exact(v,"commit,model,recipe,tree,workflow")&&oid(v.commit)&&oid(v.tree)&&
    sha(v.recipe)&&sha(v.workflow)&&nullable(v.model,sha),"Invalid source/model/workflow/recipe pins.");
  return v;
}
export function context(v){
  need(exact(v,"expected_epoch,grant,schema,telemetry,witness")&&v.schema===SCHEMA.context&&
    int(v.expected_epoch,1,1000000)&&one(v.grant,["unchanged","canceled","expired"])&&
    exact(v.witness,"desk_profile,input,pins,source_repo,toolchain")&&sha(v.witness.desk_profile)&&sha(v.witness.input)&&
    repo(v.witness.source_repo)&&sha(v.witness.toolchain),"Invalid policy context.");
  pinset(v.witness.pins);
  if(v.telemetry!==null)node(v.telemetry);
  return v;
}
export function mission(v){
  need(exact(v,"budget,dependencies,desk,execution,expected_head,expires,id,input,pins,policy,recipe,reference,revision,schema,sink,toolchain")&&
    v.schema===SCHEMA.plan&&uuid(v.id)&&int(v.revision,1,1000000)&&nullable(v.expected_head,sha)&&time(v.expires)&&sha(v.policy)&&
    v.sink==="synthetic_private_artifacts"&&sha(v.toolchain)&&sha(v.input),"Invalid synthetic mission envelope.");
  need(exact(v.reference,"id,kind")&&uuid(v.reference.id)&&one(v.reference.kind,["manual_fixture","office_fixture","xi_fixture","anc_fixture"]),
    "Invalid inert mission reference.");
  need(exact(v.desk,"number,profile")&&int(v.desk.number,1,12)&&sha(v.desk.profile),"Invalid desk pin.");
  need(exact(v.execution,"repo,source_repo,visibility")&&repo(v.execution.repo)&&repo(v.execution.source_repo)&&
    one(v.execution.visibility,["private_fixture","public","unknown"]),"Invalid execution repository identity.");
  pinset(v.pins);
  need(exact(v.recipe,"id,version")&&one(v.recipe.id,["fixed_artifact","unreviewed_fixture"])&&int(v.recipe.version,1,1024),
    "Invalid fixed recipe identity.");
  const b=v.budget;
  need(exact(b,"accelerator_mib,capability,cpu,deadline_ms,disk_mib,ram_mib")&&capability(b.capability)&&
    int(b.accelerator_mib,0,1048576)&&int(b.cpu,1,256)&&int(b.deadline_ms,1,86400000)&&
    int(b.disk_mib,1,1048576)&&int(b.ram_mib,1,1048576),"Invalid resource budget.");
  need(Array.isArray(v.dependencies)&&v.dependencies.length<=31&&v.dependencies.every(x=>exact(x,"id,receipt")&&uuid(x.id)&&sha(x.receipt))&&
    new Set(v.dependencies.map(x=>x.id)).size===v.dependencies.length,"Invalid or duplicate prerequisites.");
  return v;
}
export function graphStatus(graph,plan){
  need(Array.isArray(graph)&&graph.length>0&&graph.length<=32&&graph.every(r=>exact(r,"depends,id")&&uuid(r.id)&&
    Array.isArray(r.depends)&&r.depends.length<=31&&r.depends.every(uuid)&&new Set(r.depends).size===r.depends.length),
    "Invalid dependency graph.");
  const nodes=new Map(graph.map(r=>[r.id,r.depends])),active=new Set(),done=new Set();
  if(nodes.size!==graph.length||!nodes.has(plan.id)||graph.some(r=>r.depends.some(i=>!nodes.has(i))))return "graph_unbound";
  function visit(id){
    if(active.has(id))return false;
    if(done.has(id))return true;
    active.add(id);
    if(!nodes.get(id).every(visit))return false;
    active.delete(id);done.add(id);return true;
  }
  if(![...nodes.keys()].every(visit))return "dependency_cycle";
  return canonical([...nodes.get(plan.id)].sort())===canonical(plan.dependencies.map(x=>x.id).sort())?null:"graph_unbound";
}

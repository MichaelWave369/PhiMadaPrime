// A small weight-only example. Each layer is staged once per pass unless
// it is being retained from an earlier pass. No model, tokenizer or IO.
export const LAYERS=8,PASSES=4,STEPS=LAYERS*PASSES;
export const sizes=[64,256,512,1024,2048];
export function streamFrame(step,keep,mb){
  if(!Number.isInteger(step)||step<0||step>=STEPS||!Number.isInteger(keep)||
    keep<0||keep>LAYERS||!sizes.includes(mb))throw RangeError("Invalid layer demonstration");
  const pass=1+Math.floor(step/LAYERS),layer=1+step%LAYERS;
  const reuse=pass>1&&layer<=keep,first=pass===1&&layer<=keep;
  const saved=(PASSES-1)*keep*mb;
  return {layer,pass,keep,reuse,first,step,mb,
    held:Math.min(step+1,keep),peak:Math.min(keep+1,LAYERS)*mb,
    transferred:STEPS*mb-saved,saved,
    action:reuse?"Reuse in VRAM":first?"Load and keep":"Load for one layer"};
}
export function memory(bytes){
  if(bytes===null)return "Unreported";
  const unit=bytes>=2**30?"GiB":bytes>=2**20?"MiB":bytes>=1024?"KiB":"B";
  const scale={GiB:2**30,MiB:2**20,KiB:1024,B:1}[unit];
  return Number((bytes/scale).toFixed(2))+" "+unit;
}

// The desktop picker already projects an approved set of fields. Check the
// contract again at the display boundary. Never echo arbitrary file data.
const ensure=value=>{if(!value)throw Error("Unsupported or inconsistent PhiStream snapshot.");};
const schema="PHISTREAM_HARDWARE_SNAPSHOT_V1",kind="imported_unverified_historical";
const count=(n,lo=0,hi=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=lo&&n<=hi;
const pair=(free,total)=>count(total,1)&&count(free,0,total);
function utc(s){
  ensure(typeof s==="string"&&/^(?!0000)\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|\+00:00)$/.test(s));
  const d=new Date(s);
  ensure(Number.isFinite(+d)&&d.toISOString().slice(0,19)===s.slice(0,19));
  return s;
}
export function inspectStream(s){
  ensure(s?.source_schema===schema&&s.classification===kind&&s.can_admit_gpu===false);
  ensure(typeof s.source_file_sha256==="string"&&/^[a-f0-9]{64}$/.test(s.source_file_sha256));
  const ram=s.reported_available_ram_bytes,total=s.reported_total_ram_bytes;
  const cuda=s.reported_free_cuda_bytes,vram=s.reported_total_cuda_bytes;
  ensure(pair(ram,total)&&((cuda===null&&vram===null)||pair(cuda,vram)));
  return {when:utc(s.reported_observed_utc),hash:s.source_file_sha256,ram,total,cuda,vram};
}

// Web builds can inspect a single operator-selected V1 file locally. No raw
// filenames, device names, hostnames or paths leave this function.
export const STREAM_LIMIT=256*1024;
const encoder=new TextEncoder();
const label=(s,max)=>typeof s==="string"&&s.trim()&&!/[\p{Cc}\p{Cs}]/u.test(s)&&encoder.encode(s).length<=max;
function shape(o,fields){
  const names=fields.split(" ");
  ensure(o&&typeof o==="object"&&!Array.isArray(o)&&Object.keys(o).length===names.length&&names.every(n=>Object.hasOwn(o,n)));
}
export async function readStream(file){
  ensure(file&&count(file.size,2,STREAM_LIMIT));
  const raw=await file.arrayBuffer();
  ensure(raw.byteLength===file.size);
  const text=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(raw);
  const d=JSON.parse(text);
  shape(d,"schema status provenance observed_utc platform logical_cpu_count ram gpu gpu_requested drives limitations");
  ensure(d.schema===schema&&d.status==="OBSERVED_READ_ONLY"&&d.provenance==="LOCAL_HARDWARE_COUNTERS_NOT_A_BENCHMARK");
  ensure(label(d.platform,256)&&(d.logical_cpu_count===null||count(d.logical_cpu_count,1,4096)));
  shape(d.ram,"total_bytes available_bytes source");
  ensure((d.platform.startsWith("Windows")&&d.ram.source==="WIN32_GLOBAL_MEMORY_STATUS_EX")||
    (d.platform.startsWith("Linux")&&d.ram.source==="LINUX_PROC_MEMINFO_MEMAVAILABLE"));
  ensure(Array.isArray(d.drives)&&d.drives.length<=8&&Array.isArray(d.limitations)&&
    d.limitations.length<=20&&d.limitations.every(x=>label(x,1024)));
  for(const drive of d.drives){
    shape(drive,"requested_path free_bytes total_bytes source throughput_measured");
    ensure(pair(drive.free_bytes,drive.total_bytes)&&drive.source==="PYTHON_SHUTIL_DISK_USAGE"&&
      drive.throughput_measured===false&&label(drive.requested_path,32768));
  }
  const gpu=d.gpu;
  if(d.gpu_requested==="cuda"){
    shape(gpu,"device name device_index compute_capability total_bytes free_bytes source torch_version cuda_build");
    ensure(gpu.device==="cuda"&&gpu.source==="TORCH_CUDA_MEM_GET_INFO"&&count(gpu.device_index,0,64)&&
      pair(gpu.free_bytes,gpu.total_bytes)&&[gpu.name,gpu.compute_capability,gpu.torch_version].every(x=>label(x,128))&&
      (gpu.cuda_build===null||label(gpu.cuda_build,128)));
  }else ensure(d.gpu_requested==="none"&&gpu===null);
  // JSON.parse folds duplicate keys and rounds some fractional numbers.
  // After validating the shapes, count actual property separators outside
  // strings and require unsigned decimal integer tokens like the native reader.
  const tokens=text.replace(/"(?:[^"\\]|\\.)*"/g,"");
  const keys=[d,d.ram,...d.drives,...(gpu?[gpu]:[])].reduce((n,o)=>n+Object.keys(o).length,0);
  ensure((tokens.match(/:/g)??[]).length===keys&&!/[-.]|\d[eE]/.test(tokens));
  const digest=await crypto.subtle.digest("SHA-256",raw);
  return inspectStream({
    source_schema:schema,classification:kind,can_admit_gpu:false,
    source_file_sha256:Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,"0")).join(""),
    reported_observed_utc:d.observed_utc,
    reported_available_ram_bytes:d.ram.available_bytes,reported_total_ram_bytes:d.ram.total_bytes,
    reported_free_cuda_bytes:gpu?.free_bytes??null,reported_total_cuda_bytes:gpu?.total_bytes??null
  });
}

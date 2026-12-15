import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {LAYERS,PASSES,STEPS,sizes,streamFrame,memory,inspectStream,readStream,STREAM_LIMIT} from "../src/phistream.mjs";

test("each retained layer saves exactly three transfers, including the all-resident case",()=>{
  assert.equal(STEPS,32);
  for(const mb of sizes)for(let keep=0;keep<=LAYERS;keep++){
    const retained=new Set();
    let moves=0,peak=0;
    for(let i=0;i<STEPS;i++){
      const f=streamFrame(i,keep,mb);
      assert.equal(f.pass,1+Math.floor(i/LAYERS));
      assert.equal(f.layer,i%LAYERS+1);
      assert.equal(f.reuse,retained.has(f.layer));
      if(!f.reuse){
        moves++;
        peak=Math.max(peak,retained.size+1);
        if(f.layer<=keep)retained.add(f.layer);
      }
      assert.equal(f.held,retained.size);
    }
    const last=streamFrame(STEPS-1,keep,mb);
    assert.equal(last.peak,peak*mb);
    assert.equal(last.transferred,moves*mb);
    assert.equal(last.saved,(PASSES-1)*keep*mb);
    assert.equal(last.transferred+last.saved,STEPS*mb);
  }
});

test("the layer controls have closed ranges and units",()=>{
  for(const a of [[-1,0,64],[STEPS,0,64],[0,9,64],[0,-1,64],[1,1.5,64],[1,1,96],[NaN,1,64]]){
    assert.throws(()=>streamFrame(...a),RangeError);
  }
  assert.equal(memory(0),"0 B");
  assert.equal(memory(null),"Unreported");
  assert.equal(memory(768*2**20),"768 MiB");
  assert.equal(memory(6656*2**20),"6.5 GiB");
  assert.equal(streamFrame(8,2,256).action,"Reuse in VRAM");
  assert.equal(streamFrame(10,2,256).action,"Load for one layer");
});

const sample={
  schema:"PHISTREAM_HARDWARE_SNAPSHOT_V1",status:"OBSERVED_READ_ONLY",
  provenance:"LOCAL_HARDWARE_COUNTERS_NOT_A_BENCHMARK",observed_utc:"2026-12-06T20:00:00.123456+00:00",
  platform:"Windows-private-host",logical_cpu_count:24,
  ram:{total_bytes:32,available_bytes:16,source:"WIN32_GLOBAL_MEMORY_STATUS_EX"},
  gpu:{device:"cuda",name:"private-device",device_index:0,compute_capability:"12.0",total_bytes:12,free_bytes:9,
    source:"TORCH_CUDA_MEM_GET_INFO",torch_version:"2.3.0",cuda_build:"12.1"},
  gpu_requested:"cuda",drives:[{requested_path:'C:\\private: "home"',free_bytes:8,total_bytes:20,
    source:"PYTHON_SHUTIL_DISK_USAGE",throughput_measured:false}],limitations:["private note"]
};
const file=o=>new Blob([JSON.stringify(o)]);
const native={
  source_schema:sample.schema,classification:"imported_unverified_historical",
  source_file_sha256:"a".repeat(64),reported_observed_utc:sample.observed_utc,
  reported_available_ram_bytes:16,reported_total_ram_bytes:32,
  reported_free_cuda_bytes:9,reported_total_cuda_bytes:12,can_admit_gpu:false
};

test("snapshot displays only projected readings, time and original-file digest",async()=>{
  const text=JSON.stringify(sample,null,2)+"\n";
  const hash=createHash("sha256").update(text).digest("hex");
  const read=await readStream(new Blob([text]));
  assert.deepEqual(read,{when:sample.observed_utc,hash,ram:16,total:32,cuda:9,vram:12});
  assert.deepEqual(read,inspectStream({...native,source_file_sha256:hash,host:"private-host"}));
  assert.notEqual((await readStream(file(sample))).hash,hash);
});

test("zero available and unreported CUDA stay distinct",async()=>{
  const cpu=await readStream(file({...sample,gpu:null,gpu_requested:"none",platform:"Linux",
    ram:{source:"LINUX_PROC_MEMINFO_MEMAVAILABLE",available_bytes:0,total_bytes:24},
    observed_utc:"2024-02-29T02:04:00Z",logical_cpu_count:null}));
  assert.equal(cpu.ram,0);
  assert.equal(cpu.cuda,null);
  assert.equal(cpu.vram,null);
  assert.equal(inspectStream({...native,reported_free_cuda_bytes:0}).cuda,0);
});

test("reject false authority, broken pairs, timestamps, hashes and imprecise counters",()=>{
  for(const input of [{can_admit_gpu:true},{can_admit_gpu:null},{classification:"live"},{source_schema:"V2"},
    {source_file_sha256:"z".repeat(64)},{reported_observed_utc:"2026-02-29T12:00:00Z"},
    {reported_observed_utc:"2026-01-01T12:00:00+03:00"},{reported_free_cuda_bytes:null},
    {reported_free_cuda_bytes:13},{reported_total_cuda_bytes:0},{reported_available_ram_bytes:-1},
    {reported_available_ram_bytes:33},{reported_total_ram_bytes:2**54}]){
    assert.throws(()=>inspectStream({...native,...input}));
  }
});

test("reject inconsistent V1 files before they can replace a selected record",async()=>{
  for(const change of [{extra:1},{gpu:null},{gpu_requested:"none"},{platform:"Linux"},
    {provenance:"benchmark"},{logical_cpu_count:4097},{observed_utc:"2024-12-01T24:00:00Z"},
    {ram:{...sample.ram,source:"unknown"}},{drives:[{...sample.drives[0],throughput_measured:true}]},
    {gpu:{...sample.gpu,source:"unknown"}},{limitations:["\0"]}]){
    await assert.rejects(readStream(file({...sample,...change})));
  }
  const json=JSON.stringify(sample);
  for(const input of [json.replace('"free_bytes":9','"free_bytes":10,"free_bytes":9'),
    json.replace('"total_bytes":32','"total_bytes":32.0'),json.replace('"device_index":0','"device_index":1e0'),
    json.slice(1),new Uint8Array([0x80,0x80])]){
    await assert.rejects(readStream(new Blob([input])));
  }
  let attempted=false;
  await assert.rejects(readStream({size:STREAM_LIMIT+1,arrayBuffer(){attempted=true;}}));
  assert.equal(attempted,false);
});

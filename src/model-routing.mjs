const unit=2**30;
const pin=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const bytes=n=>Number.isSafeInteger(n)&&n>=0;
const memory=(free,total)=>bytes(free)&&bytes(total)&&total>0&&free<=total;
const resident=(m,r)=>r?.name===m.name&&r.digest===m.digest&&memory(r.size_vram,r.size);

export function rankModels(models,live,sample,ram,vram,roles,prefs,resumeDigest){
  if(!memory(sample?.available,sample?.total)||!Number.isInteger(ram)||ram<2||ram>256||
    !Number.isInteger(vram)||vram<0||vram>128)throw Error("Invalid memory snapshot.");
  const video=sample.gpu;
  const gpuOk=!vram||(Array.isArray(video)&&memory(video[0],video[1])&&video[0]>=vram*unit);
  return models.map((m,index)=>{
    const required=m.bytes+(ram+2)*unit;
    const hold=!pin(m.digest)||!bytes(m.bytes)||!m.bytes||!bytes(required)?"Unknown identity or size":
      resumeDigest&&m.digest!==resumeDigest?"Different recovery fingerprint":
      !gpuOk?"VRAM minimum unconfirmed":required>sample.available?"RAM below estimate":null;
    const matches=live?.filter(r=>resident(m,r))??[];
    const running=matches.length===1?matches[0]:null;
    const votes=roles.filter(role=>prefs.get(role)===m.digest).length;
    const warm=!!running&&Number.isInteger(running.context_length)&&running.context_length>=8192;
    return {m,index,hold,running,votes,warm,required};
  }).sort((a,b)=>Number(!!a.hold)-Number(!!b.hold)||b.votes-a.votes||
    Number(b.warm)-Number(a.warm)||a.required-b.required||a.index-b.index);
}

export function metrics(runtime,plan){
  if(runtime?.provider!=="ollama_loopback"||runtime.requested_context_tokens!==8192)return null;
  const r=runtime.provider_reported_residency;
  const speed=runtime.generation_tokens_per_second;
  const shown=(n,label)=>bytes(n)?n+" "+label:"unknown";
  return [
    "First text "+shown(runtime.first_text_ms,"ms"),
    "Wall "+shown(runtime.request_wall_ms,"ms"),
    Number.isFinite(speed)&&speed>0?speed.toFixed(2)+" tokens/s":"Rate unknown",
    resident({name:plan.model,digest:plan.digest},r)?
      "Provider VRAM "+(r.size_vram/unit).toFixed(2)+" of "+(r.size/unit).toFixed(2)+" GiB resident":"Residency unknown"
  ].join(" · ");
}

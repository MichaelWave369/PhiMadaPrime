const hash=v=>typeof v==="string"&&/^[0-9a-f]{64}$/.test(v);
const specialists=["designer","architect","composer","engineer","animator","sculptor","developer","scientist","orchestrator"];

export function checkCatalog(c){
  if(c?.authority!=="none"||c.backend!=="rust-cpu"||c.registry?.schema!=="phimada.foundry.registry.v1"||
    c.registry.authority!=="none"||!hash(c.registry.worker_sha256)||!hash(c.registry.native_sha256)||
    !Array.isArray(c.models)||c.models.length!==9||
    !specialists.every(id=>c.models.some(m=>m.id===id&&hash(m.manifest?.checkpoint_sha256)&&m.example)))
    throw Error("Bundled registry cannot be verified.");
  return c;
}

export function checkPair(r,p){
  const j=r?.job_receipt,t=r?.trials;
  if(r?.schema!=="phimada.research.pair.v1"||r.authority!=="none"||r.backend!=="rust-cpu"||
    j?.lane!=="foundry"||j.outcome!=="succeeded"||j.cancel_requested!==false||!j.job_id||
    !hash(r.example_sha256)||!Object.keys(p).every(k=>r.plan?.[k]===p[k])||
    !Array.isArray(t)||t.length!==2||!t.every(x=>hash(x.artifact_sha256)&&Number.isSafeInteger(x.elapsed_us)&&x.elapsed_us>=0)||
    r.matched!==(t[0].artifact_sha256===t[1].artifact_sha256))
    throw Error("Incomplete or mismatched trial evidence. No result accepted.");
  return r;
}

export function archive(view){
  const d=view?.datasets?.[0],e=view?.experiment,r=e?.report,metric="sampling_policy_mae";
  const scores=["candidate","inherited","ridge"].map(k=>r?.comparison?.[k]?.[metric]);
  if(!hash(view?.head)||!hash(e?.reportSha256)||!hash(e.manifestSha256)||!hash(d?.trainSha256)||!hash(d.holdoutSha256)||
    d.overlap!==0||d.holdoutCount!==144||r?.holdout_count!==144||r.authority!=="none"||
    r.primary_metric!==metric||r.lower_is_better!==true||!scores.every(x=>Number.isFinite(x)&&x>=0))
    throw Error("Archived comparison unavailable or inconsistent.");
  return {dataset:d,scores,experiment:e,head:view.head};
}

export function proposal(desk,model,catalog,training){
  if(!Number.isInteger(desk)||desk<1||desk>12)throw Error("Unknown desk");
  const base={schema:"phimada.experiment.proposal.v1",authority:"none",desk};
  if(training)return {...base,kind:"sampling-training-review",backend:"CPU",passes:80,train:96,holdout:24,
    dataset:"2090f91618e51eff11966b200ddf1b3e33252eac6e56c01fa058a24797f73acb",
    hypothesis:"The fitted model lowers normalized holdout error against the training mean.",
    route:"Cognitive Foundry · separate registration and training required"};
  checkCatalog(catalog);
  if(!catalog.models.includes(model))throw Error("Select a bundled checkpoint.");
  return {...base,kind:"repeatability",hypothesis:"Two bundled example runs yield the same artifact SHA-256.",
    trials:2,example:model.example,plan:{desk,specialist:model.id,checkpoint:model.manifest.checkpoint_sha256,
      engine:catalog.registry.native_sha256,worker:catalog.registry.worker_sha256}};
}

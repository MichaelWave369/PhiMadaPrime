//! Private Dream Desk custody. Reuses ORI/Continuum's bounded file and digest
//! primitives, not its experience ledger or memory promotion policy.
use crate::{office_admission::{Lane, Outcome, Receipt}, ori_continuum::{hex, sha256},
            ori_memory::{publish_new, read_bounded, safe_meta}, DeviceMode};
use serde::{de::DeserializeOwned, Deserialize, Serialize};
use serde_json::Value;
use std::{fs, path::{Path, PathBuf}, time::{SystemTime, UNIX_EPOCH}};

const DIR: &str = "dream-desk-v1";
const VERSION: &str = "phimada.dream-desk.history.v1";
pub(crate) const MAX_JOBS: usize = 64;
const MAX_RESULT: usize = 1_100_000;
const MAX_REQUEST: usize = 64 * 1024;
type Res<T> = Result<T, String>;

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct Request {
    pub session_id: String,
    pub role: String,
    pub model: String,
    pub idea: String,
    pub output_tokens: u32,
    pub mode: DeviceMode,
    // Omission preserves the exact canonical v1 bytes of existing Dream receipts.
    #[serde(default, skip_serializing_if="Option::is_none")]
    pub settings: Option<crate::local_runtime::Settings>,
}
#[derive(Debug, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct Start {
    job_id: String,
    requested_unix_ms: u64,
    request: Request,
}
#[derive(Debug, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct Finish {
    start_sha256: String,
    admission: Receipt,
    proposal: Option<Value>,
    error: Option<String>,
}
#[derive(Debug, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
struct Record<T> {
    schema: String,
    sha256: String,
    data: T,
}

#[derive(Serialize)]
pub struct Summary {
    job_id: String,
    pub(crate) session_id: String,
    requested_unix_ms: u64,
    role: String,
    model: String,
    outcome: String,
    has_proposal: bool,
}

fn io(_: std::io::Error) -> String { "Dream Desk history is unavailable or incomplete.".into() }
fn seal<T: Serialize>(data: T) -> Res<Record<T>> {
    let raw=serde_json::to_vec(&data).map_err(|_|"Dream Desk record serialization refused.")?;
    Ok(Record { schema:VERSION.into(), sha256:hex(&sha256(&raw)), data })
}
fn verify<T: DeserializeOwned+Serialize>(raw: &[u8]) -> Res<Record<T>> {
    let item:Record<T>=serde_json::from_slice(raw).map_err(|_|"Dream Desk record is malformed.")?;
    let canonical=serde_json::to_vec(&item.data).map_err(|_|"Dream Desk record serialization refused.")?;
    if item.schema!=VERSION || item.sha256!=hex(&sha256(&canonical))
        || serde_json::to_vec(&item).map_err(|_|"Dream Desk record serialization refused.")? != raw {
        return Err("Dream Desk record fingerprint or canonical bytes differ.".into());
    }
    Ok(item)
}
fn directory(root:&Path, create:bool) -> Res<Option<PathBuf>> {
    if !safe_meta(root).map_err(io)?.is_dir() { return Err("Dream Desk profile must be a local directory.".into()); }
    let dir=root.join(DIR);
    if create {
        match fs::create_dir(&dir) {
            Ok(())=>{},
            Err(e) if e.kind()==std::io::ErrorKind::AlreadyExists=>{},
            Err(e)=>return Err(io(e)),
        }
    }
    match safe_meta(&dir) {
        Ok(m) if m.is_dir()=>Ok(Some(dir)),
        Err(e) if e.kind()==std::io::ErrorKind::NotFound && !create=>Ok(None),
        _=>Err("Dream Desk history directory is not a local directory.".into())
    }
}
fn valid_id(id:&str)->bool {
    id.len()==36 && id.bytes().enumerate().all(|(i,c)|
        if [8,13,18,23].contains(&i) { c==b'-' } else { c.is_ascii_digit() || (b'a'..=b'f').contains(&c) })
}
pub(crate) fn validate_request(r:&Request)->Res<()> {
    if !valid_id(&r.session_id) || r.model.is_empty() || r.model.len()>160 || r.model.chars().any(char::is_control) {
        return Err("Dream Desk session or installed model identifier refused.".into());
    }
    if let Some(s)=&r.settings { s.validate(r.output_tokens)?; }
    crate::dream_request_valid(&r.role,&r.idea,r.output_tokens)
}
fn slot(dir:&Path,id:&str,kind:&str)->PathBuf { dir.join(format!("{id}.{kind}.json")) }
fn ids(dir:&Path)->Res<Vec<String>> {
    let mut starts=std::collections::BTreeSet::new();
    let mut finishes=std::collections::BTreeSet::new();
    for (i,r) in fs::read_dir(dir).map_err(io)?.enumerate() {
        if i>=MAX_JOBS*2+16 {return Err("Dream Desk history safety bound reached.".into());}
        let name=r.map_err(io)?.file_name().into_string().map_err(|_|"Invalid Dream Desk history filename.")?;
        if name.starts_with(".pending-") && name.ends_with(".tmp") {continue;}
        if let Some(id)=name.strip_suffix(".start.json").filter(|x|valid_id(x)) { starts.insert(id.to_string()); }
        else if let Some(id)=name.strip_suffix(".finish.json").filter(|x|valid_id(x)) { finishes.insert(id.to_string()); }
        else {return Err("Unexpected file in Dream Desk history.".into());}
    }
    if starts.len()>MAX_JOBS || !finishes.is_subset(&starts) {return Err("Dream Desk history has a gap or exceeds its bounds.".into());}
    Ok(starts.into_iter().collect())
}
fn read_start(dir:&Path,id:&str)->Res<Record<Start>> {
    let start:Record<Start>=verify(&read_bounded(&slot(dir,id,"start"),MAX_REQUEST)?)?;
    if !valid_id(id)||start.data.job_id!=id {return Err("Dream Desk job ID mismatch.".into());}
    validate_request(&start.data.request)?;
    Ok(start)
}
fn check_finish(start:&Record<Start>,f:&Finish)->Res<()> {
    if f.start_sha256!=start.sha256 || f.admission.job_id!=start.data.job_id
        || f.admission.schema!="phimada.admission.receipt.v1" || f.admission.lane!=Lane::Ollama
        || (f.admission.outcome==Outcome::Succeeded)!=f.proposal.is_some() {
        return Err("Dream Desk finish does not bind the recorded request and admission.".into());
    }
    if let Some(p)=&f.proposal {
        if let Some(settings)=&start.data.request.settings {
            if p["observed_model_digest"]!=settings.digest || p["runtime"]["requested_context_tokens"]!=settings.context {
                return Err("Dream Desk model or context differs from the reviewed request.".into());
            }
        }
        if p["role"]!=start.data.request.role || p["model"]!=start.data.request.model
            || p["requested_tokens"]!=start.data.request.output_tokens
            || p["runtime"]["mode"]!=serde_json::to_value(start.data.request.mode).map_err(|_|"Invalid mode")?
            || p["response"].as_str().is_none()
            || p["classification"]!="OLLAMA_RESPONSE_UNVERIFIED_PROPOSAL"
            || p["dispatch_authority"]!=false || p["merge_authority"]!=false {
            return Err("Dream Desk proposal changed scope or claims authority.".into());
        }
    }
    Ok(())
}
fn read_finish(dir:&Path,id:&str,start:&Record<Start>)->Res<Option<Record<Finish>>> {
    let path=slot(dir,id,"finish");
    match safe_meta(&path) {
        Err(e) if e.kind()==std::io::ErrorKind::NotFound=>Ok(None),
        Err(e)=>Err(io(e)),
        _=>{
            let f:Record<Finish>=verify(&read_bounded(&path,MAX_RESULT)?)?;
            check_finish(start,&f.data)?;
            Ok(Some(f))
        }
    }
}
fn save<T:Serialize>(path:&Path,value:T,max:usize)->Res<()> {
    let raw=serde_json::to_vec(&seal(value)?).map_err(|_|"Dream Desk record serialization refused.")?;
    if raw.len()>max {return Err("Dream Desk record exceeds the storage bound.".into());}
    publish_new(path,&raw)
}
/// Call under the existing OfficeAdmission single-flight guard, before provider I/O.
pub fn reserve(root:&Path,id:&str,r:Request)->Res<()> {
    if !valid_id(id) {return Err("Invalid Dream Desk job ID.".into());}
    validate_request(&r)?;
    let dir=directory(root,true)?.ok_or("Dream Desk history unavailable.")?;
    let existing=ids(&dir)?;
    if existing.len()>=MAX_JOBS || existing.iter().any(|x|x==id) {
        return Err("Dream Desk history is full or this request ID was already used. No model request sent.".into());
    }
    let now=SystemTime::now().duration_since(UNIX_EPOCH).map_err(|_|"Clock unavailable.")?.as_millis() as u64;
    save(&slot(&dir,id,"start"),Start{job_id:id.into(),requested_unix_ms:now,request:r},MAX_REQUEST)
}
pub fn finish(root:&Path,id:&str,admission:Receipt,proposal:Option<Value>,error:Option<String>)->Res<()> {
    if !valid_id(id) {return Err("Invalid Dream Desk job ID.".into());}
    let dir=directory(root,false)?.ok_or("Dream Desk history unavailable.")?;
    let start=read_start(&dir,id)?;
    let data=Finish{start_sha256:start.sha256.clone(),admission,proposal,error};
    check_finish(&start,&data)?;
    save(&slot(&dir,id,"finish"),data,MAX_RESULT)
}
pub fn list(root:&Path,active_id:Option<&str>)->Res<Vec<Summary>> {
    let Some(dir)=directory(root,false)? else {return Ok(Vec::new());};
    let mut rows=Vec::new();
    for id in ids(&dir)? {
        let start=read_start(&dir,&id)?;
        let finish=read_finish(&dir,&id,&start)?;
        let outcome=match &finish {
            Some(f)=>serde_json::to_value(f.data.admission.outcome).map_err(|_|"Invalid outcome.")?
                .as_str().ok_or("Invalid outcome.")?.to_string(),
            None if active_id==Some(id.as_str())=>"in_progress".into(),
            None=>"interrupted_unconfirmed".into(),
        };
        let d=start.data;
        rows.push(Summary{job_id:id,session_id:d.request.session_id,requested_unix_ms:d.requested_unix_ms,
            role:d.request.role,model:d.request.model,outcome,
            has_proposal:finish.is_some_and(|f|f.data.proposal.is_some())});
    }
    rows.sort_by(|a,b|b.requested_unix_ms.cmp(&a.requested_unix_ms).then_with(||a.job_id.cmp(&b.job_id)));
    Ok(rows)
}
pub fn recover(root:&Path,id:&str)->Res<Value> { recover_inner(root,id,false) }

/// Retain the exact bytes used to fingerprint Dream Desk data, without changing
/// existing portable exports or accessing the provider.
pub fn recover_education(root:&Path,id:&str)->Res<Value> { recover_inner(root,id,true) }

fn recover_inner(root:&Path,id:&str,education:bool)->Res<Value> {
    if !valid_id(id) {return Err("Invalid Dream Desk job ID.".into());}
    let dir=directory(root,false)?.ok_or("Dream Desk history unavailable.")?;
    let start=read_start(&dir,id)?;
    let finish=read_finish(&dir,id,&start)?;
    let mut packet=serde_json::json!({"schema":"phimada.dream-desk.portable.v1","authority":"none",
        "start":start,"finish":finish, "missing_finish":"If missing, no proposal or successful completion is asserted."});
    if education {
        let start_json=serde_json::to_string(&start.data).map_err(|_|"Educational witness serialization failed.")?;
        let finish_json=finish.as_ref().map(|f|serde_json::to_string(&f.data)).transpose()
            .map_err(|_|"Educational witness serialization failed.")?;
        packet["education_witness"]=serde_json::json!({"start_json":start_json,"finish_json":finish_json});
    }
    Ok(packet)
}
pub fn export(root:&Path,id:&str,to:&Path)->Res<String> {
    let bundle=recover(root,id)?;
    let bytes=serde_json::to_vec_pretty(&bundle).map_err(|_|"Invalid Dream Desk export.")?;
    publish_new(to,&bytes)?;
    Ok(hex(&sha256(&bytes)))
}

/// Explicit human handoff. Only the operator's objective and receipt reference
/// cross into the Round Table. Raw model output is not placed in model context.
pub fn stage_review(root:&Path,id:&str,objective:&str)->Res<crate::round_table::View> {
    if objective.trim().is_empty() || objective.len()>900 || objective.chars().any(char::is_control) {
        return Err("Supply a review objective on one line (up to 900 UTF-8 bytes).".into());
    }
    let packet=recover(root,id)?;
    let finish=&packet["finish"];
    if finish["data"]["proposal"]["completion"]!="STOP_REPORTED" {
        return Err("Only a retained proposal with a reported normal stop may be staged; review partial proposals in Dream Desk.".into());
    }
    let sha=finish["sha256"].as_str().ok_or("Missing Dream Desk receipt fingerprint.")?;
    let scope=format!("{}\n\nDream Desk receipt SHA-256: {sha}. Reference only; no execution authority.",objective.trim());
    if let Ok(existing)=crate::round_table::open(root,id) {
        if existing.objective!=scope || existing.title!="Dream Desk review" {
            return Err("A different Round Table review is already bound to this request.".into());
        }
        return Ok(existing);
    }
    crate::round_table::create(root,id,"Dream Desk review".into(),scope)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::office_admission::OfficeAdmission;
    const ID:&str="00000000-0000-4000-8000-000000000001";
    const NEXT:&str="00000000-0000-4000-8000-000000000002";
    fn request()->Request {
        Request{session_id:ID.into(),role:"brainc".into(),model:"qwen3:4b".into(),
            idea:"Synthetic library cards".into(),output_tokens:2048,mode:DeviceMode::Cpu,settings:None}
    }
    fn tmp()->PathBuf {
        let d=std::env::temp_dir().join(format!("dream-test-{}-{}",std::process::id(),
            SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos()));
        fs::create_dir(&d).unwrap(); d
    }
    #[test]
    fn recover_and_export_exact_raw_without_grant_or_overwrite() {
        let root=tmp(); let a=OfficeAdmission::default();
        let job=a.begin(&root,Lane::Ollama,ID).unwrap(); reserve(&root,ID,request()).unwrap();
        let raw="**Plan**\r\n\r\n|A|B|\n";
        let p=serde_json::json!({"role":"brainc","model":"qwen3:4b","requested_tokens":2048,
            "classification":"OLLAMA_RESPONSE_UNVERIFIED_PROPOSAL","runtime":{"mode":"cpu"},"completion":"STOP_REPORTED",
            "response":raw,"dispatch_authority":false,"merge_authority":false});
        finish(&root,ID,job.finish(Outcome::Succeeded).unwrap(),Some(p),None).unwrap();
        assert!(reserve(&root,ID,request()).is_err());
        drop(a);
        let data=recover(&root,ID).unwrap();
        let mut with_witness=recover_education(&root,ID).unwrap();
        let witness=with_witness.as_object_mut().unwrap().remove("education_witness").unwrap();
        assert_eq!(with_witness,data);
        for name in ["start","finish"] {
            let field=format!("{name}_json");
            let raw=witness[field.as_str()].as_str().unwrap();
            assert_eq!(serde_json::from_str::<Value>(raw).unwrap(),data[name]["data"]);
            assert_eq!(hex(&sha256(raw.as_bytes())),data[name]["sha256"].as_str().unwrap());
        }
        assert_eq!(data["finish"]["data"]["proposal"]["response"],raw);
        assert_eq!(data["authority"],"none");
        let path=root.join("export.json");
        let digest=export(&root,ID,&path).unwrap();
        assert_eq!(digest,hex(&sha256(&fs::read(&path).unwrap())));
        assert!(export(&root,ID,&path).is_err());
        let review=stage_review(&root,ID,"Compare stable sort approaches").unwrap();
        assert_eq!(review.rows.len(),1);
        assert!(review.objective.contains(data["finish"]["sha256"].as_str().unwrap()));
        assert!(!review.objective.contains("**Plan**"));
        assert_eq!(review.head,stage_review(&root,ID,"Compare stable sort approaches").unwrap().head);
        assert!(stage_review(&root,ID,"Different scope").is_err());
        fs::remove_dir_all(root).unwrap();
    }
    #[test]
    fn interruption_never_readmits_old_id_or_invents_output() {
        let root=tmp();
        reserve(&root,ID,request()).unwrap();
        assert_eq!(list(&root,Some(ID)).unwrap()[0].outcome,"in_progress");
        assert_eq!(list(&root,None).unwrap()[0].outcome,"interrupted_unconfirmed");
        assert!(reserve(&root,ID,request()).is_err());
        assert!(recover(&root,ID).unwrap()["finish"].is_null());
        assert!(stage_review(&root,ID,"Do not promote an interrupted request").is_err());
        reserve(&root,NEXT,request()).unwrap();
        assert_eq!(list(&root,None).unwrap().len(),2);
        let path=slot(&root.join(DIR),ID,"start");
        let text=fs::read_to_string(&path).unwrap().replace("Synthetic","Changed");
        fs::write(path,text).unwrap();
        assert!(list(&root,None).is_err());
        assert!(recover(&root,ID).is_err());
        fs::remove_dir_all(root).unwrap();
    }
}

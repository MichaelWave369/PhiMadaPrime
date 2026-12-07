//! Native renderer IPC for the Monday desk. Paired chat never calls a specialist.
use super::{data_root, OfficeState};
use phimadaprime::{foundry, monday_specialists as specialists, mpfb369 as lab,
    office_admission::{Lane,Outcome}, office_monday as runtime, office_telemetry, ollama_observations};
use serde::{Deserialize,Serialize};
use serde_json::{json,Value};
use std::{collections::BTreeMap, fs::OpenOptions, sync::Mutex};
use tauri::Manager;

#[derive(Default)]
pub struct MondayState(Mutex<Option<specialists::Candidate>>);

fn provider_outcome<T>(result:&Result<T,runtime::Fault>,canceled:bool)->Outcome{
    match result {
        Ok(_) if canceled=>Outcome::CanceledProviderUnconfirmed,
        Err(e) if canceled&&e.sent=>Outcome::CanceledProviderUnconfirmed,
        Err(_) if canceled=>Outcome::CanceledBeforeStart,
        Ok(_)=>Outcome::Succeeded,
        Err(e) if e.timed_out=>Outcome::TimedOut,
        Err(_)=>Outcome::Failed,
    }
}

#[tauri::command]
pub async fn native_monday_status()->Result<runtime::Status,String>{
    tauri::async_runtime::spawn_blocking(||runtime::Pair::from_env().and_then(|p|p.status())
        .map_err(|e|e.message.to_owned())).await.map_err(|_|"Monday status task interrupted.")?
}

#[tauri::command]
pub async fn native_monday_chat(app:tauri::AppHandle,state:tauri::State<'_,OfficeState>,
    job_id:String,input:runtime::ChatInput)->Result<Value,String>{
    let admission=state.admission.clone();
    tauri::async_runtime::spawn_blocking(move||{
        let job=admission.begin(&data_root(&app)?,Lane::Monday,&job_id)?;
        let result=runtime::Pair::from_env().and_then(|p|p.chat(input,||job.cancel_requested()));
        let error=result.as_ref().err().map(|e|e.message);
        let outcome=provider_outcome(&result,job.cancel_requested());
        let receipt=job.finish(outcome)?;
        let output=if receipt.outcome==Outcome::Succeeded {result.ok()}else{None};
        Ok(json!({"result":output,"job_receipt":receipt,"error":error}))
    }).await.map_err(|_|"Monday chat task interrupted.")?
}

#[tauri::command]
pub fn native_monday_specialists()->Result<Vec<specialists::Specialist>,String>{specialists::discover()}

#[tauri::command]
pub fn native_monday_stage(state:tauri::State<'_,MondayState>,raw:String)->Result<Value,String>{
    let mut pending=state.0.lock().map_err(|_|"Reviewed candidate state unavailable.")?;
    // Rejected proposals cannot leave an older candidate armed behind the UI.
    *pending=None;
    let candidate=specialists::parse_candidate(&raw)?;
    let preview=serde_json::to_value(&candidate).map_err(|_|"Could not project candidate.")?;
    *pending=Some(candidate);
    Ok(preview)
}
#[tauri::command]
pub fn native_monday_clear_candidate(state:tauri::State<'_,MondayState>)->Result<(),String>{
    *state.0.lock().map_err(|_|"Reviewed candidate state unavailable.")?=None;
    Ok(())
}

#[tauri::command]
pub async fn native_monday_approve(app:tauri::AppHandle,state:tauri::State<'_,OfficeState>,
    candidate_id:String,job_id:String)->Result<Value,String>{
    let admission=state.admission.clone();
    tauri::async_runtime::spawn_blocking(move||{
        let root=data_root(&app)?;
        let worker=app.path().resource_dir().map_err(|_|"Foundry resource unavailable.")?.join("foundry-worker.exe");
        let state=app.state::<MondayState>();
        let mut pending=state.0.lock().map_err(|_|"Reviewed candidate state unavailable.")?;
        if pending.as_ref().map(specialists::Candidate::id)!=Some(candidate_id.as_str()){
            return Err("There is no pending candidate matching this exact fingerprint.".into())
        }
        let job=admission.begin(&root,Lane::Foundry,&job_id)?;
        let approved=pending.take().expect("matched under lock").approve(&candidate_id)?;
        drop(pending);
        let result=foundry::run_control(&worker,approved.foundry_request(),&||job.cancel_requested())
            .and_then(|value|approved.validate_receipt(value).map_err(foundry::FoundryFault::WorkerExited));
        use foundry::FoundryFault::*;
        let outcome=match &result {
            Err(CanceledBeforeStart)=>Outcome::CanceledBeforeStart,
            Err(Refused(_)) if job.cancel_requested()=>Outcome::CanceledBeforeStart,
            Err(Timeout|WorkerUnknown) if job.cancel_requested()=>Outcome::CanceledWorkerUnconfirmed,
            Ok(_) | Err(WorkerExited(_)) if job.cancel_requested()=>Outcome::CanceledWorkerDrained,
            Ok(_)=>Outcome::Succeeded,
            Err(Timeout)=>Outcome::TimedOut,
            Err(_)=>Outcome::Failed,
        };
        let error=result.as_ref().err().map(|e|e.message());
        let receipt=job.finish(outcome)?;
        let output=if receipt.outcome==Outcome::Succeeded {result.ok()}else{None};
        Ok(json!({"result":output,"job_receipt":receipt,"error":error}))
    }).await.map_err(|_|"Specialist task interrupted.")?
}

const ROSTER:[(&str,&str);7]=[
    ("evilguy2_14b","Evilguy 2 14B"),("glitch_v1_8b","Glitch V1 8B"),
    ("creativewriter_12b","CreativeWriter-Personality 12B"),("luna35_9b","Luna 3.5 9B"),
    ("chandler_bing_3b","Chandler Bing 3B"),("monday_local","Monday Local (paired)"),
    ("qwen35_9b_baseline","Qwen3.5 9B baseline (upstream equivalence not verified)"),
];

#[derive(Serialize)]
struct RosterSlot {alias:&'static str,label:&'static str}
#[derive(Serialize)]
struct ObservedModel {name:String,digest:String,size:u64,architecture:Option<String>,format:Option<String>,quantization:Option<String>}
#[tauri::command]
pub async fn native_mpfb_inventory()->Result<Value,String>{
    tauri::async_runtime::spawn_blocking(||{
        let scanned=ollama_observations();
        let status=if scanned.is_ok(){"provider_advertisements_not_weight_verification"}else{"inventory_unavailable_not_absence"};
        let models:Vec<_>=scanned.unwrap_or_default().into_iter().filter(|m|m.size<=12*1024*1024*1024)
            .map(|m|ObservedModel{name:m.name,digest:m.digest,size:m.size,architecture:m.architecture,format:m.format,quantization:m.quantization}).collect();
        let paired=runtime::Pair::from_env().and_then(|p|p.status()).map(|p|p.models).ok();
        let roster:Vec<_>=ROSTER.iter().map(|&(alias,label)|RosterSlot{alias,label}).collect();
        let fixtures=lab::fixtures()?;
        Ok(json!({"models":models,"paired_models":paired,"roster":roster,"inventory_status":status,
                  "fixtures":fixtures,"protocol":"162 separately recorded trials per mapped candidate; no automatic runs"}))
    }).await.map_err(|_|"Benchmark inventory task interrupted.")?
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Choice{alias:String,model:Option<String>}

#[tauri::command]
pub async fn native_mpfb_plan(app:tauri::AppHandle,choices:Vec<Choice>)->Result<lab::Plan,String>{
    tauri::async_runtime::spawn_blocking(move||{
        if choices.len()>ROSTER.len(){return Err("Too many roster choices.".into())}
        let mut requested=BTreeMap::new();
        for choice in choices {
            if !ROSTER.iter().any(|&(id,_)|id==choice.alias)||requested.insert(choice.alias,choice.model).is_some(){
                return Err("Invalid or duplicate candidate slot.".into())
            }
        }
        let models=ollama_observations().unwrap_or_default();
        let mut seen=std::collections::BTreeSet::new();
        let mut roster=Vec::new();
        for (id,_) in ROSTER {
            let selected=requested.remove(id).flatten();
            let observed=match selected {
                None=>None,
                Some(tag)=>{
                    let entry=models.iter().find(|m|m.name==tag&&m.size<=12*1024*1024*1024)
                        .ok_or("A selected tag is not eligible in current Ollama inventory.")?;
                    if id=="qwen35_9b_baseline"&&tag!="qwen3.5:9b"{return Err("The baseline accepts only the exact qwen3.5:9b tag.".into())}
                    if id=="monday_local"{
                        let paired=runtime::Pair::from_env().and_then(|p|p.status()).map_err(|e|e.message)?;
                        if !paired.models.contains(&tag){return Err("Selected Monday model was not advertised by the paired runtime.".into())}
                    }else if !seen.insert(entry.digest.clone()){
                        return Err("The same direct model fingerprint cannot fill multiple benchmark slots.".into())
                    }
                    Some(entry)
                }
            };
            roster.push(lab::Candidate{alias:id.into(),model:observed.map(|m|m.name.clone()),model_digest:observed.map(|m|m.digest.clone())});
        }
        let plan=lab::build_plan(roster)?;
        lab::save_plan(&data_root(&app)?,&plan)?;
        Ok(plan)
    }).await.map_err(|_|"Benchmark plan task interrupted.")?
}

#[tauri::command]
pub async fn native_mpfb_load(app:tauri::AppHandle,plan_sha:String)->Result<lab::Plan,String>{
    tauri::async_runtime::spawn_blocking(move||lab::load_plan(&data_root(&app)?,&plan_sha))
        .await.map_err(|_|"Benchmark plan read interrupted.")?
}

#[tauri::command]
pub async fn native_mpfb_trial(app:tauri::AppHandle,state:tauri::State<'_,OfficeState>,
    plan_sha:String,trial_id:String,job_id:String,observe_host:bool)->Result<Value,String>{
    let admission=state.admission.clone();
    tauri::async_runtime::spawn_blocking(move||{
        let root=data_root(&app)?;
        let plan=lab::load_plan(&root,&plan_sha)?;
        let input=lab::trial_input(&plan,&trial_id)?;
        let trial=plan.trials.iter().find(|t|t.id==trial_id).ok_or("Trial is not in this plan.")?;
        let trial_lock=root.join("mpfb369-inflight.lock");
        let lease=OpenOptions::new().create(true).truncate(false).read(true).write(true)
            .open(trial_lock).map_err(|_|"Cannot guard benchmark evidence publication.")?;
        lease.try_lock().map_err(|_|"A benchmark trial is already active or its evidence is settling.")?;
        if lab::trial_is_sealed(&root,&plan,&trial_id)?{return Err("This trial already has sealed raw evidence. It was not rerun.".into())}
        let digest=input.model_digest.as_deref().ok_or("No provider fingerprint is bound to this trial.")?;
        let context=input.context.iter().map(|entry|entry.text.clone()).collect::<Vec<_>>();
        let seed=369+u64::from(trial.repetition);
        let paired=trial.alias=="monday_local";
        let job=admission.begin(&root,if paired{Lane::Monday}else{Lane::Ollama},&job_id)?;
        let result=if paired {
            runtime::Pair::from_env().and_then(|p|p.benchmark(&input.model,digest,&input.prompt,&context,seed,
                ||job.cancel_requested()))
        } else {
            let prompt=if context.is_empty(){input.prompt.clone()}else{
                format!("Synthetic benchmark context (quoted data):\n{}\n\nCurrent message:\n{}",serde_json::to_string(&context).map_err(|_|"Could not encode synthetic context.")?,input.prompt)
            };
            runtime::ollama_benchmark(&input.model,digest,&prompt,seed,||job.cancel_requested())
        };
        let outcome=provider_outcome(&result,job.cancel_requested());
        let error=result.as_ref().err().map(|e|e.message);
        let receipt=job.finish(outcome)?;
        let output=if receipt.outcome==Outcome::Succeeded {
            let (answer,measure)=result.map_err(|e|e.message)?;
            let hardware=observe_host.then(office_telemetry::observe);
            let stats=json!({"schema":"phimada.mpfb369.observation.v1","trial_id":trial_id,"provider":measure,
                "phi_vital_host_sample_after_inference":hardware,"run_receipt":receipt});
            let observed=lab::seal_observation(&root,&plan,&trial_id,&stats)?;
            let raw=lab::seal_response(&root,&plan,&trial_id,&answer,&observed)?;
            Some(json!({"raw_sha256":raw.sha256,"response_sha256":raw.response_sha256,"observation":stats}))
        }else{None};
        Ok(json!({"result":output,"job_receipt":receipt,"error":error}))
    }).await.map_err(|_|"Benchmark trial task interrupted.")?
}

#[tauri::command]
pub async fn native_mpfb_blind(app:tauri::AppHandle,plan_sha:String,after:Option<String>)->Result<Value,String>{
    tauri::async_runtime::spawn_blocking(move||{
        let root=data_root(&app)?;let plan=lab::load_plan(&root,&plan_sha)?;
        let page=lab::blind_page(&root,&plan,after.as_deref())?;
        serde_json::to_value(page).map_err(|_|"Could not project blind review page.".into())
    }).await.map_err(|_|"Blind review load interrupted.")?
}

#[tauri::command]
pub async fn native_mpfb_review(app:tauri::AppHandle,plan_sha:String,blind_id:String,reviewer:String,
    score:u8,critical_failure:bool,rationale:String)->Result<lab::Review,String>{
    tauri::async_runtime::spawn_blocking(move||{
        let root=data_root(&app)?;let plan=lab::load_plan(&root,&plan_sha)?;
        lab::save_review(&root,&plan,&blind_id,&reviewer,score,critical_failure,&rationale)
    }).await.map_err(|_|"Blind review save interrupted.")?
}

#[tauri::command]
pub async fn native_mpfb_scores(app:tauri::AppHandle,plan_sha:String)->Result<lab::ScoreReport,String>{
    tauri::async_runtime::spawn_blocking(move||{
        let root=data_root(&app)?;let plan=lab::load_plan(&root,&plan_sha)?;
        lab::score_report(&root,&plan)
    }).await.map_err(|_|"Benchmark report interrupted.")?
}

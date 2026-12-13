//! Native review surface; intentionally no arbitrary training command or activation endpoint.
use super::ori_ipc::root;
use phimadaprime::cognitive_foundry::{self, Snapshot};
#[tauri::command]
pub async fn native_cognitive_snapshot(app: tauri::AppHandle) -> Result<Snapshot, String> {
    tauri::async_runtime::spawn_blocking(move || cognitive_foundry::snapshot(&root(&app)?))
        .await
        .map_err(|_| "Research snapshot interrupted.".to_string())?
}
#[tauri::command]
pub async fn native_cognitive_decide(
    app: tauri::AppHandle,
    head: String,
    decision: String,
    target: String,
    reason: String,
) -> Result<Snapshot, String> {
    tauri::async_runtime::spawn_blocking(move || {
        cognitive_foundry::decide(&root(&app)?, &head, &decision, &target, &reason)
    })
    .await
    .map_err(|_| "Research decision interrupted; reload state.".to_string())?
}

/// Only the pinned dataset and deterministic CPU routine. No paths or parameters.
#[tauri::command]
pub async fn native_sampling_lab(
    app: tauri::AppHandle,
    state: tauri::State<'_, super::OfficeState>,
    action: String,
    job_id: String,
) -> Result<serde_json::Value, String> {
    use phimadaprime::office_admission::{Lane, Outcome};
    let admission = state.admission.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let dir = root(&app)?;
        let job = admission.begin(&dir, Lane::Foundry, &job_id)?;
        let result = phimadaprime::sampling_lab::execute(&dir, &action, &|| job.cancel_requested());
        let outcome = if job.cancel_requested() {
            Outcome::CanceledWorkerDrained
        } else if result.is_err() {
            Outcome::Failed
        } else {
            Outcome::Succeeded
        };
        let receipt = job.finish(outcome)?;
        let error = result.as_ref().err().cloned();
        let value = if receipt.outcome == Outcome::Succeeded {
            result.ok()
        } else {
            None
        };
        Ok(serde_json::json!({"job_receipt":receipt, "result":value, "error":error}))
    })
    .await
    .map_err(|_| "Sampling interrupted. Reopen to verify any saved records.")?
}

#[tauri::command]
pub async fn native_research_pair(
    app: tauri::AppHandle,
    state: tauri::State<'_,super::OfficeState>,
    job_id: String,
    plan: phimadaprime::research::Plan,
)->Result<serde_json::Value,String>{
    #[cfg(windows)]
    {
        use std::sync::atomic::Ordering;
        use tauri::Manager;
        plan.validate()?;
        if option_env!("PHIMA_FOUNDRY_NATIVE_SHA256") != Some(plan.engine.as_str())
            || option_env!("PHIMA_FOUNDRY_WORKER_SHA256") != Some(plan.worker.as_str()) {
            return Err("Build fingerprints differ. Reload the catalog.".into());
        }
        let office=state.working.clone();
        let epoch=office.working_epoch()?;
        let admission=state.admission.clone();
        if state.picker.compare_exchange(false,true,Ordering::AcqRel,Ordering::Acquire).is_err(){
            return Err("Another confirmation or picker is open.".into());
        }
        let guard=super::Reset(state.picker.clone());
        tauri::async_runtime::spawn_blocking(move||{
            let message=format!("Desk {} · {}\nOne catalog check and two Rust CPU runs on the bundled example only. No training, uploads, project access or promotion.\n\nCheckpoint {}\nEvaluator {}\nWorker {}\n\nRun this pair now?",plan.desk,plan.specialist,plan.checkpoint,plan.engine,plan.worker);
            let approve=rfd::MessageDialog::new().set_title("ΦFoundry · Authorize repeatability test")
                .set_description(message).set_buttons(rfd::MessageButtons::YesNo)
                .show()==rfd::MessageDialogResult::Yes;
            drop(guard);
            if !approve{return Err("Benchmark declined. No trials started.".into())}
            let worker=app.path().resource_dir().map_err(|_|"Foundry resources unavailable.")?.join("foundry-worker.exe");
            phimadaprime::research::run(&root(&app)?,&worker,&office,epoch,&admission,&job_id,plan)
        }).await.map_err(|_|"Benchmark interrupted. No result accepted.")?
    }
    #[cfg(not(windows))]
    {
        let _=(app,state,job_id,plan);
        Err("Benchmark requires Windows Working Office.".into())
    }
}

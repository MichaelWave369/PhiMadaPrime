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

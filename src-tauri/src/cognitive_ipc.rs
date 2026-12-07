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

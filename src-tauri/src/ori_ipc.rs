use super::{OfficeState, Reset};
use phimadaprime::{
    office_admission::{Lane, Outcome},
    ori_memory::{self, Action, Experiment, ExportReceipt, View},
};
use serde_json::{json, Value};
use std::{path::PathBuf, sync::atomic::Ordering};

pub(crate) fn root(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    #[cfg(windows)]
    {
        use tauri::Manager;
        let p = app
            .path()
            .app_local_data_dir()
            .map_err(|_| "Native ORI data directory unavailable.")?;
        let existing = std::fs::symlink_metadata(&p).is_ok();
        super::validate_fixed_selection(&p, None, existing)?;
        return super::data_root(app);
    }
    #[cfg(not(windows))]
    super::data_root(app)
}
#[tauri::command]
pub async fn native_ori_view(app: tauri::AppHandle) -> Result<View, String> {
    tauri::async_runtime::spawn_blocking(move || ori_memory::view(&root(&app)?))
        .await
        .map_err(|_| "ORI view task interrupted.".to_string())?
}
#[tauri::command]
pub async fn native_ori_apply(
    app: tauri::AppHandle,
    expected_head: String,
    action: Action,
) -> Result<View, String> {
    tauri::async_runtime::spawn_blocking(move || {
        ori_memory::apply(&root(&app)?, &expected_head, action)
    })
    .await
    .map_err(|_| "ORI append interrupted. Reload before retrying.".to_string())?
}
#[tauri::command]
pub fn native_ori_experiments() -> Vec<Experiment> {
    ori_memory::experiments()
}
#[tauri::command]
pub async fn native_ori_backup(
    app: tauri::AppHandle,
    state: tauri::State<'_, OfficeState>,
) -> Result<Option<ExportReceipt>, String> {
    if state
        .picker
        .compare_exchange(false, true, Ordering::AcqRel, Ordering::Acquire)
        .is_err()
    {
        return Err("Another local file picker is open.".into());
    }
    let guard = Reset(state.picker.clone());
    #[cfg(windows)]
    {
        tauri::async_runtime::spawn_blocking(move || {
            let _guard = guard;
            let root = root(&app)?;
            let Some(dst) = rfd::FileDialog::new()
                .set_title("Save private ORI backup (unencrypted)")
                .set_file_name("ori-memory.oribak")
                .add_filter("ORI backup", &["oribak"])
                .save_file()
            else {
                return Ok(None);
            };
            super::validate_fixed_selection(&dst, Some("oribak"), false)?;
            // The chosen file must be outside the canonical store, including alternate Windows path spelling.
            let target_dir = dst
                .parent()
                .ok_or("Backup destination parent unavailable.")?
                .canonicalize()
                .map_err(|_| "Backup destination parent unavailable.")?;
            let store = root
                .canonicalize()
                .map_err(|_| "Native ORI directory unavailable.")?;
            if target_dir.to_string_lossy().to_lowercase() == store.to_string_lossy().to_lowercase()
                || target_dir.ancestors().any(|p| {
                    p.to_string_lossy()
                        .eq_ignore_ascii_case(&store.to_string_lossy())
                })
            {
                return Err("Choose a private directory outside the Office data tree.".into());
            }
            ori_memory::export(&root, &dst).map(Some)
        })
        .await
        .map_err(|_| "ORI backup task interrupted.".to_string())?
    }
    #[cfg(not(windows))]
    {
        let _ = (app, guard);
        Err("Choose the Windows Office build for native backup selection.".into())
    }
}
#[tauri::command]
pub async fn native_ori_restore(
    app: tauri::AppHandle,
    state: tauri::State<'_, OfficeState>,
    digest: String,
) -> Result<Option<View>, String> {
    if state
        .picker
        .compare_exchange(false, true, Ordering::AcqRel, Ordering::Acquire)
        .is_err()
    {
        return Err("Another local file picker is open.".into());
    }
    let guard = Reset(state.picker.clone());
    #[cfg(windows)]
    {
        tauri::async_runtime::spawn_blocking(move || {
            let _guard = guard;
            let root = root(&app)?;
            let Some(src) =
                super::pick_model_file("Recover into an empty ORI ledger", "ORI backup", "oribak")?
            else {
                return Ok(None);
            };
            ori_memory::restore(&root, &src, &digest).map(Some)
        })
        .await
        .map_err(|_| "ORI recovery task interrupted. Reload before retrying.".to_string())?
    }
    #[cfg(not(windows))]
    {
        let _ = (app, guard, digest);
        Err("Choose the Windows Office build for native recovery selection.".into())
    }
}
#[tauri::command]
pub async fn native_ori_deliberate(
    app: tauri::AppHandle,
    state: tauri::State<'_, OfficeState>,
    expected_head: String,
    role: String,
    model: String,
    question: String,
    refs: Vec<u64>,
    job_id: String,
) -> Result<Value, String> {
    let admission = state.admission.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let root = root(&app)?;
        let packet = ori_memory::perspective_packet(&root, &expected_head, &role, &question, &refs)?;
        let job = admission.begin(&root,Lane::Ollama,&job_id)?;
        let result = phimadaprime::office_ori(role.clone(), model, packet, &||job.cancel_requested());
        let outcome = match &result {
            Ok(_) if job.cancel_requested() => Outcome::CanceledProviderUnconfirmed,
            Err(e) if job.cancel_requested() && e.provider_request_attempted => Outcome::CanceledProviderUnconfirmed,
            Err(_) if job.cancel_requested() => Outcome::CanceledBeforeStart,
            Ok(_) => Outcome::Succeeded,
            Err(e) if e.timed_out => Outcome::TimedOut,
            Err(_) => Outcome::Failed,
        };
        let receipt = job.finish(outcome)?;
        if receipt.outcome != Outcome::Succeeded {
            return Ok(json!({"result":null,"error":result.err().map(|e|e.message).unwrap_or_else(||"Perspective canceled; stop not confirmed.".into()),"job_receipt":receipt}));
        }
        let answer = result.map_err(|e|e.message)?;
        match ori_memory::record_perspective(&root,&expected_head,role,question,refs,answer) {
            Ok(view) => Ok(json!({"result":view,"job_receipt":receipt})),
            Err(error) => Ok(json!({"result":null,"error":error,"job_receipt":receipt})),
        }
    }).await.map_err(|_|"ORI perspective task interrupted.".to_string())?
}

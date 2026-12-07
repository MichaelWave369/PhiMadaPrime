//! Native repository-desk custody only. There is deliberately no publication command.
use super::{ori_ipc::root, OfficeState, Reset};
use phimadaprime::workforce::{self, Export, View};
use std::sync::atomic::Ordering;
#[tauri::command]
pub async fn native_workforce_list(
    app: tauri::AppHandle,
    repo: String,
) -> Result<Vec<View>, String> {
    tauri::async_runtime::spawn_blocking(move || workforce::list(&root(&app)?, &repo))
        .await
        .map_err(|_| "Workforce replay interrupted.")?
}
#[tauri::command]
pub async fn native_workforce_propose(
    app: tauri::AppHandle,
    repo: String,
    source_sha: String,
    path: String,
    objective: String,
    title: String,
    body: String,
) -> Result<View, String> {
    tauri::async_runtime::spawn_blocking(move || {
        workforce::propose(&root(&app)?, repo, source_sha, path, objective, title, body)
    })
    .await
    .map_err(|_| "Workforce proposal interrupted.")?
}
#[tauri::command]
pub async fn native_workforce_action(
    app: tauri::AppHandle,
    id: String,
    head: String,
    action: String,
    manifest_sha: String,
) -> Result<View, String> {
    tauri::async_runtime::spawn_blocking(move || {
        workforce::action(&root(&app)?, &id, &head, &action, &manifest_sha)
    })
    .await
    .map_err(|_| "Workforce action interrupted. Reopen before continuing.")?
}
#[tauri::command]
pub async fn native_workforce_export(
    app: tauri::AppHandle,
    state: tauri::State<'_, OfficeState>,
    id: String,
    head: String,
) -> Result<Option<Export>, String> {
    if state
        .picker
        .compare_exchange(false, true, Ordering::AcqRel, Ordering::Acquire)
        .is_err()
    {
        return Err("Another local file dialog is open.".into());
    }
    let guard = Reset(state.picker.clone());
    #[cfg(windows)]
    return tauri::async_runtime::spawn_blocking(move || {
        let _guard = guard;
        let root = root(&app)?;
        let Some(dst) = rfd::FileDialog::new()
            .set_title("Save local workforce review handoff")
            .set_file_name("workforce-review.workreview")
            .add_filter("Workforce handoff", &["workreview"])
            .save_file()
        else {
            return Ok(None);
        };
        super::validate_fixed_selection(&dst, Some("workreview"), false)?;
        let parent = dst
            .parent()
            .ok_or("Invalid handoff destination.")?
            .canonicalize()
            .map_err(|_| "Invalid handoff destination.")?;
        let home = root
            .canonicalize()
            .map_err(|_| "Native data path unavailable.")?;
        if parent.ancestors().any(|p| {
            p.to_string_lossy()
                .eq_ignore_ascii_case(&home.to_string_lossy())
        }) {
            return Err("Choose a private directory outside Office data.".into());
        }
        workforce::export(&root, &id, &head, &dst).map(Some)
    })
    .await
    .map_err(|_| "Workforce handoff interrupted.")?;
    #[cfg(not(windows))]
    {
        let _ = (app, guard, id, head);
        Err("Handoff file selection is available in the Windows Office build.".into())
    }
}

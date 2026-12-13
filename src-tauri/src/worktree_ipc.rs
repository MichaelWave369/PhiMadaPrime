use super::{ori_ipc, OfficeState};
use phimadaprime::working_office::worktree::{self, Preview, Proposal, Summary};

#[tauri::command]
pub async fn native_prepare_worktree(
    app: tauri::AppHandle,
    state: tauri::State<'_, OfficeState>,
    proposal: Proposal,
) -> Result<Preview, String> {
    let office = state.working.clone();
    tauri::async_runtime::spawn_blocking(move || {
        worktree::prepare(&office, &ori_ipc::root(&app)?, proposal)
    })
    .await
    .map_err(|_| "Worktree review interrupted.")?
}

#[tauri::command]
pub async fn native_run_worktree(
    app: tauri::AppHandle,
    state: tauri::State<'_, OfficeState>,
    digest: String,
) -> Result<Option<Summary>, String> {
    #[cfg(windows)]
    {
        use std::sync::atomic::Ordering;
        if state
            .picker
            .compare_exchange(false, true, Ordering::AcqRel, Ordering::Acquire)
            .is_err()
        {
            return Err("Another native confirmation or picker is open.".into());
        }
        let guard = super::Reset(state.picker.clone());
        let office = state.working.clone();
        tauri::async_runtime::spawn_blocking(move||{
            let _guard=guard;
            let root=ori_ipc::root(&app)?;
            worktree::run(&office,&root,&digest,|dir,p|{
                let m=&p.manifest;
                let excluded=if m.forbidden.is_empty(){"(no exclusion)".into()}else{format!("{:?}",m.forbidden)};
                let message=format!(
                    "Desk {:02} · {} · {}\nTask {}\n\nKeep both versions and the checks in this local folder?\n{}\n\nRequire {:?}\nExclude {}\n\nProposed SHA-256  {}\nPlan SHA-256  {}\n\nOne private Git snapshot. No project edits, scripts, model calls or uploads. Choose No to cancel.",
                    m.desk,m.repo,m.file,m.task_id,dir.display(),m.required,excluded,m.proposed,p.digest);
                rfd::MessageDialog::new().set_title("PhiMadaPrime · Confirm private worktree")
                    .set_description(message).set_buttons(rfd::MessageButtons::YesNo)
                    .show()==rfd::MessageDialogResult::Yes
            })
        }).await.map_err(|_|"Check interrupted. Recheck saved evidence before trying again.")?
    }
    #[cfg(not(windows))]
    {
        let _ = (app, state, digest);
        Err("Working Office requires Windows.".into())
    }
}

#[tauri::command]
pub async fn native_worktree_history(
    app: tauri::AppHandle,
    state: tauri::State<'_, OfficeState>,
) -> Result<Vec<Summary>, String> {
    let office = state.working.clone();
    tauri::async_runtime::spawn_blocking(move || worktree::history(&office, &ori_ipc::root(&app)?))
        .await
        .map_err(|_| "Could not recheck private worktrees.")?
}

//! Native-only Round Table commands. No URI, shell, repo write or external participant endpoint.
use super::{ori_ipc::root, OfficeState, Reset};
use phimadaprime::{
    office_admission::Outcome,
    office_monday, round_runtime,
    round_table::{self as bus, Action, Handoff, Summary, View},
};
use serde_json::{json, Value};
use std::{
    fs::{File, OpenOptions},
    path::Path,
    sync::atomic::Ordering,
};
use tauri::Manager;

fn turn_guard(path: &Path) -> Result<File, String> {
    let guard = OpenOptions::new()
        .read(true)
        .write(true)
        .create(true)
        .truncate(false)
        .open(path.join("round-turn.lock"))
        .map_err(|_| "Round Table turn lock unavailable.")?;
    guard
        .try_lock()
        .map_err(|_| "A Round Table turn is still owned by a running desktop process.")?;
    Ok(guard)
}
#[tauri::command]
pub async fn native_round_list(app: tauri::AppHandle) -> Result<Vec<Summary>, String> {
    tauri::async_runtime::spawn_blocking(move || bus::list(&root(&app)?))
        .await
        .map_err(|_| "Round Table list interrupted.")?
}
#[tauri::command]
pub async fn native_round_open(app: tauri::AppHandle, id: String) -> Result<View, String> {
    tauri::async_runtime::spawn_blocking(move || bus::open(&root(&app)?, &id))
        .await
        .map_err(|_| "Round Table replay interrupted.")?
}
#[tauri::command]
pub async fn native_round_create(
    app: tauri::AppHandle,
    id: String,
    title: String,
    objective: String,
) -> Result<View, String> {
    tauri::async_runtime::spawn_blocking(move || bus::create(&root(&app)?, &id, title, objective))
        .await
        .map_err(|_| "Round Table creation interrupted.")?
}
#[tauri::command]
pub async fn native_round_apply(
    app: tauri::AppHandle,
    state: tauri::State<'_, OfficeState>,
    id: String,
    head: String,
    action: Action,
) -> Result<View, String> {
    let admission = state.admission.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let root = root(&app)?;
        if let Action::Interrupt { turn } = action {
            let _lock = turn_guard(&root)?;
            let job = bus::running(&root, &id, turn)?;
            if admission
                .status(&root)?
                .active
                .is_some_and(|a| a.job_id == job)
            {
                return Err(
                    "The native turn is still active and cannot be settled as interrupted.".into(),
                );
            }
            bus::interrupt(&root, &id, &head, turn)
        } else {
            bus::apply(&root, &id, &head, action)
        }
    })
    .await
    .map_err(|_| "Round Table append interrupted. Replay before retrying.")?
}
#[tauri::command]
pub async fn native_round_probe(app: tauri::AppHandle) -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let monday = office_monday::Pair::from_env()
            .and_then(|p| p.status())
            .ok()
            .map(|s| s.models);
        let ollama = phimadaprime::ollama_observations().ok().map(|v| {
            v.into_iter()
                .filter(|x| x.size <= 12 * 1024 * 1024 * 1024)
                .map(|x| x.name)
                .collect::<Vec<_>>()
        });
        let foundry = app
            .path()
            .resource_dir()
            .ok()
            .map(|r| r.join("foundry-worker.exe"))
            .and_then(|p| {
                phimadaprime::model_registry::verify_worker(
                    &p,
                    option_env!("PHIMA_FOUNDRY_WORKER_SHA256"),
                )
                .ok()
            })
            .is_some()
            && option_env!("PHIMA_FOUNDRY_NATIVE_SHA256").is_some_and(|p| {
                p.len() == 64
                    && p.bytes()
                        .all(|c| c.is_ascii_digit() || (b'a'..=b'f').contains(&c))
            });
        Ok(
            json!({"monday":monday,"ollama":ollama,"foundry":if foundry {
            "packaged worker fingerprint matched; no inference observed"
        }else{"packaged worker not verified"}}),
        )
    })
    .await
    .map_err(|_| "Round Table capability probe interrupted.")?
}
#[tauri::command]
pub async fn native_round_run(
    app: tauri::AppHandle,
    state: tauri::State<'_, OfficeState>,
    id: String,
    head: String,
    job_id: String,
    role: String,
    model: String,
    input: String,
    refs: Vec<u64>,
) -> Result<Value, String> {
    let admission = state.admission.clone();
    tauri::async_runtime::spawn_blocking(move||{
        let root=root(&app)?;
        let _lock=turn_guard(&root)?;
        let lane=round_runtime::classify(&role)?;
        if lane==phimadaprime::office_admission::Lane::Foundry { round_runtime::validate_specialist(&role,&input)?; }
        let worker=app.path().resource_dir().ok().map(|p|p.join("foundry-worker.exe"));
        let job=admission.begin(&root,lane,&job_id)?;
        let request=match bus::reserve(&root,&id,&head,job_id,role.clone(),model.clone(),input.clone(),refs){
            Ok(r)=>r,
            Err(e)=>{let _=job.finish(Outcome::Failed);return Err(e);}
        };
        let executed=round_runtime::run(&role,&model,&request.packet,&input,worker.as_deref(),&||job.cancel_requested());
        let outcome=executed.as_ref().err().map(|e|e.outcome).unwrap_or(Outcome::Succeeded);
        let error=executed.as_ref().err().map(|e|e.message.clone());
        let receipt=job.finish(outcome)?;
        let contribution=if receipt.outcome==Outcome::Succeeded {executed.ok()}else{None};
        match bus::finish(&root,&id,request.turn,receipt.clone(),contribution) {
            Ok(result)=>Ok(json!({"result":result,"job_receipt":receipt,"error":error})),
            Err(_)=>Ok(json!({"result":null,"job_receipt":receipt,"error":"Native admission completed, but Round Table could not commit its settlement. Replay before any further action; do not retry this turn."}))
        }
    }).await.map_err(|_|"Round Table turn interrupted. Replay before retrying.")?
}
#[tauri::command]
pub async fn native_round_packet(
    app: tauri::AppHandle,
    state: tauri::State<'_, OfficeState>,
    id: String,
    head: String,
    refs: Vec<u64>,
) -> Result<Option<Handoff>, String> {
    if state
        .picker
        .compare_exchange(false, true, Ordering::AcqRel, Ordering::Acquire)
        .is_err()
    {
        return Err("Another file selector is open.".into());
    }
    let guard = Reset(state.picker.clone());
    #[cfg(windows)]
    return tauri::async_runtime::spawn_blocking(move || {
        let _guard = guard;
        let root = root(&app)?;
        let Some(dest) = rfd::FileDialog::new()
            .set_title("Save selected Round Table excerpts (plaintext)")
            .set_file_name("round-request.roundreq")
            .add_filter("Round Table request", &["roundreq"])
            .save_file()
        else {
            return Ok(None);
        };
        super::validate_fixed_selection(&dest, Some("roundreq"), false)?;
        let root_path = root
            .canonicalize()
            .map_err(|_| "Native data path unavailable.")?;
        let parent = dest
            .parent()
            .ok_or("Invalid request destination.")?
            .canonicalize()
            .map_err(|_| "Invalid request destination.")?;
        if parent.ancestors().any(|p| {
            p.to_string_lossy()
                .eq_ignore_ascii_case(&root_path.to_string_lossy())
        }) {
            return Err("Select a directory outside the Office data tree.".into());
        }
        bus::export(&root, &id, &head, refs, &dest).map(Some)
    })
    .await
    .map_err(|_| "Round Table export interrupted.")?;
    #[cfg(not(windows))]
    {
        let _ = (app, guard, id, head, refs);
        Err("Portable packet file selection requires the Windows Office build.".into())
    }
}
#[tauri::command]
pub async fn native_round_import(
    app: tauri::AppHandle,
    state: tauri::State<'_, OfficeState>,
    id: String,
    head: String,
    digest: String,
) -> Result<Option<View>, String> {
    if state
        .picker
        .compare_exchange(false, true, Ordering::AcqRel, Ordering::Acquire)
        .is_err()
    {
        return Err("Another file selector is open.".into());
    }
    let guard = Reset(state.picker.clone());
    #[cfg(windows)]
    return tauri::async_runtime::spawn_blocking(move || {
        let _guard = guard;
        let Some(p) = super::pick_model_file(
            "Inspect and import a Round Table advisory reply",
            "Round Table reply",
            "roundreply",
        )?
        else {
            return Ok(None);
        };
        bus::import(&root(&app)?, &id, &head, &digest, &p).map(Some)
    })
    .await
    .map_err(|_| "Round Table import interrupted.")?;
    #[cfg(not(windows))]
    {
        let _ = (app, guard, id, head, digest);
        Err("Portable packet file selection requires the Windows Office build.".into())
    }
}

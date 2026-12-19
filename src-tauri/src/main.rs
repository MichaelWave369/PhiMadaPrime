#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
use phimadaprime::{foundry, office_admission::{AdmissionStatus, Lane, OfficeAdmission, Outcome},
    office_providers, office_registry, office_telemetry};
use serde_json::{json, Value};
use std::{path::PathBuf, sync::{Arc, Mutex, atomic::{AtomicBool, Ordering}}};
use tauri::{Manager, WebviewUrl, WebviewWindowBuilder};
use tauri_plugin_opener::OpenerExt;
mod monday_ipc;
mod ori_ipc;
mod round_ipc;
mod workforce_ipc;
mod pdfphi_mailbox_ipc;
mod pdfphi_wsl_canary_ipc;
mod pdfphi_wsl_live_ipc;
mod worktree_ipc;
mod cognitive_ipc;
mod social_ipc;
mod resource_ipc;
mod ironbridge_ipc;
#[tauri::command]
async fn native_preview_first_breath(app:tauri::AppHandle,state:tauri::State<'_,OfficeState>,
    test:phimadaprime::first_breath::Test)->Result<Value,String>{
    let office=state.working.clone();
    let epoch=office.working_epoch()?;
    let admission=state.admission.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let root=ori_ipc::root(&app)?;
        phimadaprime::first_breath::preview(&root,&office,epoch,&admission,test,|t|{
            resource_ipc::sample(&t.model,&t.digest,t.budget)
        })
    }).await.map_err(|_|"Local preview interrupted. Check the office before trying again.")?
}

#[tauri::command]
async fn native_first_breath(app:tauri::AppHandle,state:tauri::State<'_,OfficeState>,
    job_id:String,test:phimadaprime::first_breath::Test)->Result<Value,String>{
    let office=state.working.clone();
    let epoch=office.working_epoch()?;
    let admission=state.admission.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let root=ori_ipc::root(&app)?;
        phimadaprime::first_breath::probe(&root,&office,epoch,&admission,&job_id,test,|t|{
            if let Some(reason)=resource_ipc::sample(&t.model,&t.digest,t.budget)?.hold{return Err(reason.into());}
            Ok(())
        })
    }).await.map_err(|_|"Probe interrupted. Inspect Dream Desk history.")?
}


#[tauri::command]
async fn episteme_ft0() -> Result<phimadaprime::episteme::Receipt, String> {
    phimadaprime::episteme::first_theorem()
}

#[derive(Default)]
struct OfficeState {
    admission: OfficeAdmission,
    picker: Arc<AtomicBool>,
    ironbridge_probe: Arc<AtomicBool>,
    #[cfg(windows)]
    pdfphi_wsl_probe: Arc<AtomicBool>,
    working: Arc<phimadaprime::working_office::WorkingOffice>,
}
struct Reset(Arc<AtomicBool>);
impl Drop for Reset { fn drop(&mut self) { self.0.store(false,Ordering::Release); } }

fn data_root(app:&tauri::AppHandle) -> Result<PathBuf,String> {
    let path = app.path().app_local_data_dir().map_err(|_|"Native Office data location unavailable.")?;
    std::fs::create_dir_all(&path).map_err(|_|"Native Office data directory could not be opened.")?;
    Ok(path)
}

#[tauri::command]
async fn native_models() -> Result<Vec<String>, String> {
    tauri::async_runtime::spawn_blocking(phimadaprime::list_models).await
        .map_err(|_| "Inventory task failed.".to_string())?
}

#[tauri::command]
async fn native_local_models() -> Result<Vec<Value>,String> {
    tauri::async_runtime::spawn_blocking(phimadaprime::local_runtime::inventory).await
        .map_err(|_| "Local model observation interrupted.")?
}

#[tauri::command]
async fn native_staffing_inventory(state:tauri::State<'_,OfficeState>) -> Result<Vec<Value>,String> {
    state.working.working_epoch()?;
    tauri::async_runtime::spawn_blocking(phimadaprime::local_runtime::staffing_inventory).await
        .map_err(|_| "Staffing metadata check interrupted.")?
}

#[tauri::command]
async fn native_residency(app:tauri::AppHandle, state:tauri::State<'_,OfficeState>, job_id:String,
                          model:String,digest:String,load:bool)->Result<Value,String>{
    let admission=state.admission.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let root=ori_ipc::root(&app)?;
        let job=admission.begin(&root,Lane::Ollama,&job_id)?;
        let result=phimadaprime::local_runtime::residency(&model,&digest,load,&||job.cancel_requested());
        let outcome=if job.cancel_requested(){Outcome::CanceledProviderUnconfirmed}
            else if result.is_err(){Outcome::Failed}else{Outcome::Succeeded};
        let receipt=job.finish(outcome)?;
        let error=result.as_ref().err().cloned();
        let output=if receipt.outcome==Outcome::Succeeded {result.ok()}else{None};
        Ok(json!({"result":output,"job_receipt":receipt,"error":error}))
    }).await.map_err(|_|"Model residency task interrupted.")?
}

#[tauri::command]
async fn native_plan(app:tauri::AppHandle, state:tauri::State<'_,OfficeState>, job_id:String,
                     role:String, model:String, idea:String, output_tokens:u32, session_id:String,
                     mode:phimadaprime::DeviceMode, settings:phimadaprime::local_runtime::Settings,
                     on_text:tauri::ipc::Channel<String>) -> Result<Value,String> {
    let admission=state.admission.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let root=ori_ipc::root(&app)?;
        let request=phimadaprime::dream_history::Request{
            session_id,role,model,idea,output_tokens,mode,settings:Some(settings),
        };
        phimadaprime::local_runtime::run(&root,&admission,&job_id,request,|text|{let _=on_text.send(text);})
    }).await.map_err(|_|"Planning task interrupted.".to_string())?
}

#[tauri::command]
async fn dream_sessions(app:tauri::AppHandle, state:tauri::State<'_,OfficeState>)
    -> Result<Vec<phimadaprime::dream_history::Summary>,String> {
    let admission=state.admission.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let root=data_root(&app)?;
        let active=admission.status(&root)?.active;
        phimadaprime::dream_history::list(&root,active.as_ref().map(|a|a.job_id.as_str()))
    }).await.map_err(|_|"Dream Desk history read interrupted.")?
}
#[tauri::command]
async fn dream_recover(app:tauri::AppHandle, job_id:String, education_witness:Option<bool>) -> Result<Value,String> {
    tauri::async_runtime::spawn_blocking(move || {
        let root=data_root(&app)?;
        if education_witness==Some(true) { phimadaprime::dream_history::recover_education(&root,&job_id) }
        else { phimadaprime::dream_history::recover(&root,&job_id) }
    })
        .await.map_err(|_|"Dream Desk recovery interrupted.")?
}
#[tauri::command]
async fn dream_stage_review(app:tauri::AppHandle, job_id:String, objective:String)
    -> Result<phimadaprime::round_table::View,String> {
    tauri::async_runtime::spawn_blocking(move ||
        phimadaprime::dream_history::stage_review(&data_root(&app)?,&job_id,&objective))
        .await.map_err(|_|"Dream Desk handoff interrupted; open the Round Table to check for a saved draft.")?
}
#[tauri::command]
async fn dream_export(app:tauri::AppHandle,state:tauri::State<'_,OfficeState>,
                      job_id:String) -> Result<Option<String>,String> {
    if state.picker.compare_exchange(false,true,Ordering::AcqRel,Ordering::Acquire).is_err() {
        return Err("Another file selection is already open.".into());
    }
    let guard=Reset(state.picker.clone());
    #[cfg(target_os="windows")]
    {
        tauri::async_runtime::spawn_blocking(move || {
            let _guard=guard;
            let root=data_root(&app)?;
            let Some(dst)=rfd::FileDialog::new().set_title("Export private Dream Desk receipt")
                .add_filter("Dream Desk JSON",&["json"]).set_file_name("dream-proposal.json").save_file()
                else {return Ok(None);};
            validate_fixed_selection(&dst,Some("json"),false)?;
            if dst.parent().is_none_or(|p|p.starts_with(&root)) {
                return Err("Export to a folder outside the Office application data.".into());
            }
            phimadaprime::dream_history::export(&root,&job_id,&dst).map(Some)
        }).await.map_err(|_|"Dream Desk export interrupted.")?
    }
    #[cfg(not(target_os="windows"))]
    {
        let _=(app,job_id,guard);
        Err("The Dream Desk export picker is available on Windows.".into())
    }
}

#[derive(Default)]
struct FoundryObservation(Mutex<Option<Value>>);

#[tauri::command]
async fn native_foundry(app:tauri::AppHandle, state:tauri::State<'_,OfficeState>,
                        job_id:String, request:String) -> Result<Value,String> {
    let admission=state.admission.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let root=data_root(&app)?;
        let job=admission.begin(&root,Lane::Foundry,&job_id)?;
        let worker=app.path().resource_dir().map_err(|_|"Foundry resource directory unavailable.")?.join("foundry-worker.exe");
        let result=foundry::run_control(&worker,request,&||job.cancel_requested());
        use foundry::FoundryFault::*;
        let proposed_outcome=match &result {
            Err(CanceledBeforeStart)=>Outcome::CanceledBeforeStart,
            Err(Refused(_)) if job.cancel_requested()=>Outcome::CanceledBeforeStart,
            Err(Timeout|WorkerUnknown) if job.cancel_requested()=>Outcome::CanceledWorkerUnconfirmed,
            Ok(_) | Err(WorkerExited(_)) if job.cancel_requested()=>Outcome::CanceledWorkerDrained,
            Err(Timeout)=>Outcome::TimedOut,
            Err(_)=>Outcome::Failed,
            Ok(_)=>Outcome::Succeeded,
        };
        let error=result.as_ref().err().map(|e|e.message());
        let foundry=app.state::<FoundryObservation>();
        let mut observed=foundry.0.lock().map_err(|_| "Foundry observation state failed.")?;
        // Publish in slot order, so a slower callback cannot resurrect an older attestation.
        let receipt=job.finish(proposed_outcome).inspect_err(|_| *observed=None)?;
        let output=if receipt.outcome==Outcome::Succeeded {result.ok()} else {None};
        if let Some(registry)=output.as_ref().and_then(|r|r.get("registry")) {
            *observed=Some(registry.clone());
        } else if output.is_none() {
            *observed=None;
        }
        Ok(json!({"result":output,"job_receipt":receipt,"error":error}))
    }).await.map_err(|_|"Foundry task interrupted.".to_string())?
}

#[tauri::command]
async fn native_job_status(app:tauri::AppHandle, state:tauri::State<'_,OfficeState>) -> Result<AdmissionStatus,String> {
    let admission=state.admission.clone();
    tauri::async_runtime::spawn_blocking(move||admission.status(&data_root(&app)?)).await
        .map_err(|_|"Native jobs could not be observed.".to_string())?
}

#[tauri::command]
async fn native_job_cancel(app:tauri::AppHandle, state:tauri::State<'_,OfficeState>, job_id:String) -> Result<AdmissionStatus,String> {
    let admission=state.admission.clone();
    tauri::async_runtime::spawn_blocking(move||admission.cancel(&data_root(&app)?,&job_id)).await
        .map_err(|_|"Native cancellation request interrupted.".to_string())?
}

#[tauri::command]
async fn native_registry(app:tauri::AppHandle, refresh:bool) -> Result<office_registry::RegistrySnapshot,String> {
    tauri::async_runtime::spawn_blocking(move||{
        let observed=app.state::<FoundryObservation>().0.lock().map_err(|_|"Foundry observation state failed.")?.clone();
        let root=data_root(&app)?;
        if refresh {office_registry::snapshot(&root,phimadaprime::ollama_observations(),observed.as_ref())}
        else {office_registry::stored_snapshot(&root,observed.as_ref())}
    }).await.map_err(|_|"Registry snapshot interrupted.".to_string())?
}

#[cfg(target_os="windows")]
fn pick_model_file(title:&str, filter:&str, ext:&str) -> Result<Option<PathBuf>,String> {
    let Some(file)=rfd::FileDialog::new().set_title(title).add_filter(filter,&[ext]).pick_file()
        else {return Ok(None);};
    validate_fixed_selection(&file,Some(ext),true)?;
    Ok(Some(file))
}

#[cfg(target_os="windows")]
fn validate_fixed_selection(file:&std::path::Path, ext:Option<&str>, must_exist:bool) -> Result<(),String> {
    use std::{os::windows::fs::MetadataExt,path::{Component,Prefix}};
    let Some(Component::Prefix(prefix))=file.components().next() else{return Err("Select a local fixed drive file.".into());};
    let drive=match prefix.kind() {
        Prefix::Disk(d)|Prefix::VerbatimDisk(d)=>d,
        _=>return Err("Network and device selections are not supported.".into()),
    };
    if !file.is_absolute()||file.components().any(|x|matches!(x,Component::ParentDir) || matches!(x,Component::Normal(s) if s.to_string_lossy().contains(':')))
        || ext.is_some_and(|ext| !file.extension().and_then(|s|s.to_str()).is_some_and(|s|s.eq_ignore_ascii_case(ext))) {
        return Err("Select one regular file with the expected extension.".into());
    }
    let local_root=[u16::from(drive),58,92,0];
    // DRIVE_FIXED == 3. The NUL-terminated buffer stays live across the Win32 call.
    if unsafe {windows_sys::Win32::Storage::FileSystem::GetDriveTypeW(local_root.as_ptr())} != 3 {
        return Err("Select a file on a local fixed drive, not a mapped share or removable disk.".into());
    }
    for path in file.ancestors().filter(|p|!p.as_os_str().is_empty()) {
        if path == file && !must_exist {
            match std::fs::symlink_metadata(path) {
                Err(e) if e.kind()==std::io::ErrorKind::NotFound => continue,
                _ => return Err("Destination must not already exist.".into()),
            }
        }
        if std::fs::symlink_metadata(path).map_err(|_|"Selected file or parent unavailable.")?
            .file_attributes() & 0x400 != 0 {
            return Err("Symbolic links and redirected folders are not supported.".into());
        }
    }
    Ok(())
}

#[tauri::command]
fn native_set_working_office(state:tauri::State<'_,OfficeState>, enabled:bool)->Result<bool,String>{
    if enabled && !cfg!(windows) {return Err("Working Office requires the Windows desktop app.".into());}
    state.working.set_enabled(enabled)
}

#[tauri::command]
async fn native_shift_plan(app:tauri::AppHandle,state:tauri::State<'_,OfficeState>,
    job_id:String,head:String,task_id:String,model:String,digest:String,budget:phimadaprime::shift_resources::Budget)->Result<Value,String>{
    let office=state.working.clone();
    let admission=state.admission.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let root=ori_ipc::root(&app)?;
        phimadaprime::desk_inbox::shift_plan(&office,&root,&admission,&job_id,&head,&task_id,model,digest,|name,pin|{
            if let Some(reason)=resource_ipc::sample(name,pin,budget)?.hold{return Err(reason.into());}
            Ok(())
        })
    }).await.map_err(|_|"Shift interrupted. Check Dream Desk history.")?
}

#[tauri::command]
async fn native_desk_inbox(app:tauri::AppHandle,state:tauri::State<'_,OfficeState>,
    request:Option<phimadaprime::desk_inbox::Request>)->Result<phimadaprime::desk_inbox::Board,String>{
    let office=state.working.clone();
    tauri::async_runtime::spawn_blocking(move||{
        phimadaprime::desk_inbox::inbox(&office,&ori_ipc::root(&app)?,request)
    }).await.map_err(|_|"Task update interrupted. Reload before retrying.")?
}

#[tauri::command]
async fn native_create_document(app:tauri::AppHandle,state:tauri::State<'_,OfficeState>,
    approval:phimadaprime::working_office::Approval)->Result<Option<Value>,String>{
    if state.picker.compare_exchange(false,true,Ordering::AcqRel,Ordering::Acquire).is_err(){
        return Err("Another file selection is already open.".into());
    }
    let guard=Reset(state.picker.clone());
    #[cfg(windows)]
    {
        let working=state.working.clone();
        tauri::async_runtime::spawn_blocking(move||{
            let _guard=guard;
            let root=ori_ipc::root(&app)?;
            let home=root.canonicalize().map_err(|_|"Office data unavailable.")?;
            working.create_document(&root,&approval,|file|{
                validate_fixed_selection(file,Some("md"),false)?;
                let dir=file.parent().and_then(|p|p.parent()).ok_or("Checkout unavailable.")?
                    .canonicalize().map_err(|_|"Checkout unavailable.")?;
                let inside=|a:&std::path::Path,b:&std::path::Path|
                    a.ancestors().any(|p|p.to_string_lossy().eq_ignore_ascii_case(&b.to_string_lossy()));
                if inside(&dir,&home)||inside(&home,&dir) {
                    return Err("Choose a checkout separate from Office storage.".into());
                }
                Ok(())
            },|path,repo,digest|{
                let message=format!("Create this one new file in {repo}?\n\n{}\n\nSHA-256  {digest}\n\nNo overwrite, Git operations or network. Choose No to cancel.",path.display());
                rfd::MessageDialog::new().set_title("PhiMadaPrime · Confirm local creation")
                    .set_description(message).set_buttons(rfd::MessageButtons::YesNo)
                    .show()==rfd::MessageDialogResult::Yes
            })
        }).await.map_err(|_|"Local creation interrupted. Inspect the destination and receipts.")?
    }
    #[cfg(not(windows))]
    {let _=(app,approval,guard);Err("Working Office requires Windows.".into())}
}

#[tauri::command]
async fn native_project_snapshot(state:tauri::State<'_,OfficeState>)->Result<Option<Value>,String>{
    if state.picker.compare_exchange(false,true,Ordering::AcqRel,Ordering::Acquire).is_err(){
        return Err("Another file selection is already open.".into());
    }
    let guard=Reset(state.picker.clone());
    #[cfg(target_os="windows")]
    {
        let working=state.working.clone();
        let generation=working.begin_selection()?;
        tauri::async_runtime::spawn_blocking(move||{
            let _guard=guard;
            let Some(dir)=rfd::FileDialog::new().set_title("Read a bounded project snapshot from this local Git folder").pick_folder()
                else{return Ok(None)};
            validate_fixed_selection(&dir,None,true)?;
            working.inspect(generation,dir).map(Some)
        }).await.map_err(|_|"Local project read interrupted.")?
    }
    #[cfg(not(target_os="windows"))]
    {let _=guard;Err("The native project picker requires Windows.".into())}
}

#[tauri::command]
async fn native_pick_gguf(app:tauri::AppHandle,state:tauri::State<'_,OfficeState>)
    -> Result<Option<office_registry::RegistrySnapshot>,String> {
    if state.picker.compare_exchange(false,true,Ordering::AcqRel,Ordering::Acquire).is_err() {
        return Err("Another file selection is already open.".into());
    }
    let guard=Reset(state.picker.clone());
    #[cfg(target_os="windows")]
    {
        tauri::async_runtime::spawn_blocking(move|| {
            let _guard=guard;
            let Some(file)=pick_model_file("Select one local GGUF to fingerprint","GGUF model","gguf")?
                else {return Ok(None);};
            office_registry::inspect_gguf(&data_root(&app)?,&file).map(Some)
        }).await.map_err(|_|"GGUF inspection interrupted.".to_string())?
    }
    #[cfg(not(target_os="windows"))]
    {
        let _=(app,guard);
        Err("The native GGUF picker is available in the Windows Office build.".into())
    }
}

#[tauri::command]
async fn native_pick_phistream(state:tauri::State<'_,OfficeState>)
    -> Result<Option<office_providers::PhiStreamEvidence>,String> {
    if state.picker.compare_exchange(false,true,Ordering::AcqRel,Ordering::Acquire).is_err() {
        return Err("Another file selection is already open.".into());
    }
    let guard=Reset(state.picker.clone());
    #[cfg(target_os="windows")]
    {
        tauri::async_runtime::spawn_blocking(move||{
            let _guard=guard;
            let Some(file)=pick_model_file("Select a saved PhiStream hardware snapshot","JSON","json")?
                else {return Ok(None);};
            office_providers::inspect_phistream(&file).map(Some)
        }).await.map_err(|_|"PhiStream import interrupted.".to_string())?
    }
    #[cfg(not(target_os="windows"))]
    {
        let _=guard;
        Err("The native evidence picker is available in the Windows Office build.".into())
    }
}

#[tauri::command]
async fn native_phiserve_status() -> Result<office_providers::PhiServeObservation,String> {
    tauri::async_runtime::spawn_blocking(office_providers::observe_phiserve).await
        .map_err(|_|"PhiServe observation interrupted.".to_string())?
}

#[tauri::command]
async fn native_residents()->Result<Vec<phimadaprime::ResidentModel>,String>{
    tauri::async_runtime::spawn_blocking(phimadaprime::local_runtime::residents).await
        .map_err(|_|"Ollama observation interrupted.")?
}

#[tauri::command]
async fn native_telemetry() -> Result<Value,String> {
    tauri::async_runtime::spawn_blocking(|| {
        let observed=office_telemetry::observe();
        let gpu=office_telemetry::admit_gpu("unbound-provider",None,&observed);
        json!({"telemetry":observed,"gpu_admission":gpu})
    }).await.map_err(|_|"Native telemetry observation interrupted.".to_string())
}

#[tauri::command]
fn open_external(app: tauri::AppHandle, url: String) -> Result<(), String> {
    let parsed=tauri::Url::parse(&url).map_err(|_| "Invalid link.")?;
    if parsed.scheme()!="https" || parsed.host_str().is_none() || !parsed.username().is_empty() || parsed.password().is_some() || url.len()>4096 {
        return Err("Only ordinary HTTPS links may be opened.".into());
    }
    app.opener().open_url(url, None::<&str>).map_err(|_| "Could not open link.".into())
}

#[tauri::command]
fn native_xi_synthetic_snapshot() -> Result<serde_json::Value, String> {
    phimadaprime::xi_roundtable::snapshot()
}

#[tauri::command]
async fn native_xi_synthetic_inbox(app: tauri::AppHandle, state: tauri::State<'_, OfficeState>,
    request: phimadaprime::xi_inbox::Request) -> Result<phimadaprime::xi_inbox::Board, String> {
    let office = state.working.clone();
    tauri::async_runtime::spawn_blocking(move || {
        phimadaprime::xi_inbox::access(&office, || ori_ipc::root(&app), request)
    }).await.map_err(|_| "XI inbox update interrupted. Reload before retrying.".to_string())?
}

fn main() {
    phimadaprime::office_monday::initialize_process_pair();
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::Builder::new().open_js_links_on_click(false).build())
        .manage(OfficeState::default())
        .manage(FoundryObservation::default())
        .manage(monday_ipc::MondayState::default())
        .invoke_handler(tauri::generate_handler![episteme_ft0,native_xi_synthetic_snapshot,native_xi_synthetic_inbox,native_models,native_local_models,native_staffing_inventory,native_residency,native_plan,dream_sessions,dream_recover,dream_export,dream_stage_review,native_foundry,native_job_status,
            social_ipc::native_social_capacity,social_ipc::native_social_turn,
            ironbridge_ipc::native_ironbridge_observe,
            native_job_cancel,native_residents,native_project_snapshot,native_set_working_office,native_create_document,native_registry,native_pick_gguf,native_pick_phistream,native_phiserve_status,native_telemetry,open_external,
            monday_ipc::native_monday_status,monday_ipc::native_monday_chat,monday_ipc::native_monday_specialists,
            monday_ipc::native_monday_stage,monday_ipc::native_monday_clear_candidate,monday_ipc::native_monday_approve,
            monday_ipc::native_mpfb_inventory,monday_ipc::native_mpfb_plan,monday_ipc::native_mpfb_load,
            monday_ipc::native_mpfb_trial,monday_ipc::native_mpfb_blind,monday_ipc::native_mpfb_review,
            monday_ipc::native_mpfb_scores,
            ori_ipc::native_ori_view,ori_ipc::native_ori_apply,ori_ipc::native_ori_experiments,
            ori_ipc::native_ori_backup,ori_ipc::native_ori_restore,ori_ipc::native_ori_deliberate,
            worktree_ipc::native_prepare_worktree,worktree_ipc::native_run_worktree,worktree_ipc::native_worktree_history,
            native_preview_first_breath,native_first_breath,resource_ipc::native_shift_resources,native_shift_plan,native_desk_inbox,round_ipc::native_round_list,round_ipc::native_round_open,round_ipc::native_round_create,
            round_ipc::native_round_apply,round_ipc::native_round_run,round_ipc::native_round_probe,
            round_ipc::native_round_packet,round_ipc::native_round_import,
            workforce_ipc::native_workforce_list,workforce_ipc::native_workforce_propose,
            workforce_ipc::native_workforce_action,workforce_ipc::native_workforce_export,
            pdfphi_mailbox_ipc::native_pdfphi_mailbox_queue,pdfphi_mailbox_ipc::native_pdfphi_mailbox_read,
            pdfphi_mailbox_ipc::native_pdfphi_mailbox_recover,
            pdfphi_wsl_canary_ipc::native_pdfphi_wsl_canary,pdfphi_wsl_canary_ipc::native_pdfphi_wsl_canary_receipt,
            pdfphi_wsl_live_ipc::native_pdfphi_wsl_live_probe,pdfphi_wsl_live_ipc::native_pdfphi_wsl_live_once,
            pdfphi_wsl_live_ipc::native_pdfphi_wsl_live_recover,
            cognitive_ipc::native_research_pair,
            cognitive_ipc::native_cognitive_snapshot,cognitive_ipc::native_cognitive_decide,cognitive_ipc::native_sampling_lab])
        .setup(|app| {
            let working=app.state::<OfficeState>().working.clone();
            WebviewWindowBuilder::new(app,"main",WebviewUrl::App("index.html".into()))
                .title("PhiMadaPrime · WaveLab Office")
                .inner_size(1440., 900.)
                .min_inner_size(800., 600.)
                .on_navigation(move |url| {
                    // A new document starts in read-only mode, including a WebView reload.
                    let local=(url.scheme()=="tauri" && url.host_str()==Some("localhost")) ||
                        (url.scheme()=="http" && url.host_str()==Some("tauri.localhost") && url.port().is_none());
                    if local {let _=working.set_enabled(false);}
                    local
                })
                .on_new_window(|_,_| tauri::webview::NewWindowResponse::Deny)
                .build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("PhiMadaPrime desktop runtime failed");
}

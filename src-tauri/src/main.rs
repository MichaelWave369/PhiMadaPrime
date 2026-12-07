#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
use phimadaprime::PlanningReceipt;
use phimadaprime::foundry;
use std::sync::{Arc, atomic::{AtomicBool, Ordering}};
use tauri::{Manager, WebviewUrl, WebviewWindowBuilder};
use tauri_plugin_opener::OpenerExt;

#[derive(Default)]
struct Busy(Arc<AtomicBool>);
struct Reset(Arc<AtomicBool>);
impl Drop for Reset { fn drop(&mut self) { self.0.store(false,Ordering::Release); } }

#[tauri::command]
async fn native_models() -> Result<Vec<String>, String> {
    tauri::async_runtime::spawn_blocking(phimadaprime::list_models).await
        .map_err(|_| "Inventory task failed.".to_string())?
}

#[tauri::command]
async fn native_plan(state: tauri::State<'_, Busy>, role: String, model: String, idea: String, output_tokens: u32) -> Result<PlanningReceipt, String> {
    if state.inner().0.compare_exchange(false,true,Ordering::AcqRel,Ordering::Acquire).is_err() {
        return Err("A local planning request is already running.".into());
    }
    let reset=Reset(state.inner().0.clone());
    tauri::async_runtime::spawn_blocking(move || {
        let _reset=reset;
        phimadaprime::plan(role,model,idea,output_tokens)
    }).await.map_err(|_| "Planning task failed.".to_string())?
}

#[derive(Default)]
struct FoundryBusy(Arc<AtomicBool>);

#[tauri::command]
async fn native_foundry(app: tauri::AppHandle, state: tauri::State<'_, FoundryBusy>, request: String) -> Result<serde_json::Value, String> {
    if state.inner().0.compare_exchange(false,true,Ordering::AcqRel,Ordering::Acquire).is_err() {
        return Err("A Foundry request is already running.".into());
    }
    let reset=Reset(state.inner().0.clone());
    let worker=app.path().resource_dir().map_err(|_| "Foundry resource directory unavailable.")?.join("foundry-worker.exe");
    tauri::async_runtime::spawn_blocking(move || {
        let _reset=reset;
        foundry::run(&worker,request)
    }).await.map_err(|_| "Foundry task failed.".to_string())?
}

#[tauri::command]
fn open_external(app: tauri::AppHandle, url: String) -> Result<(), String> {
    let parsed=tauri::Url::parse(&url).map_err(|_| "Invalid link.")?;
    if parsed.scheme()!="https" || parsed.host_str().is_none() || !parsed.username().is_empty() || parsed.password().is_some() || url.len()>4096 {
        return Err("Only ordinary HTTPS links may be opened.".into());
    }
    app.opener().open_url(url, None::<&str>).map_err(|_| "Could not open link.".into())
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::Builder::new().open_js_links_on_click(false).build())
        .manage(Busy::default())
        .manage(FoundryBusy::default())
        .invoke_handler(tauri::generate_handler![native_models,native_plan,native_foundry,open_external])
        .setup(|app| {
            WebviewWindowBuilder::new(app,"main",WebviewUrl::App("index.html".into()))
                .title("PhiMadaPrime · WaveLab Office")
                .inner_size(1440., 900.)
                .min_inner_size(800., 600.)
                .on_navigation(|url| {
                    (url.scheme()=="tauri" && url.host_str()==Some("localhost")) ||
                    (url.scheme()=="http" && url.host_str()==Some("tauri.localhost") && url.port().is_none())
                })
                .on_new_window(|_,_| tauri::webview::NewWindowResponse::Deny)
                .build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("PhiMadaPrime desktop runtime failed");
}

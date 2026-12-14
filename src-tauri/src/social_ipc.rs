use crate::OfficeState;
use phimadaprime::local_runtime::social;
use serde_json::{json, Value};

#[cfg(windows)]
pub(crate) fn memory() -> Option<(u64, u64)> {
    use windows_sys::Win32::System::SystemInformation::{GlobalMemoryStatusEx, MEMORYSTATUSEX};
    // SAFETY: the structure consists of integer fields. Supply its exact length
    // and only consume the counters after Windows reports success.
    let mut m: MEMORYSTATUSEX = unsafe { std::mem::zeroed() };
    m.dwLength = std::mem::size_of::<MEMORYSTATUSEX>() as u32;
    if unsafe { GlobalMemoryStatusEx(&mut m) } == 0 {
        return None;
    }
    Some((m.ullAvailPhys, m.ullTotalPhys))
}
#[cfg(not(windows))]
pub(crate) fn memory() -> Option<(u64, u64)> {
    None
}

#[tauri::command]
pub fn native_social_capacity() -> Value {
    let sample = memory();
    json!({"logical":std::thread::available_parallelism().ok().map(|n|n.get()),
        "available":sample.map(|s|s.0),"total":sample.map(|s|s.1)})
}

#[tauri::command]
pub async fn native_social_turn(
    app: tauri::AppHandle,
    state: tauri::State<'_, OfficeState>,
    job_id: String,
    turn: social::Turn,
) -> Result<Value, String> {
    let office = state.working.clone();
    let admission = state.admission.clone();
    let epoch = office.working_epoch()?;
    tauri::async_runtime::spawn_blocking(move || {
        social::run(
            &crate::ori_ipc::root(&app)?,
            &admission,
            &office,
            epoch,
            &job_id,
            turn,
            || memory().map(|s| s.0),
        )
    })
    .await
    .map_err(|_| "Dialogue interrupted. Check the native job receipt before retrying.")?
}

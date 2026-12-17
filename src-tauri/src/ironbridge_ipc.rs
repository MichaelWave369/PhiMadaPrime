use phimadaprime::ironbridge_observation::{observe, Observation};
use std::sync::atomic::Ordering;
use tauri::WebviewWindow;

#[tauri::command]
pub async fn native_ironbridge_observe(
    window: WebviewWindow,
    state: tauri::State<'_, crate::OfficeState>,
) -> Result<Observation, String> {
    if window.label() != "main" {
        return Err("IB03 observation is available only in the main local Office.".into());
    }
    let office = state.working.clone();
    let epoch = office.working_epoch()?;
    let slot = state.ironbridge_probe.clone();
    slot.compare_exchange(false, true, Ordering::AcqRel, Ordering::Acquire)
        .map_err(|_| "An IB03 observation is already in progress.")?;
    let guard = crate::Reset(slot);
    tauri::async_runtime::spawn_blocking(move || {
        let _guard = guard;
        observe(&office, epoch, || {
            (std::thread::available_parallelism().ok().map(|n| n.get()), crate::social_ipc::memory())
        })
    })
    .await
    .map_err(|_| "IB03 observation interrupted.")?
}

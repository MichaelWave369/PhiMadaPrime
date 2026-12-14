use phimadaprime::shift_resources::{assess, Budget, Sample};

#[cfg(not(windows))]
fn gpu() -> Option<(u64, u64)> {
    None
}

#[cfg(windows)]
fn gpu() -> Option<(u64, u64)> {
    use std::{ffi::c_void, ptr::null_mut};
    use windows_sys::Win32::{
        Foundation::FreeLibrary,
        System::LibraryLoader::{GetProcAddress, LoadLibraryExW, LOAD_LIBRARY_SEARCH_SYSTEM32},
    };
    #[repr(C)]
    #[derive(Default)]
    struct Memory {
        total: u64,
        free: u64,
        used: u64,
    }
    type Device = *mut c_void;
    // SAFETY: System32 search only. Match NVML's C ABI and v1 memory struct.
    // Resolve every symbol before init, balance successful init and release
    // the module after the last call. Only accept a single visible device.
    unsafe {
        let name: Vec<_> = "nvml.dll\0".encode_utf16().collect();
        let module = LoadLibraryExW(name.as_ptr(), null_mut(), LOAD_LIBRARY_SEARCH_SYSTEM32);
        if module.is_null() {
            return None;
        }
        let result = (|| {
            macro_rules! symbol {
                ($name:literal,$ty:ty) => {
                    std::mem::transmute::<unsafe extern "system" fn() -> isize, $ty>(
                        GetProcAddress(module, concat!($name, "\0").as_ptr())?,
                    )
                };
            }
            let init = symbol!("nvmlInit_v2", unsafe extern "C" fn() -> i32);
            let shutdown = symbol!("nvmlShutdown", unsafe extern "C" fn() -> i32);
            let count = symbol!(
                "nvmlDeviceGetCount_v2",
                unsafe extern "C" fn(*mut u32) -> i32
            );
            let device = symbol!(
                "nvmlDeviceGetHandleByIndex_v2",
                unsafe extern "C" fn(u32, *mut Device) -> i32
            );
            let read = symbol!(
                "nvmlDeviceGetMemoryInfo",
                unsafe extern "C" fn(Device, *mut Memory) -> i32
            );
            if init() != 0 {
                return None;
            }
            let mut n = 0;
            let mut d = null_mut();
            let mut m = Memory::default();
            let ok = count(&mut n) == 0
                && n == 1
                && device(0, &mut d) == 0
                && !d.is_null()
                && read(d, &mut m) == 0;
            shutdown();
            ok.then_some((m.free, m.total))
        })();
        FreeLibrary(module);
        result
    }
}

pub fn sample(model: &str, digest: &str, budget: Budget) -> Result<Sample, String> {
    let inventory = phimadaprime::local_runtime::inventory()?;
    let mut rows = inventory.iter().filter(|m| m["name"] == model);
    let row = rows.next().ok_or("Model unavailable.")?;
    if rows.next().is_some()
        || row["digest"] != digest
        || row["bytes"].as_u64() != Some(budget.model_bytes)
    {
        return Err("Model identity or size changed. Refresh local models.".into());
    }
    let video = gpu();
    assess(budget, crate::social_ipc::memory(), video)
}

#[tauri::command]
pub async fn native_shift_resources(
    state: tauri::State<'_, crate::OfficeState>,
    model: String,
    digest: String,
    budget: Budget,
) -> Result<Sample, String> {
    let office = state.working.clone();
    let epoch = office.working_epoch()?;
    tauri::async_runtime::spawn_blocking(move || {
        let result = sample(&model, &digest, budget)?;
        if office.working_epoch()? != epoch {
            return Err("Working Office changed.".into());
        }
        Ok(result)
    })
    .await
    .map_err(|_| "Resource check interrupted.")?
}

//! IB03: read-only snapshot projection with a Working Office epoch fence.
use crate::working_office::WorkingOffice;
use serde::Serialize;
use std::time::Instant;

const MAX_EXACT_JS: u64 = (1 << 53) - 1;
pub const FRESHNESS_MS: u128 = 5_000;

#[derive(Debug, Serialize)]
pub struct MemorySample {
    pub free_bytes: u64,
    pub total_bytes: u64,
}

#[derive(Debug, Serialize)]
pub struct Observation {
    schema: &'static str,
    classification: &'static str,
    authority: &'static str,
    admission: &'static str,
    os: &'static str,
    arch: &'static str,
    pub available_parallelism: Option<u32>,
    pub physical_ram: Option<MemorySample>,
    pub collection_ms: u64,
    cpu_load: Option<()>,
    dedicated_guest_disk: Option<()>,
    gpu: Option<()>,
    npu: Option<()>,
    runner: Option<()>,
}

fn project(
    elapsed_ms: u128,
    parallelism: Option<usize>,
    memory: Option<(u64, u64)>,
) -> Result<Observation, String> {
    if elapsed_ms >= FRESHNESS_MS {
        return Err("IB03 resource observation expired during collection.".into());
    }
    let physical_ram = memory
        .filter(|&(free, total)| total > 0 && free <= total && total <= MAX_EXACT_JS)
        .map(|(free_bytes,total_bytes)| MemorySample { free_bytes, total_bytes });
    Ok(Observation {
        schema: "IronBridge.LocalObservation.v1",
        classification: "native_os_snapshot",
        authority: "none",
        admission: "not_evaluated",
        os: if cfg!(windows) { "windows" } else { "other" },
        arch: match std::env::consts::ARCH {
            "x86_64" => "x86_64",
            "aarch64" => "aarch64",
            _ => "other",
        },
        available_parallelism: parallelism.and_then(|n| u32::try_from(n).ok()).filter(|&n| (1..=4096).contains(&n)),
        physical_ram,
        collection_ms: elapsed_ms as u64,
        cpu_load: None,
        dedicated_guest_disk: None,
        gpu: None,
        npu: None,
        runner: None,
    })
}

pub fn observe(
    office: &WorkingOffice,
    epoch: u64,
    read: impl FnOnce() -> (Option<usize>, Option<(u64, u64)>),
) -> Result<Observation, String> {
    if office.working_epoch()? != epoch {
        return Err("Working Office changed before observation.".into());
    }
    let start = Instant::now();
    let (parallelism, memory) = read();
    let result = project(start.elapsed().as_millis(), parallelism, memory)?;
    if office.working_epoch()? != epoch {
        return Err("Working Office changed during observation.".into());
    }
    Ok(result)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn ib03_missing_invalid_and_stale_telemetry_remain_unavailable() {
        let v = project(1, Some(0), Some((6, 5))).unwrap();
        assert!(v.available_parallelism.is_none() && v.physical_ram.is_none());
        assert!(project(4_999, Some(16), Some((0, 12))).unwrap().physical_ram.is_some());
        assert!(project(5_000, Some(16), Some((4, 12))).is_err());
        assert!(project(1, None, Some((0, MAX_EXACT_JS + 1))).unwrap().physical_ram.is_none());
        let row = serde_json::to_value(project(8, Some(4), Some((12, 24))).unwrap()).unwrap();
        assert_eq!(row["authority"], "none");
        assert_eq!(row["admission"], "not_evaluated");
        for key in ["cpu_load","dedicated_guest_disk","gpu","npu","runner"] {
            assert!(row.get(key).is_some_and(serde_json::Value::is_null), "{key}");
        }
    }
    #[test]
    fn ib03_office_epoch_is_checked_before_and_after_read() {
        let office = WorkingOffice::default();
        assert!(observe(&office, 0, || panic!("read in disabled office")).is_err());
        office.set_enabled(true).unwrap();
        let epoch = office.working_epoch().unwrap();
        assert!(observe(&office, epoch, || (Some(4), Some((1, 2)))).is_ok());
        assert!(observe(&office, epoch, || {
            office.set_enabled(false).unwrap();
            office.set_enabled(true).unwrap();
            (Some(4), Some((1, 2)))
        }).is_err());
        assert!(observe(&office, epoch, || panic!("read in stale epoch")).is_err());
    }
}

//! Read-only observation of an explicitly requested local PhiServe service.
use reqwest::blocking::Client;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::{collections::BTreeMap, fs::{self, File}, io::Read, path::Path, time::Duration};
const BASE: &str = "http://127.0.0.1:11435";
const LIMIT: u64 = 128 * 1024;
const SNAPSHOT_LIMIT: u64 = 256 * 1024;
const MAX_COUNTER: u64 = 1 << 60;
const SNAPSHOT_SCHEMA: &str = "PHISTREAM_HARDWARE_SNAPSHOT_V1";

#[derive(Deserialize)]
struct Health {
    status: String,
    runtime: Option<String>,
    manager: Option<String>,
    backend: Option<String>,
    active_model: Option<String>,
    model: Option<String>,
    inflight_requests: Option<u32>,
    queued_requests: Option<u32>,
    queue_capacity: Option<u32>,
}
#[derive(Deserialize)]
struct Tags {
    models: Vec<Tag>,
}
#[derive(Deserialize)]
struct Tag {
    name: String,
    model: String,
    details: Details,
    size: Option<u64>,
}
#[derive(Deserialize)]
struct Details {
    format: String,
}
#[derive(Debug, Serialize)]
pub struct PhiServeObservation {
    pub classification: &'static str,
    pub runtime_report: &'static str,
    pub aliases_reported: BTreeMap<String, Option<u64>>,
    pub resident_reported: Option<String>,
    pub fingerprint_verified: bool,
    pub execution_authority: bool,
}

fn alias(s: &str) -> bool {
    let mut b = s.bytes();
    s.len() <= 128
        && b.next().is_some_and(|c| c.is_ascii_alphanumeric())
        && b.all(|c| c.is_ascii_alphanumeric() || matches!(c, b'.' | b'_' | b':' | b'-'))
}
fn model_map(tags: Tags) -> Result<BTreeMap<String, Option<u64>>, &'static str> {
    let mut values = BTreeMap::new();
    if tags.models.len() > 100 {
        return Err("Too many reported PhiServe aliases.");
    }
    for tag in tags.models {
        if !alias(&tag.name)
            || tag.name != tag.model
            || tag.details.format != "gguf"
            || values.insert(tag.name, tag.size).is_some()
        {
            return Err("Invalid or duplicate PhiServe model declaration.");
        }
    }
    Ok(values)
}
fn observe(health: Health, tags: Tags, ps: Tags) -> Result<PhiServeObservation, &'static str> {
    if health.status != "ok" || health.runtime.as_deref() != Some("local") {
        return Err("PhiServe has not reported a ready local runtime.");
    }
    let (runtime_report, active) = match (health.manager.as_deref(), health.backend.as_deref()) {
        (Some("single-resident"), None)
            if health.model.is_none()
                && health.inflight_requests.is_some()
                && matches!((health.queued_requests, health.queue_capacity),
                    (Some(n), Some(cap)) if n <= cap && cap <= 32) =>
        {
            ("single-resident manager", health.active_model)
        }
        (None, Some("llama.cpp")) if health.active_model.is_none() && health.model.is_some() => {
            ("fixed llama.cpp service", health.model)
        }
        _ => return Err("Unsupported PhiServe health schema."),
    };
    let aliases_reported = model_map(tags)?;
    let resident = model_map(ps)?;
    match &active {
        None if resident.is_empty() => {}
        Some(name) if resident.len() == 1 && resident.contains_key(name)
            && aliases_reported.contains_key(name) => {}
        _ => return Err("PhiServe status changed or disagreed across reads; refresh to verify."),
    }
    Ok(PhiServeObservation {
        classification: "reported_local_status_not_identity_verified",
        runtime_report,
        aliases_reported,
        resident_reported: active,
        fingerprint_verified: false,
        execution_authority: false,
    })
}
fn read<T: serde::de::DeserializeOwned>(client: &Client, path: &str) -> Result<T, String> {
    let resp = client.get(format!("{BASE}{path}")).send()
        .map_err(|_| "Local PhiServe status unavailable.")?;
    match resp.status().as_u16() {
        200 => {}
        401 | 403 => return Err("Local PhiServe requires authorization; no token was read or sent.".into()),
        503 => return Err("PhiServe reported an unavailable worker or a transition.".into()),
        _ => return Err("Unexpected local PhiServe HTTP response.".into()),
    }
    let mut bytes = Vec::new();
    resp.take(LIMIT + 1).read_to_end(&mut bytes)
        .map_err(|_| "Unable to read local PhiServe status.")?;
    if bytes.len() as u64 > LIMIT {
        return Err("Local PhiServe status exceeded its response limit.".into());
    }
    serde_json::from_slice(&bytes).map_err(|_| "Malformed local PhiServe status.".into())
}
pub fn observe_phiserve() -> Result<PhiServeObservation, String> {
    let client = Client::builder()
        .no_proxy()
        .redirect(reqwest::redirect::Policy::none())
        .timeout(Duration::from_secs(3))
        .connect_timeout(Duration::from_secs(1))
        .build()
        .map_err(|_| "Could not initialize local PhiServe client.")?;
    let h = read(&client, "/health")?;
    let tags = read(&client, "/api/tags")?;
    let ps = read(&client, "/api/ps")?;
    observe(h, tags, ps).map_err(str::to_owned)
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct StreamSnapshot {
    schema: String,
    status: String,
    provenance: String,
    observed_utc: String,
    platform: String,
    #[serde(deserialize_with = "nullable")]
    logical_cpu_count: Option<u32>,
    ram: StreamRam,
    #[serde(deserialize_with = "nullable")]
    gpu: Option<StreamGpu>,
    gpu_requested: String,
    drives: Vec<StreamDrive>,
    limitations: Vec<String>,
}

// Upstream explicitly emits these keys even when the value is null.
fn nullable<'de, D: serde::Deserializer<'de>, T: Deserialize<'de>>(d: D) -> Result<Option<T>, D::Error> {
    Option::deserialize(d)
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct StreamRam {
    total_bytes: u64,
    available_bytes: u64,
    source: String,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct StreamGpu {
    device: String,
    name: String,
    device_index: u32,
    compute_capability: String,
    total_bytes: u64,
    free_bytes: u64,
    source: String,
    torch_version: String,
    #[serde(deserialize_with = "nullable")]
    cuda_build: Option<String>,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct StreamDrive {
    requested_path: String,
    free_bytes: u64,
    total_bytes: u64,
    source: String,
    throughput_measured: bool,
}

#[derive(Debug, Serialize)]
pub struct PhiStreamEvidence {
    pub source_schema: &'static str,
    pub classification: &'static str,
    pub source_file_sha256: String,
    pub reported_observed_utc: String,
    pub reported_available_ram_bytes: u64,
    pub reported_total_ram_bytes: u64,
    pub reported_free_cuda_bytes: Option<u64>,
    pub reported_total_cuda_bytes: Option<u64>,
    pub can_admit_gpu: bool,
}

fn counter(free: u64, total: u64) -> bool {
    (1..=MAX_COUNTER).contains(&total) && free <= total
}

fn bounded_text(value: &str, maximum: usize) -> bool {
    !value.trim().is_empty() && value.len() <= maximum && !value.chars().any(char::is_control)
}

// Python's datetime.isoformat() emits this UTC form; the upstream validator
// also allows Z. No freshness or live-source claim is made.
fn utc_timestamp(s: &str) -> bool {
    let Some(ts) = s.strip_suffix("+00:00").or_else(|| s.strip_suffix('Z')) else { return false };
    let b = ts.as_bytes();
    if b.len() < 19 || b.len() > 26 || b[4] != b'-' || b[7] != b'-'
        || b[10] != b'T' || b[13] != b':' || b[16] != b':'
        || (b.len() > 19 && (b.len() < 21 || b[19] != b'.' || !b[20..].iter().all(u8::is_ascii_digit)))
    { return false; }
    let n = |first: usize, end: usize| {
        b[first..end].iter().try_fold(0u32, |a, x| {
            x.is_ascii_digit().then(|| a * 10 + u32::from(*x - b'0'))
        })
    };
    let (Some(year), Some(month), Some(day), Some(hour), Some(minute), Some(second)) =
        (n(0,4), n(5,7), n(8,10), n(11,13), n(14,16), n(17,19)) else { return false; };
    let days = match month {
        1 | 3 | 5 | 7 | 8 | 10 | 12 => 31,
        4 | 6 | 9 | 11 => 30,
        2 if year % 4 == 0 && (year % 100 != 0 || year % 400 == 0) => 29,
        2 => 28,
        _ => return false,
    };
    year > 0 && (1..=days).contains(&day) && hour < 24 && minute < 60 && second < 60
}

fn parse_phistream(bytes: &[u8]) -> Result<PhiStreamEvidence, String> {
    if bytes.len() as u64 > SNAPSHOT_LIMIT { return Err("PhiStream evidence exceeds its byte limit.".into()); }
    let snap: StreamSnapshot = serde_json::from_slice(bytes).map_err(|_| "Malformed PhiStream snapshot.")?;
    let source_matches_platform = match snap.ram.source.as_str() {
        "WIN32_GLOBAL_MEMORY_STATUS_EX" => snap.platform.starts_with("Windows"),
        "LINUX_PROC_MEMINFO_MEMAVAILABLE" => snap.platform.starts_with("Linux"),
        _ => false,
    };
    if snap.schema != SNAPSHOT_SCHEMA || snap.status != "OBSERVED_READ_ONLY"
        || snap.provenance != "LOCAL_HARDWARE_COUNTERS_NOT_A_BENCHMARK"
        || !utc_timestamp(&snap.observed_utc) || !bounded_text(&snap.platform, 256)
        || snap.logical_cpu_count.is_some_and(|v| !(1..=4096).contains(&v))
        || !source_matches_platform || !counter(snap.ram.available_bytes, snap.ram.total_bytes)
        || snap.drives.len() > 8 || snap.drives.iter().any(|d|
            !counter(d.free_bytes, d.total_bytes) || d.source != "PYTHON_SHUTIL_DISK_USAGE"
            || d.throughput_measured || !bounded_text(&d.requested_path, 32768))
        || snap.limitations.len() > 20 || snap.limitations.iter().any(|s| !bounded_text(s, 1024))
    {
        return Err("Unsupported or inconsistent PhiStream hardware evidence.".into());
    }
    let (free, total) = match (snap.gpu_requested.as_str(), snap.gpu) {
        ("none", None) => (None,None),
        ("cuda", Some(g)) if g.device == "cuda" && g.source == "TORCH_CUDA_MEM_GET_INFO"
            && g.device_index <= 64 && counter(g.free_bytes, g.total_bytes)
            && [&g.name, &g.compute_capability, &g.torch_version].into_iter().all(|s| bounded_text(s,128))
            && g.cuda_build.as_ref().is_none_or(|s| bounded_text(s,128)) =>
        { (Some(g.free_bytes), Some(g.total_bytes)) }
        _ => return Err("Unsupported or inconsistent PhiStream GPU evidence.".into()),
    };
    let source_file_sha256 = Sha256::digest(bytes).iter().map(|b| format!("{b:02x}")).collect();
    Ok(PhiStreamEvidence {
        source_schema: SNAPSHOT_SCHEMA,
        classification: "imported_unverified_historical",
        source_file_sha256,
        reported_observed_utc: snap.observed_utc,
        reported_available_ram_bytes: snap.ram.available_bytes,
        reported_total_ram_bytes: snap.ram.total_bytes,
        reported_free_cuda_bytes: free,
        reported_total_cuda_bytes: total,
        can_admit_gpu: false,
    })
}

/// Only for the file returned by the native picker. No search, writes, or live device probe.
pub fn inspect_phistream(path: &Path) -> Result<PhiStreamEvidence, String> {
    let meta = fs::symlink_metadata(path).map_err(|_| "Could not inspect selected PhiStream evidence.")?;
    if !meta.file_type().is_file() || meta.len() > SNAPSHOT_LIMIT {
        return Err("Select a regular PhiStream snapshot within 256 KiB.".into());
    }
    let file = File::open(path).map_err(|_| "Could not read selected PhiStream evidence.")?;
    let mut bytes = Vec::new();
    file.take(SNAPSHOT_LIMIT + 1).read_to_end(&mut bytes).map_err(|_| "Could not read selected PhiStream evidence.")?;
    parse_phistream(&bytes)
}

#[cfg(test)]
mod tests {
    use super::*;
    fn tags(s: &str) -> Tags { serde_json::from_str(s).unwrap() }
    fn idle() -> Health {
        serde_json::from_str(r#"{"status":"ok","runtime":"local","manager":"single-resident","active_model":null,"inflight_requests":0,"queued_requests":0,"queue_capacity":0}"#).unwrap()
    }
    const NONE: &str = r#"{"models":[]}"#;
    const ONE: &str = r#"{"models":[{"name":"local:demo","model":"local:demo","size":4200,"details":{"format":"gguf"}}]}"#;
    #[test]
    fn registration_is_not_residency() {
        let v = observe(idle(), tags(ONE), tags(NONE)).unwrap();
        assert!(v.aliases_reported.contains_key("local:demo"));
        assert!(v.resident_reported.is_none());
        assert!(!v.execution_authority && !v.fingerprint_verified);
    }
    #[test]
    fn fixed_model_needs_consistent_residency() {
        let h: Health = serde_json::from_str(r#"{"status":"ok","runtime":"local","backend":"llama.cpp","model":"local:demo"}"#).unwrap();
        let v = observe(h, tags(ONE), tags(ONE)).unwrap();
        assert_eq!(v.resident_reported.as_deref(), Some("local:demo"));
        assert!(!v.execution_authority);
    }
    #[test]
    fn contradictory_or_unsafe_status_refused() {
        assert!(observe(idle(), tags(ONE), tags(ONE)).is_err());
        assert!(observe(idle(), tags(&ONE.replace("local:demo", "/model/name")), tags(NONE)).is_err());
        assert!(observe(idle(), tags(&ONE.replace("gguf", "safetensors")), tags(NONE)).is_err());
    }

    const SNAPSHOT: &str = r#"{"schema":"PHISTREAM_HARDWARE_SNAPSHOT_V1","status":"OBSERVED_READ_ONLY","provenance":"LOCAL_HARDWARE_COUNTERS_NOT_A_BENCHMARK","observed_utc":"2026-12-06T20:00:00.123456+00:00","platform":"Windows-private-host","logical_cpu_count":24,"ram":{"total_bytes":32,"available_bytes":16,"source":"WIN32_GLOBAL_MEMORY_STATUS_EX"},"gpu":{"device":"cuda","name":"private-gpu-name","device_index":0,"compute_capability":"12.0","total_bytes":12,"free_bytes":9,"source":"TORCH_CUDA_MEM_GET_INFO","torch_version":"2.3.0","cuda_build":"12.1"},"gpu_requested":"cuda","drives":[{"requested_path":"C:/private-path","free_bytes":8,"total_bytes":20,"source":"PYTHON_SHUTIL_DISK_USAGE","throughput_measured":false}],"limitations":["private note"]}"#;

    #[test]
    fn imported_capacity_cannot_admit_gpu_and_does_not_export_identifiers() {
        let evidence = parse_phistream(SNAPSHOT.as_bytes()).unwrap();
        assert_eq!(evidence.classification, "imported_unverified_historical");
        assert_eq!(evidence.source_file_sha256.len(), 64);
        assert_eq!(evidence.reported_free_cuda_bytes, Some(9));
        assert!(!evidence.can_admit_gpu);
        let projected = serde_json::to_string(&evidence).unwrap();
        assert!(!projected.contains("private"));

        let mut raw: serde_json::Value = serde_json::from_str(SNAPSHOT).unwrap();
        raw["gpu"] = serde_json::Value::Null;
        raw["gpu_requested"] = serde_json::json!("none");
        let no_gpu = parse_phistream(raw.to_string().as_bytes()).unwrap();
        assert!(no_gpu.reported_free_cuda_bytes.is_none() && !no_gpu.can_admit_gpu);
    }

    #[test]
    fn snapshot_refuses_unknown_sources_contradictions_and_oversize() {
        for (from,to) in [
            ("TORCH_CUDA_MEM_GET_INFO", "estimated"),
            ("WIN32_GLOBAL_MEMORY_STATUS_EX", "LINUX_PROC_MEMINFO_MEMAVAILABLE"),
            ("\"free_bytes\":9", "\"free_bytes\":13"),
            ("\"available_bytes\":16", "\"available_bytes\":33"),
            ("\"throughput_measured\":false", "\"throughput_measured\":true"),
            ("\"gpu_requested\":\"cuda\"", "\"gpu_requested\":\"none\""),
            ("2026-12-06T20", "2026-02-30T20"),
            ("+00:00", "+01:00"),
            ("\"logical_cpu_count\":24,", ""),
            ("\"schema\":", "\"schema\":\"duplicate\",\"schema\":"),
        ] {
            assert!(parse_phistream(SNAPSHOT.replace(from,to).as_bytes()).is_err(), "{from}");
        }
        assert!(parse_phistream(&vec![b' '; SNAPSHOT_LIMIT as usize + 1]).is_err());
    }
}

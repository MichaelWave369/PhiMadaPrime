//! Opt-in read-only PhiVital369 projection. Neither observations nor this module grant authority.
use reqwest::{
    blocking::Client,
    header::{HeaderValue, CONTENT_TYPE},
    redirect::Policy,
    StatusCode,
};
use serde::{Deserialize, Serialize};
use std::{
    collections::BTreeMap,
    io::Read,
    time::{Duration, SystemTime, UNIX_EPOCH},
};

const URL: &str = "http://127.0.0.1:8369/api/v1/snapshot";
const TOKEN_ENV: &str = "PHIMADA_PHIVITAL_TOKEN";
const MAX_BYTES: u64 = 4 * 1024 * 1024;
const EXPECTED_SOURCE_CONTRACT: &str = "c15469f9a08945d25e90e644aa14ac1f8eaede85";
const FRESHNESS_MS: u64 = 30_000;

#[derive(Debug, Serialize)]
pub struct OfficeTelemetry {
    pub status: &'static str,
    pub source: &'static str,
    pub reviewed_contract_revision: &'static str,
    pub provider_build_verified: bool,
    pub snapshot_ms: Option<u64>,
    pub host: Option<HostTelemetry>,
    pub disposable_worker: Option<WorkerTelemetry>,
    pub reading_evidence_counts: BTreeMap<EvidenceClass, usize>,
    pub gpu_memory_available_bytes: Option<u64>,
    pub gpu_authority: bool,
}

#[derive(Debug, Serialize)]
pub struct HostTelemetry {
    pub source: &'static str,
    pub evidence_class: EvidenceClass,
    pub cpu_percent: Option<f64>,
    pub memory_total_bytes: Option<u64>,
    pub memory_available_bytes: Option<u64>,
    pub provider_process_memory_bytes: Option<u64>,
}

#[derive(Debug, Serialize)]
pub struct WorkerTelemetry {
    pub provenance: &'static str,
    pub state: &'static str,
    pub generation: u64,
    pub tick: u64,
}

#[derive(Clone, Copy, Debug, Deserialize, Eq, Ord, PartialEq, PartialOrd, Serialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum EvidenceClass {
    Simulated,
    SelfReported,
    Observed,
    BenchMeasured,
    RuntimeVerified,
    Unknown,
}

#[derive(Debug, Serialize)]
pub struct GpuAdmission {
    pub admitted: bool,
    pub status: &'static str,
    pub requested_bytes: Option<u64>,
    pub observed_available_bytes: Option<u64>,
}

#[derive(Deserialize)]
struct SnapshotEnvelope {
    snapshot: Snapshot,
    host: Option<Host>,
    worker: Option<Worker>,
}
#[derive(Deserialize)]
struct Snapshot {
    schema_version: u32,
    at_ms: u64,
    entities: Vec<Entity>,
}
#[derive(Deserialize)]
struct Entity {
    vitals: Vec<Reading>,
}
#[derive(Deserialize)]
struct Reading {
    evidence_class: EvidenceClass,
}
#[derive(Deserialize)]
struct Host {
    source: String,
    evidence_class: EvidenceClass,
    cpu_percent: Option<f64>,
    memory_total_bytes: Option<u64>,
    memory_available_bytes: Option<u64>,
    own_process_memory_bytes: Option<u64>,
}
#[derive(Deserialize)]
struct Worker {
    generation: u64,
    witness: Witness,
}
#[derive(Deserialize)]
struct Witness {
    state: String,
    tick: u64,
}

fn empty(status: &'static str) -> OfficeTelemetry {
    OfficeTelemetry {
        status,
        source: "PhiVital369 loopback snapshot",
        reviewed_contract_revision: EXPECTED_SOURCE_CONTRACT,
        provider_build_verified: false,
        snapshot_ms: None,
        host: None,
        disposable_worker: None,
        reading_evidence_counts: BTreeMap::new(),
        gpu_memory_available_bytes: None,
        gpu_authority: false,
    }
}

fn parse_snapshot(reader: impl Read, now_ms: u64) -> Result<OfficeTelemetry, &'static str> {
    let mut bytes = Vec::new();
    reader.take(MAX_BYTES + 1).read_to_end(&mut bytes).map_err(|_| "READ_FAILED")?;
    if bytes.len() as u64 > MAX_BYTES {
        return Err("RESPONSE_LIMIT");
    }
    let data: SnapshotEnvelope = serde_json::from_slice(&bytes).map_err(|_| "UNRECOGNIZED_SNAPSHOT")?;
    if data.snapshot.schema_version != 1
        || data.snapshot.entities.len() > 64
        || data.snapshot.entities.iter().any(|e| e.vitals.len() > 27)
    {
        return Err("UNSUPPORTED_SNAPSHOT");
    }
    let age = now_ms.checked_sub(data.snapshot.at_ms).ok_or("INVALID_CLOCK")?;
    if age > FRESHNESS_MS {
        return Err("STALE_SNAPSHOT");
    }
    let mut report = empty("LOCAL_PROVIDER_REPORTED");
    report.snapshot_ms = Some(data.snapshot.at_ms);
    for e in data.snapshot.entities {
        for reading in e.vitals {
            *report.reading_evidence_counts.entry(reading.evidence_class).or_default() += 1;
        }
    }
    report.host = data.host.and_then(|host| {
        if host.source != "sysinfo-os-readonly" || host.evidence_class != EvidenceClass::Observed {
            return None;
        }
        let total = host.memory_total_bytes.filter(|&n| n > 0);
        let available = host.memory_available_bytes.zip(total)
            .filter(|(avail, total)| avail <= total).map(|(avail, _)| avail);
        Some(HostTelemetry {
            source: "sysinfo-os-readonly (PhiVital reported)",
            evidence_class: EvidenceClass::Observed,
            cpu_percent: host.cpu_percent.filter(|x| x.is_finite() && (0.0..=100.0).contains(x)),
            memory_total_bytes: total,
            memory_available_bytes: available,
            provider_process_memory_bytes: host.own_process_memory_bytes,
        })
    });
    report.disposable_worker = data.worker.and_then(|worker| {
        let state = match worker.witness.state.as_str() {
            "RUNNING" => "RUNNING",
            "STALLED" => "STALLED",
            "SUSPENDED" => "SUSPENDED",
            "STOPPED" => "STOPPED",
            _ => return None,
        };
        Some(WorkerTelemetry {
            provenance: "DISPOSABLE_WORKER_WITNESS_REPORTED_BY_PHIVITAL",
            state, generation: worker.generation, tick: worker.witness.tick,
        })
    });
    Ok(report)
}

fn valid_token(token: &str) -> bool {
    (32..=128).contains(&token.len())
        && token.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-')
}

fn fetch_at(url: &str, token: &str) -> Result<OfficeTelemetry, &'static str> {
    if !valid_token(token) {
        return Err("INVALID_LOCAL_TOKEN");
    }
    let client = Client::builder().no_proxy().redirect(Policy::none())
        .connect_timeout(Duration::from_millis(500)).timeout(Duration::from_secs(3))
        .build().map_err(|_| "CLIENT_UNAVAILABLE")?;
    let mut header = HeaderValue::from_str(token).map_err(|_| "INVALID_LOCAL_TOKEN")?;
    header.set_sensitive(true);
    let response = client.get(url).header("x-phivital-token", header)
        .send().map_err(|_| "SERVICE_UNAVAILABLE_OR_TIMED_OUT")?;
    match response.status() {
        StatusCode::OK => (),
        StatusCode::UNAUTHORIZED | StatusCode::FORBIDDEN => return Err("LOCAL_ACCESS_DENIED"),
        _ => return Err("SERVICE_REFUSED"),
    }
    if response.content_length().is_some_and(|n| n > MAX_BYTES) {
        return Err("RESPONSE_LIMIT");
    }
    if !response.headers().get(CONTENT_TYPE).and_then(|v| v.to_str().ok())
        .is_some_and(|s| s.split(';').next() == Some("application/json"))
    {
        return Err("UNRECOGNIZED_SNAPSHOT");
    }
    let now_ms = u64::try_from(SystemTime::now().duration_since(UNIX_EPOCH)
        .map_err(|_| "INVALID_CLOCK")?.as_millis()).map_err(|_| "INVALID_CLOCK")?;
    parse_snapshot(response, now_ms)
}

/// Call from a blocking native task. No network at all unless the operator opted in.
pub fn observe() -> OfficeTelemetry {
    match std::env::var(TOKEN_ENV) {
        Ok(token) => fetch_at(URL, &token).unwrap_or_else(empty),
        Err(std::env::VarError::NotPresent) => empty("NOT_CONFIGURED"),
        Err(std::env::VarError::NotUnicode(_)) => empty("INVALID_LOCAL_TOKEN"),
    }
}

/// The inspected executors offer no trusted GPU allocation path here. Even real
/// host RAM, an observed NVIDIA PCI ID or a fresh PhiVital snapshot is not VRAM.
pub fn admit_gpu(requested_backend: &str, estimated_bytes: Option<u64>, _observation: &OfficeTelemetry) -> GpuAdmission {
    let status = if !matches!(requested_backend, "cuda" | "vulkan" | "metal" | "directml" | "gpu") {
        "GPU_BACKEND_UNVERIFIED"
    } else if !estimated_bytes.is_some_and(|n| n > 0) {
        "GPU_MEMORY_REQUIREMENT_UNKNOWN"
    } else {
        "GPU_EXECUTOR_AND_MEMORY_UNVERIFIED"
    };
    GpuAdmission {
        admitted: false, status, requested_bytes: estimated_bytes, observed_available_bytes: None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    const FIXTURE: &str = r#"{
      "snapshot":{"schema_version":1,"at_ms":2000,"entities":[
        {"vitals":[{"evidence_class":"SIMULATED","value":99},{"evidence_class":"SELF_REPORTED","value":14}]}
      ]},
      "host":{"evidence_class":"OBSERVED","source":"sysinfo-os-readonly","cpu_percent":15,
        "memory_total_bytes":1024,"memory_available_bytes":512,"own_process_memory_bytes":128,
        "own_pid":997744},
      "worker":{"scope":"never-export","generation":2,"witness":{"state":"RUNNING","tick":21}},
      "permits":[{"token":"never-export"}]
    }"#;

    #[test]
    fn projects_observed_host_and_counts_without_promoting_simulation() {
        let report = parse_snapshot(FIXTURE.as_bytes(), 2500).unwrap();
        assert_eq!(report.reading_evidence_counts[&EvidenceClass::Simulated], 1);
        assert_eq!(report.reading_evidence_counts[&EvidenceClass::SelfReported], 1);
        assert_eq!(report.host.as_ref().unwrap().memory_available_bytes, Some(512));
        assert_eq!(report.disposable_worker.as_ref().unwrap().state, "RUNNING");
        let serialized = serde_json::to_string(&report).unwrap();
        assert!(!serialized.contains("never-export") && !serialized.contains("997744"));
        assert!(!report.provider_build_verified);
    }

    #[test]
    fn simulated_host_is_never_projected_and_gpu_denies_even_with_host_data() {
        let report = parse_snapshot(FIXTURE.as_bytes(), 2500).unwrap();
        assert!(!admit_gpu("cuda", Some(1), &report).admitted);
        assert!(admit_gpu("cuda", Some(1), &report).observed_available_bytes.is_none());
        let fixture = FIXTURE.replace("\"OBSERVED\"", "\"SIMULATED\"");
        let report = parse_snapshot(fixture.as_bytes(), 2500).unwrap();
        assert!(report.host.is_none());
        assert!(report.gpu_memory_available_bytes.is_none());
        assert!(!report.gpu_authority);
    }

    #[test]
    fn rejects_unknown_protocol_labels_stale_future_and_oversized_input() {
        assert_eq!(parse_snapshot(FIXTURE.as_bytes(), 1000).unwrap_err(), "INVALID_CLOCK");
        assert_eq!(parse_snapshot(FIXTURE.as_bytes(), 32001).unwrap_err(), "STALE_SNAPSHOT");
        let fixture = FIXTURE.replace("schema_version\":1", "schema_version\":2");
        assert_eq!(parse_snapshot(fixture.as_bytes(), 2500).unwrap_err(), "UNSUPPORTED_SNAPSHOT");
        let fixture = FIXTURE.replace("SIMULATED", "REALISH");
        assert_eq!(parse_snapshot(fixture.as_bytes(), 2500).unwrap_err(), "UNRECOGNIZED_SNAPSHOT");
        let fixture = std::io::repeat(b' ').take(MAX_BYTES + 1);
        assert_eq!(parse_snapshot(fixture, 2500).unwrap_err(), "RESPONSE_LIMIT");
    }

    #[test]
    fn explicit_token_uses_only_read_and_never_follows_a_redirect() {
        use std::io::Write;
        use std::net::TcpListener;
        let server = TcpListener::bind("127.0.0.1:0").unwrap();
        let addr = server.local_addr().unwrap();
        let token = "a".repeat(32);
        let expected = token.clone();
        let join = std::thread::spawn(move || {
            let (mut socket, _) = server.accept().unwrap();
            socket.set_read_timeout(Some(Duration::from_secs(2))).unwrap();
            let mut bytes = Vec::new();
            while !bytes.ends_with(b"\r\n\r\n") {
                let mut next = [0];
                socket.read_exact(&mut next).unwrap();
                bytes.extend_from_slice(&next);
                assert!(bytes.len() <= 4096);
            }
            let req = String::from_utf8(bytes).unwrap().to_ascii_lowercase();
            assert!(req.starts_with("get /api/v1/snapshot http/1.1\r\n"));
            assert!(req.contains(&format!("x-phivital-token: {expected}\r\n")));
            socket.write_all(b"HTTP/1.1 302 Found\r\nLocation: http://127.0.0.1:1/\r\nContent-Length: 0\r\nConnection: close\r\n\r\n").unwrap();
        });
        assert_eq!(fetch_at(&format!("http://{addr}/api/v1/snapshot"), &token).unwrap_err(), "SERVICE_REFUSED");
        join.join().unwrap();
        assert!(!valid_token(&format!("{token}\r\n")));
    }
}

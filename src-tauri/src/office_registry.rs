//! Persistent local Office model inventory. Registry entries do not grant runtime authority.
use serde::{Deserialize, Serialize};
use serde_json::Value;
use sha2::{Digest, Sha256};
use std::{collections::{BTreeMap, BTreeSet}, fs::{self, File, OpenOptions},
    io::{BufReader, Read, Seek, SeekFrom, Write}, path::{Path, PathBuf}, sync::Mutex,
    time::{SystemTime, UNIX_EPOCH}};

const SCHEMA: &str = "phimada.office-model-registry.v1";
const SOURCE: &str = "cd5c5f5c406e5788b8ad9fa34ab20aeaab4353bd";
const MANIFESTS: &str = include_str!("foundry-expected-manifests.json");
const MAX_GGUF: u64 = 32 << 30;
const MAX_STORE: u64 = 1 << 20;
const MAX_MODELS: usize = 128;
static LOCK: Mutex<()> = Mutex::new(());

#[derive(Clone, Debug)]
pub struct OllamaObservation {
    pub name: String, pub size: u64, pub digest: String, pub architecture: Option<String>,
    pub parameter_size: Option<String>, pub quantization: Option<String>, pub format: Option<String>,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
#[serde(deny_unknown_fields)]
pub struct ModelRow {
    pub id: String, pub name: String, pub revision: Option<String>, pub sha256: String,
    pub architecture: Option<String>, pub parameter_count: Option<u64>, pub parameter_size: Option<String>,
    pub backend: String, pub quantization: Option<String>, pub format: Option<String>,
    pub license: Option<String>, pub provenance: String, pub capabilities: Vec<String>,
    pub hardware_requirements: Option<String>, pub validation_status: String,
    pub availability: String, pub size_bytes: Option<u64>,
}

#[derive(Debug, Serialize)]
pub struct RegistrySnapshot {
    pub schema: &'static str, pub generation: u64, pub storage_status: &'static str,
    pub models: Vec<ModelRow>, pub ollama_status: &'static str, pub foundry_status: &'static str,
}

#[derive(Clone, Debug, Default, Serialize, Deserialize, PartialEq, Eq)]
#[serde(deny_unknown_fields)]
struct Stored { version: u8, generation: u64, external: BTreeMap<String, ModelRow> }

#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Record { payload: Stored, sha256: String }

fn pin(s: &str) -> bool {
    s.len() == 64 && s.bytes().all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b))
}
fn clean(s: String) -> Option<String> {
    (!s.trim().is_empty() && s.len() <= 160 && !s.chars().any(char::is_control)).then_some(s)
}
fn hex(bytes: &[u8]) -> String {
    const H: &[u8; 16] = b"0123456789abcdef";
    bytes.iter().flat_map(|&b| [H[(b >> 4) as usize] as char, H[(b & 15) as usize] as char]).collect()
}
fn io_err(_: std::io::Error) -> String { "Local model registry I/O failed.".into() }

fn original_models(observed: Option<&Value>) -> (Vec<ModelRow>, bool) {
    let manifest: Value = serde_json::from_str(MANIFESTS).expect("pinned original manifests");
    let verified = observed.is_some_and(|r| r["schema"] == "phimada.foundry.registry.v1"
        && r["source_sha"] == SOURCE && r["backend"] == "rust-cpu" && r["authority"] == "none"
        && r["checkpoint_status"] == "verified_by_bundled_worker" && r["models"] == manifest
        && ["worker_sha256", "native_sha256"].iter().all(|k| r[*k].as_str().is_some_and(pin)));
    let rows = manifest.as_object().expect("manifest object").iter().map(|(name, m)| {
        let architecture = match name.as_str() {
            "designer" => "Dense MLP 32→64→64→14; critic 13→24→1",
            "architect" => "Dense MLP 8→48→48→4", "composer" => "Dense MLP 6→48→48→24",
            "engineer" => "Dense MLP 3→48→48→2", "animator" => "Dense MLP 8→48→48→15",
            "sculptor" => "Dense MLP 5→48→48→8", "developer" => "Dense MLP 18→48→48→8",
            "scientist" => "Dense MLP 5→48→48→3", "orchestrator" => "Dense MLP 21→48→48→5",
            _ => unreachable!("unknown pinned head"),
        };
        ModelRow {
            id: format!("foundry:{name}"), name: name.clone(),
            revision: m["version"].as_str().map(str::to_owned),
            sha256: m["checkpoint_sha256"].as_str().expect("checkpoint pin").into(),
            architecture: Some(architecture.into()), parameter_count: m["parameters"].as_u64(),
            parameter_size: None, backend: "rust-cpu".into(), quantization: Some("none (f32)".into()),
            format: m["checkpoint_format"].as_str().map(str::to_owned), license: Some("MIT".into()),
            provenance: format!("MichaelWave369/phibot@{SOURCE}; training fingerprints in original Foundry snapshot"),
            capabilities: vec![m["artifact_schema"].as_str().expect("pinned artifact scope").into()],
            hardware_requirements: Some("CPU; no GPU or Ollama required".into()),
            validation_status: if verified { "checkpoint_attested_this_session" } else { "source_pin_only" }.into(),
            availability: if verified { "checkpoint_verified_not_executed" } else { "not_observed" }.into(),
            size_bytes: None,
        }
    }).collect();
    (rows, verified)
}

fn ollama_rows(observations: Vec<OllamaObservation>) -> Result<BTreeMap<String, ModelRow>, String> {
    if observations.len() > MAX_MODELS { return Err("Too many Ollama model observations.".into()); }
    let mut rows = BTreeMap::new();
    for o in observations {
        let name = clean(o.name).ok_or("Invalid Ollama model name.")?;
        let lower = name.to_ascii_lowercase();
        if lower.ends_with(":cloud") || lower.contains("-cloud") || !pin(&o.digest) || o.size == 0 { continue; }
        let id = format!("ollama:{name}");
        let row = ModelRow {
            id: id.clone(), name, revision: None, sha256: o.digest,
            architecture: o.architecture.and_then(clean), parameter_count: None,
            parameter_size: o.parameter_size.and_then(clean), backend: "ollama-local-endpoint".into(),
            quantization: o.quantization.and_then(clean), format: o.format.and_then(clean), license: None,
            provenance: "127.0.0.1:11434 /api/tags; provider-advertised digest and details, not independently hashed weights".into(),
            capabilities: vec![], hardware_requirements: None,
            validation_status: "loopback_inventory_advertisement".into(),
            availability: "advertised_not_executed".into(), size_bytes: Some(o.size),
        };
        if rows.insert(id, row).is_some() { return Err("Duplicate Ollama identity; no refreshed inventory.".into()); }
    }
    Ok(rows)
}

fn is_link(m: &fs::Metadata) -> bool {
    #[cfg(windows)] {
        use std::os::windows::fs::MetadataExt;
        if m.file_attributes() & 0x400 != 0 { return true; }
    }
    m.file_type().is_symlink()
}
fn folder(root: &Path) -> Result<PathBuf, String> {
    let dir = root.join("office-registry-v1");
    fs::create_dir_all(&dir).map_err(io_err)?;
    let m = fs::symlink_metadata(&dir).map_err(io_err)?;
    if !m.is_dir() || is_link(&m) { return Err("Registry path is not a plain directory.".into()); }
    Ok(dir)
}
fn generation_name(generation: u64) -> String { format!("state-{generation:020}.json") }
fn entries(dir: &Path) -> Result<Vec<(u64, PathBuf)>, String> {
    let mut out = Vec::new();
    for (i, e) in fs::read_dir(dir).map_err(io_err)?.enumerate() {
        if i >= 256 { return Err("Registry directory entry limit exceeded.".into()); }
        let e = e.map_err(io_err)?;
        let name = e.file_name();
        let Some(name) = name.to_str() else { continue };
        if let Some(g) = name.strip_prefix("state-").and_then(|s| s.strip_suffix(".json")).and_then(|s| s.parse::<u64>().ok()) {
            if g != 0 && name == generation_name(g) { out.push((g, e.path())); }
        }
    }
    out.sort_by_key(|(g, _)| std::cmp::Reverse(*g));
    Ok(out)
}
fn payload_hash(s: &Stored) -> Result<String, String> {
    let b = serde_json::to_vec(s).map_err(|_| "Could not encode registry generation.")?;
    Ok(hex(&Sha256::digest(b)))
}
fn load_store(dir: &Path) -> Result<(Stored, u64, bool), String> {
    let all = entries(dir)?;
    let newest = all.first().map_or(0, |(g, _)| *g);
    if newest == 0 { return Ok((Stored { version: 1, ..Stored::default() }, 0, false)); }
    for (generation, file) in all {
        let m = fs::symlink_metadata(&file).map_err(io_err)?;
        if is_link(&m) || !m.is_file() || m.len() > MAX_STORE { continue; }
        let mut bytes = Vec::new();
        File::open(file).map_err(io_err)?.take(MAX_STORE + 1).read_to_end(&mut bytes).map_err(io_err)?;
        if bytes.len() as u64 > MAX_STORE { continue; }
        let Ok(Record{ payload:s, sha256 }) = serde_json::from_slice::<Record>(&bytes) else { continue };
        if s.version == 1 && s.generation == generation && s.external.len() <= MAX_MODELS * 2
            && payload_hash(&s)? == sha256
            && s.external.iter().all(|(key,row)| key == &row.id && pin(&row.sha256)
                && ((row.id == format!("ollama:{}", row.name) && row.backend == "ollama-local-endpoint")
                    || (row.id == format!("gguf:{}", row.sha256) && row.backend == "none"))) {
            return Ok((s, newest, generation != newest));
        }
    }
    Err("No intact registry generation; no data was overwritten.".into())
}
fn state(stored: Stored, recovered: bool, ollama_status: &'static str, observed: Option<&Value>) -> RegistrySnapshot {
    let (mut models, verified) = original_models(observed);
    models.extend(stored.external.into_values().map(|mut row| {
        if row.id.starts_with("gguf:") {
            row.availability = "inventory_only_no_verified_backend".into();
            row.validation_status = "fingerprinted_header_and_tensor_table_checked_not_run".into();
        } else if ollama_status != "advertised_this_refresh" {
            row.availability = "historical_not_rechecked".into();
            row.validation_status = "past_advertisement_unverified_now".into();
        }
        row.capabilities.clear();
        row.hardware_requirements = None;
        row
    }));
    RegistrySnapshot {
        schema: SCHEMA, generation: stored.generation,
        storage_status: if recovered { "recovered_last_intact_generation" } else { "ok" },
        models, ollama_status,
        foundry_status: if verified { "attested_this_session_not_rechecked" } else { "pinned_not_observed" },
    }
}

pub fn snapshot(root: &Path, ollama: Result<Vec<OllamaObservation>, String>, foundry: Option<&Value>) -> Result<RegistrySnapshot, String> {
    snapshot_inner(root, Some(ollama), foundry)
}

pub fn stored_snapshot(root:&Path, foundry:Option<&Value>)->Result<RegistrySnapshot,String>{
    snapshot_inner(root, None, foundry)
}

fn snapshot_inner(root:&Path, ollama:Option<Result<Vec<OllamaObservation>,String>>, foundry:Option<&Value>) -> Result<RegistrySnapshot,String> {
    let _lock = LOCK.lock().map_err(|_| "Model registry lock failed.")?;
    let dir = folder(root)?;
    let (mut stored, latest, recovered) = load_store(&dir)?;
    let original = stored.external.clone();
    let status = match ollama.map(|scan|scan.and_then(ollama_rows)) {
        Some(Ok(rows)) => {
            stored.external.retain(|id, _| !id.starts_with("ollama:"));
            stored.external.extend(rows);
            "advertised_this_refresh"
        }
        Some(Err(_)) => "unavailable_or_refused",
        None => "not_refreshed",
    };
    if recovered || stored.external != original { commit(&dir, &mut stored, latest)?; }
    Ok(state(stored, recovered, status, foundry))
}

fn ensure_plain_path(path: &Path) -> Result<fs::Metadata, String> {
    if !path.is_absolute() || path.components().any(|p| matches!(p, std::path::Component::ParentDir))
        || !path.extension().and_then(|s| s.to_str()).is_some_and(|s| s.eq_ignore_ascii_case("gguf")) {
        return Err("Choose one exact, absolute local .gguf file.".into());
    }
    #[cfg(windows)]
    if matches!(path.components().next(), Some(std::path::Component::Prefix(p)) if !matches!(p.kind(), std::path::Prefix::Disk(_) | std::path::Prefix::VerbatimDisk(_)))
        || path.components().any(|p| matches!(p, std::path::Component::Normal(s) if s.to_string_lossy().contains(':'))) {
        return Err("Network, device and alternate-stream paths are not supported.".into());
    }
    for parent in path.ancestors().skip(1) {
        let m = fs::symlink_metadata(parent).map_err(io_err)?;
        if is_link(&m) || !m.is_dir() { return Err("Links and redirected directories are not supported.".into()); }
    }
    let m = fs::symlink_metadata(path).map_err(io_err)?;
    if !m.is_file() || is_link(&m) || !(24..=MAX_GGUF).contains(&m.len()) {
        return Err("GGUF must be a regular 24-byte to 32-GiB file, not a link.".into());
    }
    Ok(m)
}

fn gg_bytes<const N: usize>(r: &mut impl Read) -> Result<[u8;N], String> {
    let mut a = [0;N];
    r.read_exact(&mut a).map_err(|_| "Invalid or truncated GGUF header/metadata.")?;
    Ok(a)
}
fn gg_u64(r: &mut impl Read) -> Result<u64, String> { Ok(u64::from_le_bytes(gg_bytes(r)?)) }
fn gg_u32(r: &mut impl Read) -> Result<u32, String> { Ok(u32::from_le_bytes(gg_bytes(r)?)) }
fn gg_text(r: &mut impl Read, limit: u64) -> Result<String, String> {
    let n = gg_u64(r)?;
    if n > limit { return Err("GGUF string bound exceeded.".into()); }
    let mut a = vec![0; n as usize];
    r.read_exact(&mut a).map_err(io_err)?;
    String::from_utf8(a).map_err(|_| "GGUF string is not UTF-8.".into())
}
fn gg_skip(r: &mut impl Read, n: u64) -> Result<(), String> {
    if std::io::copy(&mut r.take(n), &mut std::io::sink()).map_err(io_err)? != n {
        return Err("Invalid or oversized GGUF metadata.".into());
    }
    Ok(())
}
fn gg_scalar_width(t: u32) -> Option<u64> {
    match t { 0|1|7=>Some(1), 2|3=>Some(2), 4|5|6=>Some(4), 10|11|12=>Some(8), _=>None }
}
fn gg_skip_value(r: &mut impl Read, t: u32) -> Result<(), String> {
    if let Some(width) = gg_scalar_width(t) { return gg_skip(r, width); }
    if t == 8 { let n = gg_u64(r)?; return gg_skip(r, n); }
    if t == 9 {
        let element_type = gg_u32(r)?;
        let n = gg_u64(r)?;
        if n > 2_000_000 { return Err("GGUF array item bound exceeded.".into()); }
        if let Some(width) = gg_scalar_width(element_type) { return gg_skip(r, n * width); }
        if element_type == 8 {
            for _ in 0..n { let size = gg_u64(r)?; gg_skip(r, size)?; }
            return Ok(());
        }
    }
    Err("Unsupported GGUF metadata type.".into())
}
#[derive(Default)]
struct Header { version: u32, architecture: Option<String>, quantization: Option<String>, license: Option<String> }
fn gguf_header(r: &mut impl Read) -> Result<Header, String> {
    let magic: [u8;4] = gg_bytes(r)?;
    let version = gg_u32(r)?;
    if &magic != b"GGUF" || !matches!(version, 2|3) { return Err("Unsupported file: expected little-endian GGUF v2 or v3.".into()); }
    let tensors = gg_u64(r)?;
    let count = gg_u64(r)?;
    if tensors == 0 || tensors > 100_000 || count > 65_536 { return Err("Invalid GGUF header counts.".into()); }
    let mut header = Header { version, ..Header::default() };
    let mut keys = BTreeSet::new();
    for _ in 0..count {
        let key = gg_text(r, 1024)?;
        if !keys.insert(key.clone()) { return Err("Duplicate GGUF metadata key.".into()); }
        let ty = gg_u32(r)?;
        match (key.as_str(), ty) {
            ("general.architecture", 8) => header.architecture = clean(gg_text(r, 160)?),
            ("general.file_type", 4) => header.quantization = Some(format!("declared GGUF file type {}", gg_u32(r)?)),
            ("general.license", 8) => header.license = clean(gg_text(r, 160)?),
            _ => gg_skip_value(r, ty)?,
        }
    }
    for _ in 0..tensors {
        if gg_text(r, 256)?.is_empty() { return Err("Empty GGUF tensor name.".into()); }
        let dims = gg_u32(r)?;
        if !(1..=4).contains(&dims) { return Err("Unsupported GGUF tensor dimensions.".into()); }
        for _ in 0..dims { if gg_u64(r)? == 0 { return Err("Invalid GGUF tensor shape.".into()); } }
        let _encoding = gg_u32(r)?;
        let _offset = gg_u64(r)?;
    }
    let _: [u8;1] = gg_bytes(r)?;
    Ok(header)
}
fn same_file(a: &fs::Metadata, b: &fs::Metadata) -> bool {
    #[cfg(unix)] {
        use std::os::unix::fs::MetadataExt;
        if a.ino() != b.ino() || a.dev() != b.dev() { return false; }
    }
    a.len() == b.len() && matches!((a.modified(), b.modified()), (Ok(x), Ok(y)) if x == y)
}
fn inspect(selected: &Path) -> Result<ModelRow, String> {
    let metadata = ensure_plain_path(selected)?;
    let mut f = File::open(selected).map_err(io_err)?;
    if !same_file(&metadata, &f.metadata().map_err(io_err)?) { return Err("Selected GGUF changed during opening.".into()); }
    let header = gguf_header(&mut BufReader::new((&f).take(64 * 1024 * 1024)))?;
    f.seek(SeekFrom::Start(0)).map_err(io_err)?;
    let mut hasher = Sha256::new();
    let deadline = std::time::Instant::now()+std::time::Duration::from_secs(180);
    let mut block = vec![0u8; 1024 * 1024];
    let mut total = 0u64;
    loop {
        if std::time::Instant::now()>deadline{ return Err("GGUF fingerprint time budget exceeded.".into()); }
        let n = f.read(&mut block).map_err(io_err)?;
        if n == 0 { break; }
        total += n as u64;
        if total > MAX_GGUF || total > metadata.len() { return Err("Selected GGUF grew during fingerprinting.".into()); }
        hasher.update(&block[..n]);
    }
    if total != metadata.len() || !same_file(&metadata, &ensure_plain_path(selected)?) || !same_file(&metadata, &f.metadata().map_err(io_err)?) {
        return Err("Selected GGUF changed during fingerprinting.".into());
    }
    let sha256 = hex(&hasher.finalize());
    let name = selected.file_name().and_then(|n| n.to_str()).and_then(|n| clean(n.into())).unwrap_or_else(|| "Selected GGUF".into());
    Ok(ModelRow {
        id: format!("gguf:{sha256}"), name, revision: None, sha256, architecture: header.architecture,
        parameter_count: None, parameter_size: None, backend: "none".into(), quantization: header.quantization,
        format: Some(format!("GGUF v{}", header.version)), license: header.license,
        provenance: "Explicit native file selection; SHA-256 measured, architecture/quantization/license declarations unverified; local path not retained".into(),
        capabilities: vec![], hardware_requirements: None,
        validation_status: "fingerprinted_header_and_tensor_table_checked_not_run".into(),
        availability: "inventory_only_no_verified_backend".into(), size_bytes: Some(total),
    })
}

pub fn inspect_gguf(root: &Path, selected: &Path) -> Result<RegistrySnapshot, String> {
    let row = inspect(selected)?;
    let _lock = LOCK.lock().map_err(|_| "Model registry lock failed.")?;
    let dir = folder(root)?;
    let (mut stored, latest, recovered) = load_store(&dir)?;
    if !stored.external.contains_key(&row.id) && stored.external.keys().filter(|id| id.starts_with("gguf:")).count() >= MAX_MODELS {
        return Err("GGUF registry capacity reached.".into());
    }
    if recovered || stored.external.get(&row.id) != Some(&row) {
        stored.external.insert(row.id.clone(), row);
        commit(&dir, &mut stored, latest)?;
    }
    Ok(state(stored, recovered, "not_refreshed", None))
}

#[cfg(test)]
mod tests {
    use super::*;
    struct Scratch(PathBuf);
    impl Scratch {
        fn new(tag: &str) -> Self {
            let path = std::env::temp_dir().join(format!("office-registry-{tag}-{}-{}", std::process::id(),
                SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos()));
            fs::create_dir(&path).unwrap();
            Self(path.canonicalize().unwrap())
        }
    }
    impl Drop for Scratch { fn drop(&mut self) { let _ = fs::remove_dir_all(&self.0); } }
    fn local(name: &str) -> OllamaObservation {
        OllamaObservation { name: name.into(), size: 42, digest: "a".repeat(64), architecture: Some("llama".into()),
            parameter_size: Some("7B".into()), quantization: Some("Q4_K_M".into()), format: Some("gguf".into()) }
    }
    fn fixture() -> Vec<u8> {
        let mut b = Vec::new();
        fn n32(b: &mut Vec<u8>, n: u32) { b.extend_from_slice(&n.to_le_bytes()); }
        fn n64(b: &mut Vec<u8>, n: u64) { b.extend_from_slice(&n.to_le_bytes()); }
        fn s(b: &mut Vec<u8>, t: &str) { n64(b, t.len() as u64); b.extend_from_slice(t.as_bytes()); }
        b.extend_from_slice(b"GGUF"); n32(&mut b, 3); n64(&mut b, 1); n64(&mut b, 1);
        s(&mut b, "general.architecture"); n32(&mut b, 8); s(&mut b, "toy");
        s(&mut b, "weight"); n32(&mut b, 1); n64(&mut b, 1); n32(&mut b, 0); n64(&mut b, 0);
        b.resize(b.len().div_ceil(32)*32+4, 0);
        b
    }
    #[test]
    fn restart_keeps_history_but_not_readiness_and_cloud_does_not_admit() {
        let dir = Scratch::new("restart");
        let first = snapshot(&dir.0, Ok(vec![local("stable:1"), local("fake:cloud")]), None).unwrap();
        assert_eq!(first.models.len(), 10);
        assert_eq!(first.models.iter().find(|m| m.id=="ollama:stable:1").unwrap().availability, "advertised_not_executed");
        let second = snapshot(&dir.0, Err("offline".into()), None).unwrap();
        assert_eq!(first.generation, second.generation);
        assert_eq!(second.models.iter().find(|m| m.id=="ollama:stable:1").unwrap().availability, "historical_not_rechecked");
        assert_eq!(second.foundry_status, "pinned_not_observed");
    }
    #[test]
    fn interruption_and_tampered_latest_recover_older_generation() {
        let dir = Scratch::new("corruption");
        snapshot(&dir.0, Ok(vec![local("first")]), None).unwrap();
        snapshot(&dir.0, Ok(vec![local("second")]), None).unwrap();
        let store = dir.0.join("office-registry-v1");
        fs::write(store.join("pending-interrupted.tmp"), "partial").unwrap();
        let p = store.join(generation_name(2));
        let mut r: Value = serde_json::from_slice(&fs::read(&p).unwrap()).unwrap();
        r["payload"]["external"]["ollama:second"]["size_bytes"] = 97.into();
        fs::write(p, serde_json::to_vec(&r).unwrap()).unwrap();
        let recovered = snapshot(&dir.0, Err("offline".into()), None).unwrap();
        assert_eq!(recovered.generation, 3);
        assert_eq!(recovered.storage_status, "recovered_last_intact_generation");
        assert!(recovered.models.iter().any(|m| m.id=="ollama:first"));
    }
    #[test]
    fn explicit_gguf_fingerprints_persists_and_refuses_bad_format() {
        let dir = Scratch::new("gguf");
        let file = dir.0.join("model.gguf");
        let model = fixture();
        fs::write(&file, &model).unwrap();
        let accepted = inspect_gguf(&dir.0, &file).unwrap();
        let row = accepted.models.iter().find(|m| m.id.starts_with("gguf:")).unwrap();
        assert_eq!(row.architecture.as_deref(), Some("toy"));
        assert_eq!(row.sha256, hex(&Sha256::digest(&model)));
        assert_eq!(row.availability, "inventory_only_no_verified_backend");
        assert_eq!(snapshot(&dir.0, Err("offline".into()), None).unwrap().models, accepted.models);
        fs::write(&file, &model[..24]).unwrap();
        assert!(inspect_gguf(&dir.0, &file).is_err());
        #[cfg(unix)] {
            let link = dir.0.join("link.gguf");
            std::os::unix::fs::symlink(file, &link).unwrap();
            assert!(inspect_gguf(&dir.0, &link).is_err());
        }
    }
}

fn commit(dir: &Path, stored: &mut Stored, latest: u64) -> Result<(), String> {
    let next = latest.checked_add(1).ok_or("Registry generation exhausted.")?;
    stored.generation = next;
    let row = Record { payload: stored.clone(), sha256: payload_hash(stored)? };
    let data = serde_json::to_vec(&row).map_err(|_| "Could not encode registry.")?;
    if data.len() as u64 > MAX_STORE { return Err("Registry storage limit exceeded.".into()); }
    let tag = SystemTime::now().duration_since(UNIX_EPOCH).map_err(|_| "Invalid local clock.")?.as_nanos();
    let temp = dir.join(format!("pending-{}-{tag}.tmp", std::process::id()));
    let mut f = OpenOptions::new().write(true).create_new(true).open(&temp).map_err(io_err)?;
    let result = (|| -> Result<(), String> {
        f.write_all(&data).map_err(io_err)?;
        f.sync_all().map_err(io_err)?;
        drop(f);
        // Atomically publish a complete file without replacing a concurrent writer.
        fs::hard_link(&temp, dir.join(generation_name(next))).map_err(io_err)?;
        #[cfg(unix)]
        File::open(dir).and_then(|f| f.sync_all()).map_err(io_err)?;
        Ok(())
    })();
    let _ = fs::remove_file(temp);
    result?;
    for (_, path) in entries(dir)?.into_iter().skip(3) {
        if fs::symlink_metadata(&path).is_ok_and(|m| m.is_file() && !is_link(&m)) {
            let _ = fs::remove_file(path);
        }
    }
    Ok(())
}

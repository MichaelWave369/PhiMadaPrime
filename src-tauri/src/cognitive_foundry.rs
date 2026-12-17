//! Local research custody only. It never launches training, loads weights, or changes runtime routing.
use crate::{
    office_monday::sha,
    ori_continuum::{Event as ChainEvent, Kind, Ledger},
    ori_memory::{publish_new, read_bounded, safe_meta},
};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{
    fs::{self, File, OpenOptions},
    path::{Path, PathBuf},
    time::{SystemTime, UNIX_EPOCH},
};
type Res<T> = Result<T, String>;
const POLICY: &str = "cognitive-foundry-review/1";
const ORIGINAL: &str = "phiscientist-original";
const CANDIDATE: &str = "phiscientist-r30-experiment-001";
const MAX_ROWS: usize = 128;
const MAX_RECORD: usize = 4096;
const PERSONALITY: &str =
    include_str!("../../experiments/cognitive-foundry/personality-genome.v1.json");

// Built-in benchmark evidence, not arbitrary model or checkpoint loading.
const EVIDENCE: &str = include_str!("../../experiments/cognitive-foundry/native-evidence.json");
const REPORT: &[u8] =
    include_bytes!("../../experiments/cognitive-foundry/evidence/evaluation.json");
const MANIFEST: &[u8] =
    include_bytes!("../../experiments/cognitive-foundry/evidence/manifest.json");
const CANDIDATE_BYTES: &[u8] =
    include_bytes!("../../experiments/cognitive-foundry/evidence/candidate.weights.json");
const DATASET: &[u8] = include_bytes!("../../experiments/cognitive-foundry/evidence/dataset.json");
const TRAINING: &[u8] =
    include_bytes!("../../experiments/cognitive-foundry/evidence/training.json");
const HOLDOUT: &[u8] =
    include_bytes!("../../experiments/cognitive-foundry/evidence/holdout-results.json");
const INHERITED_MANIFESTS: &str = include_str!("foundry-expected-manifests.json");

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct Evidence {
    schema: String,
    source_revision: String,
    inherited_sha256: String,
    report_sha256: String,
    candidate_sha256: String,
    manifest_sha256: String,
    dataset_sha256: String,
    training_sha256: String,
    holdout_results_sha256: String,
    outcome: String,
    promotable: bool,
    experiment: Value,
    datasets: Vec<Dataset>,
}
#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct Dataset {
    id: String,
    label: String,
    rights: String,
    training_provenance: String,
    holdout_provenance: String,
    train_sha256: String,
    holdout_sha256: String,
    train_count: u64,
    holdout_count: u64,
    overlap: u64,
}
#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct Version {
    id: &'static str,
    label: &'static str,
    checkpoint_sha256: String,
    eligible: bool,
    kind: &'static str,
    detail: &'static str,
}
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Snapshot {
    head: String,
    current: String,
    versions: Vec<Version>,
    datasets: Vec<Dataset>,
    experiment: Value,
    personality: Value,
    history: Vec<Row>,
    admission: Value,
    monday: Value,
}
#[derive(Clone, Debug, Deserialize, Serialize, PartialEq, Eq)]
#[serde(deny_unknown_fields)]
struct Row {
    seq: usize,
    kind: String,
    from: String,
    to: String,
    at: u64,
    reason: String,
    head: String,
    prior: String,
    bundle_sha256: String,
}
struct History {
    chain: Ledger,
    rows: Vec<Row>,
}
fn io(_: std::io::Error) -> String {
    "Cognitive Foundry local custody unavailable or redirected.".into()
}
fn encode<T: Serialize>(x: &T) -> Res<Vec<u8>> {
    serde_json::to_vec(x).map_err(|_| "Could not encode cognitive evidence.".into())
}
fn pin(s: &str, n: usize) -> bool {
    s.len() == n
        && s.bytes()
            .all(|c| c.is_ascii_digit() || (b'a'..=b'f').contains(&c))
}
fn now() -> Res<u64> {
    Ok(SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_err(|_| "Local clock unavailable.")?
        .as_secs())
}
fn root(p: &Path) -> PathBuf {
    p.join("cognitive-research-v1")
}
fn slot(i: usize) -> String {
    format!("{i:03}.research")
}
fn load_evidence() -> Res<(Evidence, Value)> {
    let ev: Evidence =
        serde_json::from_str(EVIDENCE).map_err(|_| "Invalid R3.0 evidence index.")?;
    let original: Value =
        serde_json::from_str(INHERITED_MANIFESTS).map_err(|_| "Inherited baseline missing.")?;
    let report: Value =
        serde_json::from_slice(REPORT).map_err(|_| "Invalid pinned R3.0 evaluation.")?;
    let manifest: Value =
        serde_json::from_slice(MANIFEST).map_err(|_| "Invalid experiment manifest.")?;
    let data: Value = serde_json::from_slice(DATASET).map_err(|_| "Invalid dataset registry.")?;
    let training: Value =
        serde_json::from_slice(TRAINING).map_err(|_| "Invalid training evidence.")?;
    let primary = report["primary_metric"]
        .as_str()
        .ok_or("Missing pinned metric.")?;
    let cmp = &report["comparison"];
    let metric = |name: &str| {
        cmp[name][primary]
            .as_f64()
            .filter(|x| x.is_finite() && *x >= 0.0)
    };
    let qualifies = match (metric("candidate"), metric("inherited"), metric("ridge")) {
        (Some(c), Some(i), Some(r)) => {
            c <= i
                && c <= r
                && ["candidate", "inherited", "ridge"]
                    .iter()
                    .all(|k| cmp[*k]["valid_fraction"].as_f64() == Some(1.0))
        }
        _ => return Err("Missing or invalid comparison metrics.".into()),
    };
    if !pin(&ev.source_revision, 40)
        || !pin(&ev.inherited_sha256, 64)
        || !pin(&ev.manifest_sha256, 64)
        || !pin(&ev.candidate_sha256, 64)
        || ev.candidate_sha256 == ev.inherited_sha256
        || ev.schema != "phimada.cognitive-foundry.catalog.v1"
        || ev.report_sha256 != sha(REPORT)
        || ev.manifest_sha256 != sha(MANIFEST)
        || ev.candidate_sha256 != sha(CANDIDATE_BYTES)
        || ev.dataset_sha256 != sha(DATASET)
        || ev.training_sha256 != sha(TRAINING)
        || ev.holdout_results_sha256 != sha(HOLDOUT)
        || CANDIDATE_BYTES.len() > 128 * 1024
        || original["scientist"]["checkpoint_sha256"] != ev.inherited_sha256
        || report["schema"] != "phimada.cognitive-foundry.specialist-evaluation.v1"
        || report["candidate_sha256"] != ev.candidate_sha256
        || report["inherited_sha256"] != ev.inherited_sha256
        || report["manifest_sha256"] != ev.manifest_sha256
        || report["outcome"] != ev.outcome
        || report["promotable"] != ev.promotable
        || report["authority"] != "none"
        || primary != "sampling_policy_mae"
        || report["lower_is_better"] != true
        || ev.promotable != qualifies
        || (ev.outcome == "PASS") != qualifies
        || !matches!(ev.outcome.as_str(), "PASS" | "FAIL")
        || manifest["architecture"]["widths"] != json!([5, 48, 48, 3])
        || manifest["architecture"]["parameters"] != 2787
        || manifest["authority"] != "none"
        || manifest["source_commit"] != ev.source_revision
        || manifest["dataset_sha256"] != ev.dataset_sha256
        || manifest["checkpoint_sha256"] != ev.candidate_sha256
        || manifest["training_sha256"] != ev.training_sha256
        || report["dataset_sha256"] != ev.dataset_sha256
        || report["raw_holdout_sha256"] != ev.holdout_results_sha256
        || training["holdout_labels_created_after_checkpoint"] != true
        || training["fit_sets"] != json!(["train", "validation"])
        || data["contains_private_content"] != false
        || data["source_commit"] != ev.source_revision
        || ev.datasets.len() != 1
        || !ev.datasets.iter().all(|d| {
            d.overlap == 0
                && d.train_count > 0
                && d.holdout_count > 0
                && data["partitions"]["train"]["rows_sha256"] == d.train_sha256
                && data["partitions"]["holdout"]["rows_sha256"] == d.holdout_sha256
                && data["partitions"]["train"]["count"] == d.train_count
                && data["partitions"]["holdout"]["count"] == d.holdout_count
                && pin(&d.train_sha256, 64)
                && pin(&d.holdout_sha256, 64)
                && d.train_sha256 != d.holdout_sha256
                && d.rights == "original-procedural-mit-no-private-input"
        })
    {
        return Err("Pinned experiment, dataset, or model identity did not verify.".into());
    }
    Ok((ev, report))
}
impl History {
    fn new() -> Self {
        Self {
            chain: Ledger::new(),
            rows: Vec::new(),
        }
    }
    fn current(&self) -> &str {
        self.rows.last().map_or(ORIGINAL, |x| x.to.as_str())
    }
    fn head(&self) -> String {
        self.chain.root_hex()
    }
    fn append(
        &mut self,
        kind: &str,
        target: &str,
        reason: &str,
        at: u64,
        bundle: &str,
        eligible: bool,
    ) -> Res<Row> {
        if self.rows.len() >= MAX_ROWS
            || at == 0
            || self.rows.last().is_some_and(|r| r.at > at)
            || reason.trim().is_empty()
            || reason.len() > 500
            || reason.chars().any(char::is_control)
        {
            return Err(
                "Expected a bounded single-line human review reason and a valid clock.".into(),
            );
        }
        let current = self.current();
        let permitted = match kind {
            "promote" => target == CANDIDATE && current == ORIGINAL && eligible,
            "rollback" => self.rows.last().is_some_and(|r| {
                r.kind == "promote" && r.to == current && r.from == target && target == ORIGINAL
            }),
            _ => false,
        };
        if !permitted {
            return Err("Decision refused: failed or unverified candidate, stale state, or invalid rollback target.".into());
        }
        let from = current.to_owned();
        let prior = self.head();
        let seq = self.rows.len() + 1;
        let payload = sha(&encode(&(
            POLICY, kind, &from, target, at, reason, bundle, "NONE",
        ))?);
        self.chain.append(ChainEvent {
            observer: "cognitive-foundry-local-review".into(),
            source: "research-pointer".into(),
            tick: seq as u64,
            kind: Kind::Observation,
            statement: payload,
            purpose: POLICY.into(),
            consent: true,
        })?;
        let row = Row {
            seq,
            kind: kind.into(),
            from,
            to: target.into(),
            at,
            reason: reason.into(),
            head: self.head(),
            prior,
            bundle_sha256: bundle.into(),
        };
        self.rows.push(row.clone());
        Ok(row)
    }
}
fn load(path: &Path, bundle: &str, eligible: bool) -> Res<History> {
    let folder = root(path);
    match safe_meta(&folder) {
        Ok(m) if m.is_dir() => {}
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(History::new()),
        _ => return Err("Research ledger path redirected or unavailable.".into()),
    }
    let mut slots = Vec::new();
    for (i, e) in fs::read_dir(&folder).map_err(io)?.enumerate() {
        if i >= MAX_ROWS + 16 {
            return Err("Research ledger entry limit.".into());
        }
        let e = e.map_err(io)?;
        let name = e
            .file_name()
            .into_string()
            .map_err(|_| "Invalid research ledger entry.")?;
        if name.starts_with(".pending-") && name.ends_with(".tmp") {
            continue;
        }
        let n = name
            .strip_suffix(".research")
            .and_then(|s| s.parse::<usize>().ok())
            .ok_or("Unexpected research ledger entry.")?;
        if n == 0 || n > MAX_ROWS || name != slot(n) {
            return Err("Invalid research ledger slot.".into());
        }
        slots.push((n, e.path()));
    }
    slots.sort_by_key(|x| x.0);
    let mut h = History::new();
    for (i, (n, p)) in slots.into_iter().enumerate() {
        if n != i + 1 {
            return Err("Research ledger gap; refusing silent history loss.".into());
        }
        let raw = read_bounded(&p, MAX_RECORD)?;
        let row: Row = serde_json::from_slice(&raw).map_err(|_| "Invalid research ledger row.")?;
        let rebuilt = h.append(&row.kind, &row.to, &row.reason, row.at, bundle, eligible)?;
        if encode(&rebuilt)? != raw {
            return Err("Research ledger or package pin no longer matches.".into());
        }
    }
    Ok(h)
}
fn directory(path: &Path) -> Res<PathBuf> {
    let folder = root(path);
    match fs::create_dir(&folder) {
        Ok(()) => {
            #[cfg(unix)]
            File::open(path).and_then(|f| f.sync_all()).map_err(io)?;
        }
        Err(e) if e.kind() == std::io::ErrorKind::AlreadyExists => {}
        Err(e) => return Err(io(e)),
    }
    if !safe_meta(&folder).map_err(io)?.is_dir() {
        return Err("Research ledger must be a regular local directory.".into());
    }
    Ok(folder)
}
fn write_row(path: &Path, row: &Row) -> Res<()> {
    publish_new(&directory(path)?.join(slot(row.seq)), &encode(row)?)
}
struct DecisionLock(File);
impl Drop for DecisionLock {
    fn drop(&mut self) {
        let _ = self.0.unlock();
    }
}
fn lock(path: &Path) -> Res<DecisionLock> {
    let name = path.join("cognitive-review.lock");
    match safe_meta(&name) {
        Ok(m) if m.is_file() => {}
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => {}
        _ => return Err("Invalid local decision lock.".into()),
    }
    let f = OpenOptions::new()
        .read(true)
        .write(true)
        .create(true)
        .truncate(false)
        .open(name)
        .map_err(io)?;
    f.try_lock()
        .map_err(|_| "Another research decision holds the local slot.")?;
    Ok(DecisionLock(f))
}
pub fn snapshot(path: &Path) -> Res<Snapshot> {
    let (e, r) = load_evidence()?;
    let bundle = sha(EVIDENCE.as_bytes());
    let h = load(path, &bundle, e.promotable)?;
    projection(h, e, r)
}
pub fn decide(
    path: &Path,
    head: &str,
    decision: &str,
    target: &str,
    reason: &str,
) -> Res<Snapshot> {
    let (e, r) = load_evidence()?;
    let bundle = sha(EVIDENCE.as_bytes());
    let _lock = lock(path)?;
    let mut h = load(path, &bundle, e.promotable)?;
    if h.head() != head {
        return Err("Research state changed; reload and review the exact checkpoint.".into());
    }
    let row = h.append(decision, target, reason, now()?, &bundle, e.promotable)?;
    write_row(path, &row)?;
    projection(h, e, r)
}
fn projection(h: History, e: Evidence, report: Value) -> Res<Snapshot> {
    let personality: Value = serde_json::from_str(PERSONALITY)
        .map_err(|_| "Invalid portable personality specification.")?;
    if personality["effectAuthority"] != "NONE"
        || !personality["bindings"]["weights"].is_null()
        || !personality["bindings"]["memory"].is_null()
        || !personality["bindings"]["authorization"].is_null()
    {
        return Err("Personality, memory, weights and authority are not independent.".into());
    }
    let versions = vec![
        Version {
            id: ORIGINAL,
            label: "Inherited PhiScientist",
            checkpoint_sha256: e.inherited_sha256,
            eligible: true,
            kind: "INHERITED_PRESERVED",
            detail: "Original Foundry checkpoint; no weight or routing modification.",
        },
        Version {
            id: CANDIDATE,
            label: "Experiment 001 candidate",
            checkpoint_sha256: e.candidate_sha256,
            eligible: e.promotable,
            kind: "CPU_EXPERIMENT",
            detail: "Review pointer only; never loaded by this application rung.",
        },
    ];
    Ok(Snapshot {
        head: h.head(),
        current: h.current().into(),
        history: h.rows,
        versions,
        datasets: e.datasets,
        experiment: json!({"manifestSha256":e.manifest_sha256,"reportSha256":e.report_sha256,"sourceRevision":e.source_revision,
            "recipe":e.experiment,"outcome":e.outcome,"report":report}),
        personality,
        admission: json!({"desktopTrainingEnabled":false,"supportedReproductionLane":"PINNED_CPU_OFFICE_EXPERIMENT",
            "gpu":"NOT_ADMITTED_NO_PROVEN_HARDWARE_BUDGET","loraQlora":"DEFERRED_TO_SEPARATELY_APPROVED_PHISTREAM_FORGE",
            "scope":"No shell, subprocess, model loading, driver install or network from this desktop feature."}),
        monday: json!({"state":"NOT_RUN_WAVELAB_UNAVAILABLE","scores":null,
            "candidates":["Evilguy 2 14B","Glitch V1 8B","CreativeWriter-Personality 12B","Luna 3.5 9B","Chandler Bing 3B","Monday Local","Qwen3.5 9B"],
            "next":"Use existing MPFB-369 blind scoring and separate memory conditions. Never score availability, advance or fine-tune without actual trials.",
            "privateArchivesUsed":false,"oriExperiments":"Existing isolated evidence-integrity checks remain separate from personality quality."}),
    })
}
#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicUsize, Ordering};

    static TEMP_SEQUENCE: AtomicUsize = AtomicUsize::new(0);

    struct Temp(PathBuf);
    impl Temp {
        fn new() -> Self {
            let timestamp = SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_nanos();
            Self::with_timestamp(timestamp)
        }

        fn with_timestamp(timestamp: u128) -> Self {
            // Windows clock ticks can be shared by simultaneous tests.
            for _ in 0..32 {
                let nonce = TEMP_SEQUENCE.fetch_add(1, Ordering::Relaxed);
                let p = std::env::temp_dir().join(format!(
                    "cognitive-research-{}-{timestamp}-{nonce}",
                    std::process::id()
                ));
                match fs::create_dir(&p) {
                    Ok(()) => return Self(p),
                    Err(err) if err.kind() == std::io::ErrorKind::AlreadyExists => continue,
                    Err(err) => panic!("Could not create Foundry test directory: {err}"),
                }
            }
            panic!("Could not reserve a unique Foundry test directory");
        }
    }
    impl Drop for Temp {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }

    #[test]
    fn parallel_test_directories_are_distinct_at_the_same_clock_tick() {
        let workers: Vec<_> = (0..16)
            .map(|_| std::thread::spawn(|| Temp::with_timestamp(0)))
            .collect();
        let dirs: Vec<_> = workers.into_iter().map(|w| w.join().unwrap()).collect();
        let paths: std::collections::HashSet<_> = dirs.iter().map(|d| &d.0).collect();
        assert_eq!(paths.len(), dirs.len());
        assert!(dirs.iter().all(|d| d.0.is_dir()));
    }

    #[test]
    fn actual_packaged_evidence_keeps_inherited_and_candidate_separate() {
        let t = Temp::new();
        let view = snapshot(&t.0).unwrap();
        assert_eq!(view.current, ORIGINAL);
        assert_ne!(
            view.versions[0].checkpoint_sha256,
            view.versions[1].checkpoint_sha256
        );
        assert!(view.history.is_empty());
        assert_eq!(view.monday["scores"], Value::Null);
        if !view.versions[1].eligible {
            assert!(decide(
                &t.0,
                &view.head,
                "promote",
                CANDIDATE,
                "Review does not override failed gates."
            )
            .is_err());
        } else {
            let picked = decide(
                &t.0,
                &view.head,
                "promote",
                CANDIDATE,
                "Disposable review test only.",
            )
            .unwrap();
            assert_eq!(picked.current, CANDIDATE);
            assert!(decide(
                &t.0,
                &view.head,
                "rollback",
                ORIGINAL,
                "Reject stale fingerprints."
            )
            .is_err());
            let restored = decide(
                &t.0,
                &picked.head,
                "rollback",
                ORIGINAL,
                "Restore inherited pointer in test.",
            )
            .unwrap();
            assert_eq!(restored.current, ORIGINAL);
            assert_eq!(snapshot(&t.0).unwrap().head, restored.head);
        }
    }
    #[test]
    fn holdout_failure_refuses_promotion_and_synthetic_pass_rolls_back_without_loading_weights() {
        let t = Temp::new();
        let mut h = History::new();
        let b = "a".repeat(64);
        assert!(h
            .append(
                "promote",
                CANDIDATE,
                "No unsupported promotion",
                1,
                &b,
                false
            )
            .is_err());
        assert!(h
            .append("rollback", ORIGINAL, "Nothing to roll back", 1, &b, true)
            .is_err());
        let p = h
            .append(
                "promote",
                CANDIDATE,
                "Synthetic fixture gate only",
                2,
                &b,
                true,
            )
            .unwrap();
        write_row(&t.0, &p).unwrap();
        let mut reopened = load(&t.0, &b, true).unwrap();
        assert_eq!(reopened.current(), CANDIDATE);
        assert!(reopened
            .append("rollback", "stranger", "Out of scope", 3, &b, true)
            .is_err());
        let row = reopened
            .append(
                "rollback",
                ORIGINAL,
                "Restore the previously reviewed pointer",
                3,
                &b,
                true,
            )
            .unwrap();
        write_row(&t.0, &row).unwrap();
        let cold = load(&t.0, &b, true).unwrap();
        assert_eq!(cold.current(), ORIGINAL);
        assert_eq!(cold.rows.len(), 2);
        assert_eq!(cold.rows[0], p);
        assert!(load(&t.0, &"b".repeat(64), true).is_err());
    }
}

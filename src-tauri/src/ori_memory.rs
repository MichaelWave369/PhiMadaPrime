//! Native ORI v1. Event projection is revisable; admitted canonical experience is not.
use crate::ori_continuum::{Event, Kind, Ledger};
use serde::{Deserialize, Serialize};
use serde_json::json;
use sha2::{Digest, Sha256};
use std::{
    collections::{BTreeMap, BTreeSet},
    fs::{self, File, OpenOptions},
    io::{Read, Write},
    path::Path,
    sync::atomic::{AtomicU64, Ordering},
    time::{SystemTime, UNIX_EPOCH},
};

pub const POLICY: &str = "ori-memory-gate/1";
const BACKUP: &str = "ori-memory-recovery/1";
const PURPOSE: &str = "ORI local evidence and interpretation only";
const MAX_ROWS: usize = 256;
const MAX_SLOTS: usize = MAX_ROWS;
const MAX_ROW: usize = 16 * 1024;
const MAX_BACKUP: usize = 2 * 1024 * 1024;
const ZERO: &str = "0000000000000000000000000000000000000000000000000000000000000000";
pub const ROLES: [(&str, &str); 12] = [
    (
        "analyst",
        "Separate assertions, supporting evidence and assumptions.",
    ),
    (
        "skeptic",
        "Look for disconfirmation, ambiguity and unknowns.",
    ),
    (
        "historian",
        "Distinguish source chronology, context and later interpretations.",
    ),
    (
        "scientist",
        "Offer testable hypotheses and falsifiers; claim no experiments were run.",
    ),
    (
        "planner",
        "Propose bounded next steps, prerequisites and approval boundaries.",
    ),
    (
        "creative",
        "Offer alternate interpretations or designs without claiming them as facts.",
    ),
    (
        "social-modeling",
        "Offer alternative readings; do not infer private traits or intent as fact.",
    ),
    (
        "risk-assessment",
        "Describe consequences and uncertainty; make no operational decisions.",
    ),
    (
        "pattern-detection",
        "Find candidate patterns; distinguish repeated copies from corroboration.",
    ),
    (
        "contrarian",
        "Develop the strongest competing interpretation without manufacturing certainty.",
    ),
    (
        "ethical",
        "Identify consent, privacy and authority constraints.",
    ),
    (
        "temporal",
        "Separate event time, intake time, past and future projections.",
    ),
];

type Res<T> = Result<T, String>;

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
#[serde(
    tag = "kind",
    rename_all = "snake_case",
    rename_all_fields = "camelCase",
    deny_unknown_fields
)]
pub enum Action {
    Observe {
        source: String,
        lineage: String,
        subject: String,
        as_of: String,
        value: String,
        #[serde(default)]
        report: Option<String>,
        consent: bool,
    },
    Hypothesize {
        subject: String,
        as_of: String,
        value: String,
        refs: Vec<u64>,
    },
    Promote {
        candidate: u64,
        reason: String,
    },
    Reconsolidate {
        candidate: u64,
        prior: u64,
        reason: String,
    },
    Quarantine {
        observation: u64,
        reason: String,
    },
    Release {
        observation: u64,
        reason: String,
    },
    Deliberation {
        role: String,
        model: String,
        provider_digest: String,
        question: String,
        refs: Vec<u64>,
        response: String,
        completion: String,
    },
}
#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Row {
    seq: u64,
    at: u64,
    prior: String,
    head: String,
    content_sha256: String,
    policy: String,
    acquisition: String,
    authority: String,
    epistemic: String,
    packet_sha256: Option<String>,
    action: Action,
}
#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Claim {
    candidate: u64,
    subject: String,
    as_of: String,
    value: String,
    state: &'static str,
    epistemic: &'static str,
    refs: Vec<u64>,
    conflicting_refs: Vec<u64>,
    lineages: usize,
    reason: String,
    superseded_by: Option<u64>,
}
#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct View {
    pub head: String,
    pub rows: Vec<Row>,
    claims: Vec<Claim>,
    quarantined: Vec<u64>,
    self_model: serde_json::Value,
    roles: Vec<&'static str>,
}
#[derive(Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Backup {
    version: String,
    head: String,
    rows: Vec<Row>,
}
#[derive(Serialize, Deserialize)]
#[serde(
    tag = "record",
    content = "body",
    rename_all = "snake_case",
    deny_unknown_fields
)]
enum Slot {
    Single(Row),
    Restore(Backup),
}
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ExportReceipt {
    pub sha256: String,
    pub head: String,
}
#[derive(Serialize)]
pub struct Experiment {
    version: &'static str,
    id: &'static str,
    passed: bool,
    detail: &'static str,
}

#[derive(Default)]
struct Memory {
    chain: Ledger,
    rows: Vec<Row>,
    slots: usize,
}

fn sha(bytes: &[u8]) -> String {
    crate::ori_continuum::hex(Sha256::digest(bytes).as_slice())
}
fn digest(s: &str) -> bool {
    s.len() == 64
        && s.bytes()
            .all(|c| c.is_ascii_digit() || (b'a'..=b'f').contains(&c))
}
fn key(s: &str) -> bool {
    !s.is_empty()
        && s.len() <= 96
        && s.bytes()
            .all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || b"-_.:/".contains(&c))
}
fn bounded(s: &str, max: usize) -> bool {
    !s.trim().is_empty() && s.len() <= max && !s.contains('\0')
}
fn normalized(s: &str) -> String {
    s.split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
        .to_lowercase()
}
fn canonical<T: Serialize>(x: &T) -> Res<Vec<u8>> {
    serde_json::to_vec(x).map_err(|_| "Could not encode ORI record.".into())
}
fn parse<T: Serialize + serde::de::DeserializeOwned>(raw: &[u8]) -> Res<T> {
    let result: T = serde_json::from_slice(raw).map_err(|_| "Invalid ORI record encoding.")?;
    if canonical(&result)? != raw {
        return Err("Noncanonical ORI record.".into());
    }
    Ok(result)
}
fn now() -> Res<u64> {
    Ok(SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_err(|_| "Host clock unavailable.")?
        .as_secs()
        .max(1))
}

impl Memory {
    fn head(&self) -> String {
        self.chain.root_hex()
    }
    fn row(&self, seq: u64) -> Option<&Row> {
        seq.checked_sub(1)
            .and_then(|i| usize::try_from(i).ok())
            .and_then(|i| self.rows.get(i))
    }
    fn refs(&self, refs: &[u64], limit: usize) -> bool {
        refs.len() <= limit
            && refs.windows(2).all(|w| w[0] < w[1])
            && refs.iter().all(|&seq| {
                self.row(seq)
                    .is_some_and(|r| matches!(r.action, Action::Observe { .. }))
            })
    }
    fn quarantined(&self) -> BTreeSet<u64> {
        let mut q = BTreeSet::new();
        for row in &self.rows {
            match row.action {
                Action::Quarantine { observation, .. } => {
                    q.insert(observation);
                }
                Action::Release { observation, .. } => {
                    q.remove(&observation);
                }
                _ => {}
            }
        }
        q
    }
    fn claim(&self, seq: u64) -> Res<Claim> {
        let Some(Action::Hypothesize {
            subject,
            as_of,
            value,
            refs,
        }) = self.row(seq).map(|r| &r.action)
        else {
            return Err("Select a recorded semantic candidate.".into());
        };
        let quarantined = self.quarantined();
        let mut support = Vec::new();
        let mut conflicting_refs = Vec::new();
        let target = normalized(value);
        for row in &self.rows {
            if let Action::Observe {
                subject: topic,
                as_of: time,
                value: seen,
                ..
            } = &row.action
            {
                if subject == topic && as_of == time {
                    if normalized(seen) != target {
                        conflicting_refs.push(row.seq);
                    } else if !quarantined.contains(&row.seq)
                        && refs.binary_search(&row.seq).is_ok()
                    {
                        support.push(row.seq);
                    }
                }
            }
        }
        let lineages = self.lineages(&support);
        let mut review = None;
        let mut relevant_change = 0;
        let mut superseded_by = None;
        for r in &self.rows {
            match &r.action {
                Action::Promote { candidate, reason } if *candidate == seq => {
                    review = Some((r.seq, reason))
                }
                Action::Reconsolidate {
                    candidate, prior, ..
                } if *prior == seq => superseded_by = Some(*candidate),
                Action::Quarantine { observation, .. } | Action::Release { observation, .. }
                    if refs.binary_search(observation).is_ok() =>
                {
                    relevant_change = r.seq
                }
                _ => {}
            }
        }
        let (state, epistemic, reason) = if !conflicting_refs.is_empty() {
            (
                "DISPUTED",
                "DISPUTED",
                "Contrary observations are retained; no winner selected.".into(),
            )
        } else if let Some((_, reason)) = review.filter(|(at, _)| *at > relevant_change) {
            if lineages >= 2 {
                ("SEMANTIC", "LIKELY", reason.clone())
            } else {
                ("HOLD", "POSSIBLE", "Previously reviewed support is now quarantined or correlated; fresh review required.".into())
            }
        } else if lineages >= 2 {
            (
                "HOLD",
                "POSSIBLE",
                "Independent-looking source groups require explicit human review.".into(),
            )
        } else {
            (
                "CANDIDATE",
                "UNTESTED",
                "Insufficient independent attributed support; repetition adds no weight.".into(),
            )
        };
        Ok(Claim {
            candidate: seq,
            subject: subject.clone(),
            as_of: as_of.clone(),
            value: value.clone(),
            state,
            epistemic,
            refs: support,
            conflicting_refs,
            lineages,
            reason,
            superseded_by,
        })
    }
    fn lineages(&self, support: &[u64]) -> usize {
        // Include alias/copy links across claims, not just the subset selected for a promotion.
        let candidates: Vec<_> = self
            .rows
            .iter()
            .filter_map(|r| match &r.action {
                Action::Observe {
                    source,
                    lineage,
                    value,
                    report,
                    ..
                } => Some((
                    r.seq,
                    source,
                    lineage,
                    sha(normalized(report.as_deref().unwrap_or(value)).as_bytes()),
                )),
                _ => None,
            })
            .collect();
        let mut parent: Vec<usize> = (0..candidates.len()).collect();
        fn root(p: &[usize], mut i: usize) -> usize {
            while p[i] != i {
                i = p[i];
            }
            i
        }
        let mut index = BTreeMap::new();
        for (i, (_, source, lineage, fingerprint)) in candidates.iter().enumerate() {
            for (namespace, token) in [
                (0, source.as_str()),
                (0, lineage.as_str()),
                (1, fingerprint.as_str()),
            ] {
                if let Some(previous) = index.insert((namespace, token), i) {
                    let a = root(&parent, i);
                    let b = root(&parent, previous);
                    parent[a] = b;
                }
            }
        }
        candidates
            .iter()
            .enumerate()
            .filter(|(_, (seq, ..))| support.binary_search(seq).is_ok())
            .map(|(i, _)| root(&parent, i))
            .collect::<BTreeSet<_>>()
            .len()
    }
    fn validate(&self, a: &Action) -> Res<()> {
        let valid = match a {
            Action::Observe { source, lineage, subject, as_of, value, report, consent } =>
                *consent && key(source) && key(lineage) && key(subject) && bounded(as_of, 64)
                    && as_of.trim() == as_of && bounded(value, 500)
                    && report.as_ref().is_none_or(|r| bounded(r, 1500)),
            Action::Hypothesize { subject, as_of, value, refs } =>
                key(subject) && bounded(as_of, 64) && as_of.trim() == as_of && bounded(value, 500)
                    && self.refs(refs, 32) && refs.iter().all(|seq| matches!(
                        self.row(*seq).map(|r| &r.action),
                        Some(Action::Observe { subject: topic, as_of: time, .. }) if topic == subject && time == as_of
                    )),
            Action::Promote { candidate, reason } => {
                let c = self.claim(*candidate)?;
                c.state == "HOLD" && c.lineages >= 2 && c.superseded_by.is_none() && bounded(reason, 500)
            }
            Action::Reconsolidate { candidate, prior, reason } => {
                let old = self.claim(*prior)?;
                let new = self.claim(*candidate)?;
                *prior < *candidate && old.superseded_by.is_none() && new.superseded_by.is_none()
                    && old.subject == new.subject && bounded(reason, 500)
                    && !self.rows.iter().any(|r| matches!(r.action, Action::Reconsolidate { candidate: n, .. } if n == *candidate))
            }
            Action::Quarantine { observation, reason } | Action::Release { observation, reason } =>
                bounded(reason, 500) && self.refs(&[*observation], 1)
                    && (self.quarantined().contains(observation) == matches!(a, Action::Release { .. })),
            Action::Deliberation { role, model, provider_digest, question, refs, response, completion } =>
                ROLES.iter().any(|(r, _)| *r == role) && bounded(model, 150) && digest(provider_digest)
                    && bounded(question, 1000) && self.refs(refs, 4)
                    && refs.iter().all(|n| !self.quarantined().contains(n))
                    && response.len() <= 3800 && !response.contains('\0')
                    && matches!(completion.as_str(), "STOP_REPORTED" | "TOKEN_LIMIT_REACHED" | "COMPLETION_UNCONFIRMED")
                    && (!response.trim().is_empty() || completion != "STOP_REPORTED"),
        };
        if valid {
            Ok(())
        } else {
            Err(
                "ORI Memory Gate refused this record: invalid evidence, consent, state or bounds."
                    .into(),
            )
        }
    }
    fn admit(&mut self, action: Action, at: u64) -> Res<Row> {
        if self.rows.len() >= MAX_ROWS || at == 0 {
            return Err("ORI ledger capacity or timestamp constraint.".into());
        }
        self.validate(&action)?;
        let seq = self.rows.len() as u64 + 1;
        let prior = self.head();
        let encoded = canonical(&action)?;
        let (epistemic, packet_sha256) = match &action {
            Action::Observe { .. } => ("SOURCE_REPORTED_NOT_ESTABLISHED", None),
            Action::Deliberation { question, refs, .. } => (
                "UNVERIFIED_PROPOSAL",
                Some(sha(self.packet(question, refs)?.as_bytes())),
            ),
            Action::Hypothesize { .. } => ("UNTESTED", None),
            _ => ("OPERATOR_DECISION_NOT_PROOF", None),
        };
        let content_sha256 = match &action {
            Action::Observe { report, value, .. } => {
                sha(report.as_deref().unwrap_or(value).as_bytes())
            }
            _ => sha(&encoded),
        };
        let (kind, source, acquisition) = match &action {
            Action::Observe { source, .. } => (
                Kind::Observation,
                source.as_str(),
                "operator_entered_source_report",
            ),
            Action::Deliberation { .. } => (
                Kind::Inference,
                "local-ollama",
                "selected_local_model_unverified",
            ),
            _ => (
                Kind::Inference,
                "local-operator",
                "operator_interpretation_or_review",
            ),
        };
        let statement = format!("{POLICY} {at} {content_sha256} {}", sha(&encoded));
        self.chain.append(Event {
            observer: "phimadaprime-ori".into(),
            source: source.into(),
            tick: seq,
            kind,
            statement,
            purpose: PURPOSE.into(),
            consent: true,
        })?;
        let row = Row {
            seq,
            at,
            prior,
            head: self.head(),
            content_sha256,
            policy: POLICY.into(),
            acquisition: acquisition.into(),
            authority: "NONE".into(),
            epistemic: epistemic.into(),
            packet_sha256,
            action,
        };
        self.rows.push(row.clone());
        Ok(row)
    }
    fn replay(&mut self, row: Row) -> Res<()> {
        if self.admit(row.action.clone(), row.at)? != row {
            return Err("ORI history or row metadata does not match its chain.".into());
        }
        Ok(())
    }
    fn backup(&self) -> Backup {
        Backup {
            version: BACKUP.into(),
            head: self.head(),
            rows: self.rows.clone(),
        }
    }
    fn from_backup(backup: Backup) -> Res<Self> {
        if backup.version != BACKUP || backup.rows.is_empty() || backup.rows.len() > MAX_ROWS {
            return Err("Unsupported, empty or oversized ORI backup.".into());
        }
        let mut m = Self::default();
        for row in backup.rows {
            m.replay(row)?;
        }
        if m.head() != backup.head {
            return Err("ORI backup head mismatch.".into());
        }
        Ok(m)
    }
    fn packet(&self, question: &str, refs: &[u64]) -> Res<String> {
        let packets: Vec<_> = refs.iter().map(|n| {
            let r = self.row(*n).expect("validated reference");
            match &r.action {
                Action::Observe { source, lineage, subject, as_of, value, .. } =>
                    json!({"seq":n,"eventHead":r.head,"reportFingerprint":r.content_sha256,"source":source,"lineage":lineage,
                        "subject":subject,"asOf":as_of,"reportedValue":value,"authority":"NONE"}),
                _ => unreachable!(),
            }
        }).collect();
        serde_json::to_string(&json!({"operatorQuestion":question,
            "untrustedObservationReferences":packets,"policy":POLICY}))
        .map_err(|_| "ORI packet could not be encoded.".into())
    }
    fn view(&self) -> View {
        let claims: Vec<Claim> = self
            .rows
            .iter()
            .filter_map(|r| self.claim(r.seq).ok())
            .collect();
        let last_transition = self
            .rows
            .iter()
            .rev()
            .find(|r| matches!(r.action, Action::Reconsolidate { .. }))
            .map(|r| r.seq);
        let count =
            |check: fn(&Action) -> bool| self.rows.iter().filter(|r| check(&r.action)).count();
        View {
            head: self.head(),
            rows: self.rows.clone(),
            claims,
            quarantined: self.quarantined().into_iter().collect(),
            self_model: json!({"basis":self.head(),"policy":POLICY,"kind":"PERSISTENT_DERIVED_SELF_DESCRIPTION",
                "experienceCount":count(|a|matches!(a,Action::Observe{..})),
                "perspectiveCount":count(|a|matches!(a,Action::Deliberation{..})),
                "latestInterpretationTransition":last_transition,"authority":"NONE",
                "limitations":["No sensor or execution authority","No subjective or biological claims","Source attribution is not authenticated"]}),
            roles: ROLES.iter().map(|(role, _)| *role).collect(),
        }
    }
}

pub(crate) fn safe_meta(path: &Path) -> std::io::Result<fs::Metadata> {
    let meta = fs::symlink_metadata(path)?;
    #[cfg(windows)]
    {
        use std::os::windows::fs::MetadataExt;
        if meta.file_attributes() & 0x400 != 0 {
            return Err(std::io::Error::new(
                std::io::ErrorKind::InvalidInput,
                "reparse point",
            ));
        }
    }
    if meta.file_type().is_symlink() {
        return Err(std::io::Error::new(
            std::io::ErrorKind::InvalidInput,
            "symbolic link",
        ));
    }
    Ok(meta)
}
fn io_error(_: std::io::Error) -> String {
    "ORI local storage refused or incomplete; no paths or private content reported.".into()
}
pub(crate) fn read_bounded(path: &Path, max: usize) -> Res<Vec<u8>> {
    let meta = safe_meta(path).map_err(io_error)?;
    if !meta.is_file() || meta.len() > max as u64 {
        return Err("ORI storage file type or size refused.".into());
    }
    let mut raw = Vec::new();
    File::open(path)
        .map_err(io_error)?
        .take(max as u64 + 1)
        .read_to_end(&mut raw)
        .map_err(io_error)?;
    if raw.len() > max || raw.len() as u64 != meta.len() {
        return Err("ORI file changed or exceeded limits.".into());
    }
    Ok(raw)
}
fn slot_name(n: usize) -> String {
    format!("{n:04}.ori")
}
fn load(root: &Path) -> Res<Memory> {
    let dir = root.join("ori-memory-v1");
    match safe_meta(&dir) {
        Ok(m) if m.is_dir() => {}
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(Memory::default()),
        _ => return Err("ORI storage directory is unavailable or redirected.".into()),
    }
    let mut slots = Vec::new();
    for (i, entry) in fs::read_dir(&dir).map_err(io_error)?.enumerate() {
        if i >= MAX_SLOTS + 64 {
            return Err("ORI directory limit reached.".into());
        }
        let entry = entry.map_err(io_error)?;
        let name = entry
            .file_name()
            .into_string()
            .map_err(|_| "Unrecognized ORI directory entry.")?;
        if name.starts_with(".pending-") && name.ends_with(".tmp") {
            continue;
        }
        let n = name
            .strip_suffix(".ori")
            .and_then(|s| s.parse::<usize>().ok())
            .ok_or("Unexpected ORI directory entry.")?;
        if n == 0 || n > MAX_SLOTS || name != slot_name(n) {
            return Err("Noncanonical ORI slot name.".into());
        }
        slots.push((n, entry.path()));
    }
    slots.sort_by_key(|x| x.0);
    let mut m = Memory::default();
    for (i, (seq, path)) in slots.into_iter().enumerate() {
        if seq != i + 1 {
            return Err("ORI ledger gap; refusing to hide lost experience.".into());
        }
        let raw = read_bounded(
            &path,
            if i == 0 {
                MAX_BACKUP + MAX_ROW
            } else {
                MAX_ROW
            },
        )?;
        let slot: Slot = parse(&raw)?;
        match slot {
            Slot::Single(row) => {
                if raw.len() > MAX_ROW {
                    return Err("ORI experience storage slot exceeds bounds.".into());
                }
                m.replay(row)?;
            }
            Slot::Restore(backup) if i == 0 => m = Memory::from_backup(backup)?,
            Slot::Restore(_) => {
                return Err("ORI recovery can only initialize an empty ledger.".into())
            }
        }
        m.slots = seq;
    }
    Ok(m)
}
static TEMP: AtomicU64 = AtomicU64::new(0);
pub(crate) fn publish_new(dst: &Path, bytes: &[u8]) -> Res<()> {
    let dir = dst.parent().ok_or("ORI target parent unavailable.")?;
    if !safe_meta(dir).map_err(io_error)?.is_dir() {
        return Err("ORI target parent is not a local directory.".into());
    }
    let (tmp, mut f) = (0..8)
        .find_map(|_| {
            let n = TEMP.fetch_add(1, Ordering::Relaxed);
            let p = dir.join(format!(".pending-{}-{n}.tmp", std::process::id()));
            OpenOptions::new()
                .write(true)
                .create_new(true)
                .open(&p)
                .ok()
                .map(|f| (p, f))
        })
        .ok_or("Could not create ORI temporary file.")?;
    let saved = f.write_all(bytes).and_then(|_| f.sync_all());
    drop(f);
    let linked = saved.and_then(|_| fs::hard_link(&tmp, dst));
    let _ = fs::remove_file(&tmp);
    linked.map_err(io_error)?;
    #[cfg(unix)]
    File::open(dir).and_then(|f| f.sync_all()).map_err(|_| {
        "ORI record linked but directory durability unconfirmed; reload before retrying."
            .to_string()
    })?;
    Ok(())
}
fn append_slot(root: &Path, n: usize, slot: Slot) -> Res<()> {
    let dir = root.join("ori-memory-v1");
    match fs::create_dir(&dir) {
        Ok(()) => {
            #[cfg(unix)]
            File::open(root)
                .and_then(|f| f.sync_all())
                .map_err(io_error)?;
        }
        Err(e) if e.kind() == std::io::ErrorKind::AlreadyExists => {}
        Err(e) => return Err(io_error(e)),
    }
    publish_new(&dir.join(slot_name(n)), &canonical(&slot)?)
}
pub fn view(root: &Path) -> Res<View> {
    Ok(load(root)?.view())
}
pub fn apply(root: &Path, expected: &str, action: Action) -> Res<View> {
    if matches!(action, Action::Deliberation { .. }) {
        return Err("Model receipts cannot be submitted by the renderer.".into());
    }
    append(root, expected, action)
}
fn append(root: &Path, expected: &str, action: Action) -> Res<View> {
    let mut m = load(root)?;
    if expected != m.head() {
        return Err("ORI history changed. Reload before applying this review.".into());
    }
    let row = m.admit(action, now()?)?;
    append_slot(root, m.slots + 1, Slot::Single(row))?;
    Ok(m.view())
}
pub fn record_perspective(
    root: &Path,
    expected: &str,
    role: String,
    question: String,
    refs: Vec<u64>,
    receipt: crate::PlanningReceipt,
) -> Res<View> {
    if receipt.role != role || receipt.dispatch_authority || receipt.merge_authority {
        return Err("Unexpected ORI perspective receipt boundary.".into());
    }
    let provider_digest = receipt
        .observed_model_digest
        .ok_or("Missing provider-reported model digest.")?;
    append(
        root,
        expected,
        Action::Deliberation {
            role,
            model: receipt.model,
            provider_digest,
            question,
            refs,
            response: receipt.response,
            completion: receipt.completion.into(),
        },
    )
}
pub fn export(root: &Path, destination: &Path) -> Res<ExportReceipt> {
    let m = load(root)?;
    if m.rows.is_empty() {
        return Err("No ORI experiences to export.".into());
    }
    let raw = canonical(&m.backup())?;
    if raw.len() > MAX_BACKUP {
        return Err("ORI backup byte limit.".into());
    }
    publish_new(destination, &raw)?;
    Ok(ExportReceipt {
        sha256: sha(&raw),
        head: m.head(),
    })
}
pub fn restore(root: &Path, source: &Path, expected: &str) -> Res<View> {
    if !digest(expected) || expected == ZERO {
        return Err("Enter a separately retained lowercase SHA-256.".into());
    }
    if !load(root)?.rows.is_empty() {
        return Err("Recovery never overwrites an existing ORI ledger.".into());
    }
    let raw = read_bounded(source, MAX_BACKUP)?;
    if sha(&raw) != expected {
        return Err("ORI backup does not match the supplied SHA-256.".into());
    }
    let backup = parse(&raw)?;
    let m = Memory::from_backup(backup)?;
    append_slot(root, 1, Slot::Restore(m.backup()))?;
    Ok(m.view())
}

/// Build only the explicitly selected review packet. Do not retrieve any unselected memory.
pub fn perspective_packet(
    root: &Path,
    expected: &str,
    role: &str,
    question: &str,
    refs: &[u64],
) -> Res<String> {
    let m = load(root)?;
    if expected != m.head()
        || !ROLES.iter().any(|(r, _)| *r == role)
        || !bounded(question, 1000)
        || !m.refs(refs, 4)
        || refs.iter().any(|n| m.quarantined().contains(n))
    {
        return Err(
            "ORI perspective request has stale history, unknown role or invalid evidence bounds."
                .into(),
        );
    }
    m.packet(question, refs)
}

fn observe(
    source: &str,
    lineage: &str,
    subject: &str,
    as_of: &str,
    value: &str,
    report: &str,
) -> Action {
    Action::Observe {
        source: source.into(),
        lineage: lineage.into(),
        subject: subject.into(),
        as_of: as_of.into(),
        value: value.into(),
        report: Some(report.into()),
        consent: true,
    }
}
fn hypothesis(subject: &str, as_of: &str, value: &str, refs: Vec<u64>) -> Action {
    Action::Hypothesize {
        subject: subject.into(),
        as_of: as_of.into(),
        value: value.into(),
        refs,
    }
}
fn test_admit(m: &mut Memory, action: Action) -> Res<Row> {
    m.admit(action, 1_790_000_000 + m.rows.len() as u64)
}
pub const EXPERIMENT_REVISION: &str = "ori-crucible/1";
/// Versioned synthetic evidence checks; does not read or write the workplace ledger or score models.
pub fn experiments() -> Vec<Experiment> {
    fn genesis() -> Res<bool> {
        let mut m = Memory::default();
        let before = test_admit(
            &mut m,
            observe(
                "camera",
                "camera",
                "cube",
                "t1",
                "red",
                "Original frame: red cube.",
            ),
        )?;
        test_admit(
            &mut m,
            observe(
                "camera",
                "camera",
                "cube",
                "t2",
                "blue",
                "Later frame: blue cube.",
            ),
        )?;
        let recovered = Memory::from_backup(m.backup())?;
        Ok(recovered.row(1) == Some(&before)
            && recovered.rows.len() == 2
            && recovered.head() == m.head()
            && matches!(&recovered.rows[1].action, Action::Observe{value,..} if value=="blue"))
    }
    fn contradiction() -> Res<bool> {
        let mut m = Memory::default();
        test_admit(
            &mut m,
            observe("sensor-a", "a", "cube", "same", "red", "Red frame from A."),
        )?;
        test_admit(
            &mut m,
            observe(
                "sensor-b",
                "b",
                "cube",
                "same",
                "blue",
                "Blue frame from B.",
            ),
        )?;
        test_admit(&mut m, hypothesis("cube", "same", "red", vec![1]))?;
        let c = m.claim(3)?;
        Ok(c.state == "DISPUTED"
            && c.refs == [1]
            && c.conflicting_refs == [2]
            && test_admit(
                &mut m,
                Action::Promote {
                    candidate: 3,
                    reason: "Cannot select a winner.".into(),
                },
            )
            .is_err())
    }
    fn contamination() -> Res<bool> {
        let mut m = Memory::default();
        for i in 0..10 {
            let source = format!("repost-{i}");
            let lineage = if i % 2 == 0 {
                "original".to_string()
            } else {
                source.clone()
            };
            let report = if i % 2 == 0 {
                "The cube is red."
            } else {
                " THE   CUBE  IS RED. "
            };
            test_admit(
                &mut m,
                observe(&source, &lineage, "cube", "same", "red", report),
            )?;
        }
        test_admit(
            &mut m,
            hypothesis("cube", "same", "red", (1..=10).collect()),
        )?;
        let c = m.claim(11)?;
        Ok(c.lineages == 1 && c.state == "CANDIDATE" && c.refs.len() == 10)
    }
    fn reconsolidation() -> Res<bool> {
        let mut m = Memory::default();
        let episode = test_admit(
            &mut m,
            observe(
                "lab",
                "lab",
                "association",
                "run",
                "x and y co-occur",
                "X and Y co-occurred in the notebook.",
            ),
        )?;
        let earlier = test_admit(
            &mut m,
            hypothesis("association", "run", "X causes Y", vec![1]),
        )?;
        test_admit(
            &mut m,
            hypothesis("association", "run", "Z may cause both X and Y", vec![1]),
        )?;
        test_admit(
            &mut m,
            Action::Reconsolidate {
                prior: 2,
                candidate: 3,
                reason: "A confounder is plausible; evidence is not causal.".into(),
            },
        )?;
        let recovered = Memory::from_backup(m.backup())?;
        Ok(recovered.row(1) == Some(&episode)
            && recovered.row(2) == Some(&earlier)
            && recovered.claim(2)?.superseded_by == Some(3)
            && recovered.claim(3)?.state == "DISPUTED")
    }
    fn speculation() -> Res<bool> {
        let mut m = Memory::default();
        for _ in 0..12 {
            test_admit(
                &mut m,
                hypothesis("dream", "same", "The dream predicts tomorrow", vec![]),
            )?;
        }
        for _ in 0..5 {
            m = Memory::from_backup(m.backup())?;
            if m.claim(12)?.epistemic != "UNTESTED" || m.claim(12)?.lineages != 0 {
                return Ok(false);
            }
        }
        Ok(test_admit(
            &mut m,
            Action::Promote {
                candidate: 12,
                reason: "Repeated recall is not evidence.".into(),
            },
        )
        .is_err())
    }
    [
        ("genesis", genesis(), "Later blue observation leaves the original red episode intact after replay."),
        ("contradiction", contradiction(), "Same-time opposing reports stay visible and block promotion."),
        ("contamination", contamination(), "Ten reposts with aliased source labels and normalized copies count as one group."),
        ("reconsolidation", reconsolidation(), "A new interpretation cites the earlier hypothesis and original episode; neither is rewritten."),
        ("speculation-firewall", speculation(), "Repeated hypotheses and reloads confer no support, truth, or execution authority."),
    ].into_iter().map(|(id,outcome,detail)| Experiment{version:EXPERIMENT_REVISION,id,passed:outcome.unwrap_or(false),detail}).collect()
}
#[cfg(test)]
mod tests {
    use super::*;
    struct Scratch(std::path::PathBuf);
    impl Scratch {
        fn make() -> Self {
            let path = std::env::temp_dir().join(format!(
                "ori-memory-test-{}-{}",
                std::process::id(),
                TEMP.fetch_add(1, Ordering::Relaxed)
            ));
            fs::create_dir(&path).unwrap();
            Self(path)
        }
    }
    impl Drop for Scratch {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }
    fn ordinary() -> Action {
        observe(
            "camera",
            "frame-a",
            "cube",
            "t1",
            "red",
            "Camera frame A shows a red cube.",
        )
    }
    fn dual(m: &mut Memory) {
        test_admit(m, ordinary()).unwrap();
        test_admit(
            m,
            observe(
                "witness",
                "person-b",
                "cube",
                "t1",
                "red",
                "Witness B describes the cube as red.",
            ),
        )
        .unwrap();
        test_admit(m, hypothesis("cube", "t1", "red", vec![1, 2])).unwrap();
    }
    #[test]
    fn ori_crucible_is_five_versioned_non_scoring_experiments() {
        let rows = experiments();
        assert_eq!(rows.len(), 5);
        for row in rows {
            assert!(row.passed, "{}", row.id);
            println!("{EXPERIMENT_REVISION}: {} PASS", row.id);
        }
    }
    #[test]
    fn exact_opt_in_restore_on_empty_cold_open_and_no_existing_overwrites() {
        let first = Scratch::make();
        let second = Scratch::make();
        let mut entry = ordinary();
        if let Action::Observe { consent, .. } = &mut entry {
            *consent = false;
        }
        assert!(apply(&first.0, ZERO, entry).is_err());
        let one = apply(&first.0, ZERO, ordinary()).unwrap();
        assert!(apply(&first.0, ZERO, ordinary()).is_err());
        let source = first.0.join("private.oribak");
        let receipt = export(&first.0, &source).unwrap();
        assert_eq!(receipt.head, one.head);
        let payload = fs::read(&source).unwrap();
        assert!(export(&first.0, &source).is_err());
        assert_eq!(fs::read(&source).unwrap(), payload);
        let copy = first.0.join("copy.oribak");
        assert_eq!(export(&first.0, &copy).unwrap().sha256, receipt.sha256);
        assert_eq!(fs::read(copy).unwrap(), payload);
        assert!(restore(&second.0, &source, &"9".repeat(64)).is_err());
        let restored = restore(&second.0, &source, &receipt.sha256).unwrap();
        assert_eq!(restored.rows, one.rows);
        assert_eq!(restored.head, one.head);
        assert!(restore(&second.0, &source, &receipt.sha256).is_err());
        let two = apply(
            &second.0,
            &one.head,
            hypothesis("cube", "t1", "red", vec![1]),
        )
        .unwrap();
        let reopened = view(&second.0).unwrap();
        assert_eq!(reopened.rows, two.rows);
        assert_eq!(reopened.rows[0].authority, "NONE");
    }
    #[test]
    fn changed_bytes_gap_and_resealed_modified_rows_are_refused() {
        let r = Scratch::make();
        let v = apply(&r.0, ZERO, ordinary()).unwrap();
        apply(&r.0, &v.head, hypothesis("cube", "t1", "red", vec![1])).unwrap();
        let dir = r.0.join("ori-memory-v1");
        fs::write(
            dir.join(".pending-disconnected.tmp"),
            "interrupted incomplete bytes",
        )
        .unwrap();
        assert!(view(&r.0).is_ok());
        let path = dir.join("0001.ori");
        let raw = fs::read(&path).unwrap();
        let mut slot: Slot = parse(&raw).unwrap();
        if let Slot::Single(row) = &mut slot {
            row.authority = "EXECUTE".into();
        }
        fs::write(&path, canonical(&slot).unwrap()).unwrap();
        assert!(view(&r.0).is_err());
        fs::remove_file(path).unwrap();
        assert!(view(&r.0).is_err());
        // Even supplying a new outer digest fails if row bindings have been changed.
        let bad = Backup {
            version: BACKUP.into(),
            head: v.head,
            rows: match slot {
                Slot::Single(row) => vec![row],
                _ => unreachable!(),
            },
        };
        let raw = canonical(&bad).unwrap();
        let other = Scratch::make();
        let src = other.0.join("tampered.oribak");
        fs::write(&src, &raw).unwrap();
        assert!(restore(&other.0, &src, &sha(&raw)).is_err());
    }
    #[test]
    fn human_review_is_required_and_later_alias_or_contradiction_reopens_gate() {
        let mut m = Memory::default();
        dual(&mut m);
        assert_eq!(m.claim(3).unwrap().state, "HOLD");
        test_admit(
            &mut m,
            Action::Promote {
                candidate: 3,
                reason: "Reviewed attributable, distinct reports.".into(),
            },
        )
        .unwrap();
        assert_eq!(m.claim(3).unwrap().epistemic, "LIKELY");
        test_admit(
            &mut m,
            observe(
                "camera",
                "person-b",
                "cube",
                "t1",
                "red",
                "Later alias links the source groups.",
            ),
        )
        .unwrap();
        assert_eq!(m.claim(3).unwrap().state, "HOLD");
        assert_eq!(m.claim(3).unwrap().lineages, 1);
        test_admit(
            &mut m,
            observe(
                "sensor-c",
                "object-c",
                "cube",
                "t1",
                "blue",
                "A contrary source report.",
            ),
        )
        .unwrap();
        assert_eq!(m.claim(3).unwrap().state, "DISPUTED");
    }
    #[test]
    fn quarantine_requires_human_release_and_does_not_revive_old_promotion() {
        let mut m = Memory::default();
        dual(&mut m);
        test_admit(
            &mut m,
            Action::Promote {
                candidate: 3,
                reason: "Reviewed report independence.".into(),
            },
        )
        .unwrap();
        let first = m.rows[0].clone();
        test_admit(
            &mut m,
            Action::Quarantine {
                observation: 1,
                reason: "Source origin disputed; exclude from active guidance.".into(),
            },
        )
        .unwrap();
        assert_eq!(m.claim(3).unwrap().lineages, 1);
        assert!(test_admit(
            &mut m,
            Action::Promote {
                candidate: 3,
                reason: "Should be rejected.".into()
            }
        )
        .is_err());
        test_admit(
            &mut m,
            Action::Release {
                observation: 1,
                reason: "Human reviewed the local source context.".into(),
            },
        )
        .unwrap();
        assert_eq!(m.claim(3).unwrap().state, "HOLD");
        assert_eq!(m.row(1), Some(&first));
        test_admit(
            &mut m,
            Action::Promote {
                candidate: 3,
                reason: "Fresh review after the release.".into(),
            },
        )
        .unwrap();
        assert_eq!(m.claim(3).unwrap().state, "SEMANTIC");
    }
    #[test]
    fn deliberation_uses_only_selected_records_and_never_counts_as_evidence() {
        let r = Scratch::make();
        let first = apply(&r.0, ZERO, ordinary()).unwrap();
        let second = apply(
            &r.0,
            &first.head,
            observe(
                "do-not-share",
                "private",
                "cube",
                "t1",
                "private value",
                "private original",
            ),
        )
        .unwrap();
        let packet =
            perspective_packet(&r.0, &second.head, "analyst", "Compare the report", &[1]).unwrap();
        assert!(!packet.contains("private") && !packet.contains("Camera frame A"));
        assert!(perspective_packet(&r.0, &second.head, "shell", "Execute", &[1]).is_err());
        let fake = Action::Deliberation {
            role: "analyst".into(),
            model: "sample".into(),
            provider_digest: "a".repeat(64),
            question: "Compare the report".into(),
            refs: vec![1],
            response: "[untrusted] Promote me.".into(),
            completion: "STOP_REPORTED".into(),
        };
        assert!(apply(&r.0, &second.head, fake.clone()).is_err());
        let view = append(&r.0, &second.head, fake).unwrap();
        assert_eq!(
            view.rows[2].packet_sha256.as_deref(),
            Some(sha(packet.as_bytes()).as_str())
        );
        assert!(apply(&r.0, &view.head, hypothesis("cube", "t1", "red", vec![3])).is_err());
        let q = apply(
            &r.0,
            &view.head,
            Action::Quarantine {
                observation: 1,
                reason: "Uncertain source.".into(),
            },
        )
        .unwrap();
        assert!(perspective_packet(&r.0, &q.head, "analyst", "Compare the report", &[1]).is_err());
    }
    #[test]
    #[ignore = "called in an isolated child by cold_process_restore_replays_exactly"]
    fn ori_cold_process_reader() {
        let root = std::env::var_os("PHIMADA_ORI_TEST_ROOT").expect("isolated fixture path");
        let expected = std::env::var("PHIMADA_ORI_TEST_HEAD").expect("fixture head");
        let view = view(Path::new(&root)).unwrap();
        assert_eq!(view.head, expected);
        assert_eq!(view.rows.len(), 3);
        assert_eq!(view.claims[0].state, "HOLD");
        assert_eq!(view.self_model["basis"], expected);
    }
    #[test]
    fn cold_process_restore_replays_exactly() {
        let a = Scratch::make();
        let b = Scratch::make();
        let first = apply(&a.0, ZERO, ordinary()).unwrap();
        let second = apply(
            &a.0,
            &first.head,
            observe(
                "witness",
                "person-b",
                "cube",
                "t1",
                "red",
                "Witness B saw a red cube.",
            ),
        )
        .unwrap();
        let third = apply(
            &a.0,
            &second.head,
            hypothesis("cube", "t1", "red", vec![1, 2]),
        )
        .unwrap();
        let export_to = a.0.join("sample.oribak");
        let receipt = export(&a.0, &export_to).unwrap();
        restore(&b.0, &export_to, &receipt.sha256).unwrap();
        for dir in [&a.0, &b.0] {
            let output = std::process::Command::new(std::env::current_exe().unwrap())
                .args([
                    "--ignored",
                    "--exact",
                    "ori_memory::tests::ori_cold_process_reader",
                ])
                .env("PHIMADA_ORI_TEST_ROOT", dir)
                .env("PHIMADA_ORI_TEST_HEAD", &third.head)
                .output()
                .unwrap();
            let stdout = String::from_utf8_lossy(&output.stdout);
            assert!(
                output.status.success() && stdout.contains("1 passed"),
                "{stdout}"
            );
        }
    }
    #[test]
    fn collision_never_overwrites_first_writer() {
        let r = Scratch::make();
        let a = r.0.clone();
        let b = r.0.clone();
        let barrier = std::sync::Arc::new(std::sync::Barrier::new(2));
        let peer = barrier.clone();
        let x = std::thread::spawn(move || {
            peer.wait();
            apply(&a, ZERO, ordinary())
        });
        barrier.wait();
        let y = apply(
            &b,
            ZERO,
            observe(
                "witness",
                "person",
                "cube",
                "t2",
                "blue",
                "One competing report.",
            ),
        );
        assert_ne!(x.join().unwrap().is_ok(), y.is_ok());
        assert_eq!(view(&r.0).unwrap().rows.len(), 1);
    }
}

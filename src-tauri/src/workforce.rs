//! One-path, networkless documentation pilot. No Git, shell, model or publication API.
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
    time::{Instant, SystemTime, UNIX_EPOCH},
};

type Res<T> = Result<T, String>;
const SCHEMA: &str = "phimada.workforce.manifest.v1";
const HANDOFF: &str = "phimada.workforce.handoff.v1";
const POLICY: &str = "human-api-liberation/docs-1";
const MAX_MISSIONS: usize = 32;
const MAX_EVENTS: usize = 16;
const MAX_ROW: usize = 24 * 1024;
const MAX_DOC: usize = 4096;
const MAX_TIME: u64 = 5000;
const TTL: u64 = 900;
const CONCURRENCY: u8 = 1;
const NETWORK: &str = "DENY";
const OPS: [&str; 3] = [
    "materialize_markdown",
    "verify_markdown",
    "prepare_local_handoff",
];
const FORBIDDEN: [&str; 7] = [
    "repository_write",
    "merge",
    "deploy",
    "destructive",
    "credentials",
    "shell",
    "external_network",
];
const GATES: [&str; 5] = [
    "exact_manifest",
    "isolated_path",
    "utf8_lf",
    "exact_artifact",
    "authority_none",
];
const CHECKS: [&str; 4] = [
    "isolated_path",
    "utf8_lf",
    "exact_artifact",
    "authority_none",
];
const ROLES: [&str; 4] = [
    "human_architect",
    "local_markdown_worker",
    "static_verifier",
    "independent_reviewer",
];

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
#[serde(deny_unknown_fields)]
pub struct Manifest {
    schema: String,
    pub repo: String,
    source_sha: String,
    pub path: String,
    objective: String,
    title: String,
    body: String,
    max_bytes: usize,
    max_ms: u64,
    max_workers: u8,
    network: String,
    operations: Vec<String>,
    prohibitions: Vec<String>,
    gates: Vec<String>,
    expires_at: u64,
    roles: Vec<String>,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum State {
    Proposed,
    Scoped,
    Authorized,
    Queued,
    Running,
    Verifying,
    ReviewReady,
    Closed,
    Blocked,
    Failed,
    Cancelled,
    Expired,
    Revoked,
}
#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
#[serde(deny_unknown_fields)]
pub struct ReviewReceipt {
    verifier: String,
    artifact_sha256: String,
    manifest_sha256: String,
    checks: Vec<String>,
}
#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Row {
    pub seq: usize,
    pub at: u64,
    pub prior: String,
    pub head: String,
    pub state: State,
    pub actor: String,
    pub evidence: String,
    manifest_sha256: String,
    manifest: Option<Manifest>,
    receipt: Option<ReviewReceipt>,
}
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct View {
    pub id: String,
    pub head: String,
    pub state: State,
    pub manifest: Manifest,
    pub manifest_sha: String,
    pub events: Vec<Row>,
    pub expired: bool,
    pub artifact: Option<String>,
    pub externally_reviewed: bool,
}
#[derive(Serialize)]
pub struct Export {
    pub sha256: String,
}
struct Mission {
    id: String,
    chain: Ledger,
    events: Vec<Row>,
}
fn strings(items: &[&str]) -> Vec<String> {
    items.iter().map(|s| s.to_string()).collect()
}
fn err(_: std::io::Error) -> String {
    "Workforce local custody path refused or unavailable.".into()
}
fn now() -> Res<u64> {
    Ok(SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_err(|_| "Local clock is unavailable.")?
        .as_secs())
}
fn encoded<T: Serialize>(x: &T) -> Res<Vec<u8>> {
    serde_json::to_vec(x).map_err(|_| "Workforce evidence serialization failed.".into())
}
fn hash<T: Serialize>(x: &T) -> Res<String> {
    let value = serde_json::to_value(x).map_err(|_| "Workforce canonical object unavailable.")?;
    Ok(sha(&encoded(&value)?))
}
fn hex(s: &str, n: usize) -> bool {
    s.len() == n
        && s.bytes()
            .all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b))
}
fn slug(s: &str) -> bool {
    let Some((a, b)) = s.split_once('/') else {
        return false;
    };
    [a, b].into_iter().all(|part| {
        !part.is_empty()
            && part.len() <= 100
            && part != "."
            && part != ".."
            && part
                .bytes()
                .all(|x| x.is_ascii_alphanumeric() || b"-_.".contains(&x))
    })
}
fn doc_path(s: &str) -> bool {
    s.strip_prefix("docs/")
        .and_then(|v| v.strip_suffix(".md"))
        .is_some_and(|v| {
            !v.is_empty()
                && v.len() <= 64
                && v.as_bytes()[0].is_ascii_lowercase()
                && v.bytes()
                    .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')
                && !matches!(
                    v,
                    "con"
                        | "prn"
                        | "aux"
                        | "nul"
                        | "com1"
                        | "com2"
                        | "com3"
                        | "com4"
                        | "com5"
                        | "com6"
                        | "com7"
                        | "com8"
                        | "com9"
                        | "lpt1"
                        | "lpt2"
                        | "lpt3"
                        | "lpt4"
                        | "lpt5"
                        | "lpt6"
                        | "lpt7"
                        | "lpt8"
                        | "lpt9"
                )
        })
}
fn prose(text: &str, max: usize, multiline: bool) -> bool {
    let lower = text.to_ascii_lowercase();
    !text.trim().is_empty()
        && text.len() <= max
        && text.trim() == text
        && !text.contains(['<', '>', '`', '[', ']'])
        && !lower.contains("http:")
        && !lower.contains("https:")
        && !text
            .lines()
            .any(|line| line.trim_start().starts_with("~~~") || line.starts_with("    "))
        && !text
            .chars()
            .any(|c| c.is_control() && !(multiline && c == '\n'))
}
impl Manifest {
    fn valid(&self) -> bool {
        self.schema == SCHEMA
            && slug(&self.repo)
            && hex(&self.source_sha, 40)
            && self.source_sha != "0".repeat(40)
            && doc_path(&self.path)
            && prose(&self.objective, 600, false)
            && prose(&self.title, 100, false)
            && prose(&self.body, 3700, true)
            && self.title.len() + self.body.len() + 5 <= MAX_DOC
            && self.max_bytes == MAX_DOC
            && self.max_ms == MAX_TIME
            && self.max_workers == CONCURRENCY
            && self.network == NETWORK
            && self.operations == strings(&OPS)
            && self.prohibitions == strings(&FORBIDDEN)
            && self.gates == strings(&GATES)
            && self.expires_at > 0
            && self.roles == strings(&ROLES)
    }
    fn bytes(&self) -> Vec<u8> {
        format!("# {}\n\n{}\n", self.title, self.body).into_bytes()
    }
}
fn folder(root: &Path) -> PathBuf {
    root.join("workforce-v1")
}
fn event_name(seq: usize) -> String {
    format!("{seq:03}.work")
}
fn ensure_dir(p: &Path) -> Res<()> {
    match fs::create_dir(p) {
        Ok(()) => {
            #[cfg(unix)]
            File::open(p.parent().ok_or("No workforce directory parent.")?)
                .and_then(|f| f.sync_all())
                .map_err(err)?;
        }
        Err(e) if e.kind() == std::io::ErrorKind::AlreadyExists => {}
        Err(e) => return Err(err(e)),
    }
    if !safe_meta(p).map_err(err)?.is_dir() {
        return Err("Workforce requires a regular directory.".into());
    }
    Ok(())
}
fn path(root: &Path, id: &str) -> Res<PathBuf> {
    if !hex(id, 64) || !safe_meta(&folder(root)).map_err(err)?.is_dir() {
        return Err("Invalid workforce identity or root.".into());
    }
    let p = folder(root).join(id);
    if !safe_meta(&p).map_err(err)?.is_dir() {
        return Err("Invalid workforce directory.".into());
    }
    Ok(p)
}
struct SlotGuard(File);

impl Drop for SlotGuard {
    fn drop(&mut self) {
        // On Unix, another thread can fork while this action holds the file.
        // Its pre-exec copy shares the original open-file description. Closing
        // this handle alone can then leave the completed action's lock held.
        // Release explicitly before close; the critical section has ended.
        let _ = self.0.unlock();
    }
}

fn guard(root: &Path) -> Res<SlotGuard> {
    let p = root.join("workforce.lock");
    match safe_meta(&p) {
        Ok(m) if m.is_file() => {}
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => {}
        _ => return Err("Invalid workforce lock.".into()),
    }
    let file = OpenOptions::new()
        .write(true)
        .read(true)
        .create(true)
        .truncate(false)
        .open(p)
        .map_err(err)?;
    file.try_lock()
        .map_err(|_| "Another workforce action holds the one local slot.")?;
    Ok(SlotGuard(file))
}
fn verify_readback(m: &Manifest, raw: &[u8]) -> Res<ReviewReceipt> {
    let text = std::str::from_utf8(raw).map_err(|_| "Worker output was not UTF-8.")?;
    let prefix = text.strip_prefix("# ").ok_or("Missing heading.")?;
    let (title, rest) = prefix
        .split_once("\n\n")
        .ok_or("Missing document section.")?;
    let body = rest
        .strip_suffix('\n')
        .ok_or("Missing final line ending.")?;
    if !m.valid()
        || raw.len() > m.max_bytes
        || title != m.title
        || body != m.body
        || text.contains('\r')
    {
        return Err("Worker did not produce the exact approved document.".into());
    }
    Ok(ReviewReceipt {
        verifier: "workforce-static-v1".into(),
        artifact_sha256: sha(raw),
        manifest_sha256: hash(m)?,
        checks: strings(&CHECKS),
    })
}
fn evidence(s: State) -> (&'static str, &'static str) {
    match s {
        State::Proposed => (
            "operator",
            "Immutable manifest proposed; no live repository access.",
        ),
        State::Scoped => (
            "native_scope_guard",
            "One exact repo, revision, path, operation, and bounded document.",
        ),
        State::Authorized => (
            "local_operator",
            "Explicit consent bound to exact manifest digest; local-only.",
        ),
        State::Queued => (
            "native_admission",
            "One local slot; no tool, provider, shell, or network.",
        ),
        State::Running => (
            "native_admission",
            "Durable start recorded before materializing any artifact.",
        ),
        State::Verifying => (
            "native_coordinator",
            "Read-back verification started; no worker self-certification.",
        ),
        State::ReviewReady => (
            "workforce-static-v1",
            "Static checks passed; external independent review and publication remain separate.",
        ),
        State::Closed => (
            "local_operator",
            "Operator closed local review; no external action was performed.",
        ),
        State::Blocked => (
            "native_recovery",
            "Interrupted work with no recoverable proof; no worker rerun.",
        ),
        State::Failed => (
            "native_coordinator",
            "Local materialization or read-back verification failed.",
        ),
        State::Cancelled => (
            "local_operator",
            "Mission stopped; no authority can be resumed.",
        ),
        State::Expired => (
            "native_scope_guard",
            "The original authorization time window expired.",
        ),
        State::Revoked => (
            "local_operator",
            "Local authorization revoked permanently; historical bytes retained.",
        ),
    }
}
fn allowed(from: State, to: State) -> bool {
    use State::*;
    if matches!(to, Cancelled | Revoked) {
        return !matches!(from, Closed | Cancelled | Revoked | Expired);
    }
    if to == Expired {
        return matches!(
            from,
            Proposed | Scoped | Authorized | Queued | Running | Verifying | ReviewReady
        );
    }
    matches!(
        (from, to),
        (Proposed, Scoped)
            | (Scoped, Authorized)
            | (Authorized, Queued)
            | (Queued, Running)
            | (Running, Verifying)
            | (Verifying, ReviewReady)
            | (ReviewReady, Closed)
            | (Running | Verifying, Blocked | Failed)
    )
}
impl Mission {
    fn empty(id: &str) -> Self {
        Self {
            id: id.into(),
            chain: Ledger::new(),
            events: Vec::new(),
        }
    }
    fn manifest(&self) -> &Manifest {
        self.events[0].manifest.as_ref().expect("validated genesis")
    }
    fn state(&self) -> State {
        self.events.last().expect("validated genesis").state
    }
    fn head(&self) -> String {
        self.chain.root_hex()
    }
    fn add(
        &mut self,
        state: State,
        at: u64,
        manifest: Option<Manifest>,
        receipt: Option<ReviewReceipt>,
    ) -> Res<Row> {
        if self.events.len() >= MAX_EVENTS
            || at == 0
            || self.events.last().is_some_and(|r| at < r.at)
        {
            return Err("Workforce event limit or clock rollback.".into());
        }
        let m = if self.events.is_empty() {
            let m = manifest.as_ref().ok_or("Missing initial manifest.")?;
            if state != State::Proposed
                || !m.valid()
                || m.expires_at.saturating_sub(at) != TTL
                || hash(m)? != self.id
            {
                return Err("Invalid mission genesis.".into());
            }
            m
        } else {
            if manifest.is_some() || !allowed(self.state(), state) {
                return Err("Workforce transition refused.".into());
            }
            self.manifest()
        };
        if matches!(
            state,
            State::Scoped
                | State::Authorized
                | State::Queued
                | State::Running
                | State::Verifying
                | State::ReviewReady
        ) && at >= m.expires_at
        {
            return Err("Manifest expired; no admissible work.".into());
        }
        if state == State::Expired && at < m.expires_at {
            return Err("Manifest did not expire.".into());
        }
        let identity = hash(m)?;
        if state == State::ReviewReady {
            if receipt != Some(verify_readback(m, &m.bytes())?) {
                return Err("Exact static verifier receipt required.".into());
            }
        } else if receipt.is_some() {
            return Err("Unexpected verifier receipt.".into());
        }
        let (actor, note) = evidence(state);
        let seq = self.events.len() + 1;
        let prior = self.head();
        let content = hash(&(
            POLICY, &self.id, at, state, actor, note, &identity, &manifest, &receipt,
        ))?;
        self.chain.append(ChainEvent {
            observer: "phimadaprime-workforce".into(),
            source: self.id.clone(),
            tick: seq as u64,
            kind: Kind::Observation,
            statement: content,
            purpose: POLICY.into(),
            consent: true,
        })?;
        let row = Row {
            seq,
            at,
            prior,
            head: self.head(),
            state,
            actor: actor.into(),
            evidence: note.into(),
            manifest_sha256: identity,
            manifest,
            receipt,
        };
        self.events.push(row.clone());
        Ok(row)
    }
    fn view(self, root: &Path) -> Res<View> {
        let reviewed = self.events.iter().find_map(|r| r.receipt.as_ref());
        let artifact = if let Some(check) = reviewed {
            let raw = read_bounded(&path(root, &self.id)?.join("artifact.md"), MAX_DOC)?;
            if verify_readback(self.manifest(), &raw)? != *check {
                return Err("Artifact evidence no longer matches the ledger.".into());
            }
            Some(String::from_utf8(raw).map_err(|_| "Artifact UTF-8 invalid.")?)
        } else {
            None
        };
        Ok(View {
            id: self.id.clone(),
            head: self.head(),
            state: self.state(),
            manifest: self.manifest().clone(),
            manifest_sha: self.id.clone(),
            expired: now()? >= self.manifest().expires_at,
            events: self.events,
            artifact,
            externally_reviewed: false,
        })
    }
}
fn load(root: &Path, id: &str) -> Res<Mission> {
    let p = path(root, id)?;
    let mut slots = Vec::new();
    for (i, entry) in fs::read_dir(&p).map_err(err)?.enumerate() {
        if i >= MAX_EVENTS + 16 {
            return Err("Workforce directory entry limit.".into());
        }
        let e = entry.map_err(err)?;
        let name = e
            .file_name()
            .into_string()
            .map_err(|_| "Invalid workforce entry name.")?;
        if name == "artifact.md" || name.starts_with(".pending-") && name.ends_with(".tmp") {
            continue;
        }
        let n = name
            .strip_suffix(".work")
            .and_then(|n| n.parse::<usize>().ok())
            .ok_or("Unexpected workforce entry.")?;
        if n == 0 || n > MAX_EVENTS || name != event_name(n) {
            return Err("Noncanonical workforce event slot.".into());
        }
        slots.push((n, e.path()));
    }
    slots.sort_by_key(|x| x.0);
    let mut m = Mission::empty(id);
    for (i, (n, p)) in slots.into_iter().enumerate() {
        if n != i + 1 {
            return Err("Workforce ledger has an event gap.".into());
        }
        let raw = read_bounded(&p, MAX_ROW)?;
        let row: Row =
            serde_json::from_slice(&raw).map_err(|_| "Invalid workforce event schema.")?;
        let rebuilt = m.add(row.state, row.at, row.manifest, row.receipt)?;
        if encoded(&rebuilt)? != raw {
            return Err("Workforce custody replay mismatch.".into());
        }
    }
    if m.events.is_empty() {
        return Err("Incomplete workforce genesis.".into());
    }
    Ok(m)
}
fn save(
    root: &Path,
    m: &mut Mission,
    state: State,
    at: u64,
    manifest: Option<Manifest>,
    receipt: Option<ReviewReceipt>,
) -> Res<()> {
    let p = path(root, &m.id)?;
    let row = m.add(state, at, manifest, receipt)?;
    let bytes = encoded(&row)?;
    if bytes.len() > MAX_ROW {
        return Err("Oversized workforce event.".into());
    }
    publish_new(&p.join(event_name(row.seq)), &bytes)
}
pub fn propose(
    root: &Path,
    repo: String,
    source_sha: String,
    path_name: String,
    objective: String,
    title: String,
    body: String,
) -> Res<View> {
    let _guard = guard(root)?;
    let at = now()?;
    let m = Manifest {
        schema: SCHEMA.into(),
        repo,
        source_sha,
        path: path_name,
        objective,
        title,
        body,
        max_bytes: MAX_DOC,
        max_ms: MAX_TIME,
        max_workers: CONCURRENCY,
        network: NETWORK.into(),
        operations: strings(&OPS),
        prohibitions: strings(&FORBIDDEN),
        gates: strings(&GATES),
        expires_at: at + TTL,
        roles: strings(&ROLES),
    };
    if !m.valid() {
        return Err("Only one exact repository, SHA, new docs filename, and bounded plain Markdown are supported.".into());
    }
    let id = hash(&m)?;
    ensure_dir(&folder(root))?;
    let p = folder(root).join(&id);
    // No fresh approval can silently revive the same objective/path/content, even with a later TTL.
    for existing in list_all(root)? {
        let old = existing.manifest();
        if old.repo.eq_ignore_ascii_case(&m.repo)
            && old.source_sha == m.source_sha
            && old.path == m.path
        {
            return Err("A mission for this exact source path is already recorded. Review its original state; no automatic duplicate approval.".into());
        }
    }
    if fs::read_dir(folder(root))
        .map_err(err)?
        .take(MAX_MISSIONS)
        .count()
        >= MAX_MISSIONS
    {
        return Err("Workforce mission capacity.".into());
    }
    fs::create_dir(&p).map_err(err)?;
    #[cfg(unix)]
    File::open(folder(root))
        .and_then(|f| f.sync_all())
        .map_err(err)?;
    let mut session = Mission::empty(&id);
    save(root, &mut session, State::Proposed, at, Some(m), None)?;
    session.view(root)
}
fn list_all(root: &Path) -> Res<Vec<Mission>> {
    let p = folder(root);
    match safe_meta(&p) {
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(vec![]),
        Ok(m) if m.is_dir() => {}
        _ => return Err("Workforce registry root refused.".into()),
    }
    let mut out = Vec::new();
    for (i, e) in fs::read_dir(&p).map_err(err)?.enumerate() {
        if i >= MAX_MISSIONS {
            return Err("Workforce mission capacity.".into());
        }
        let e = e.map_err(err)?;
        let id = e
            .file_name()
            .into_string()
            .map_err(|_| "Invalid workforce entry.")?;
        if !hex(&id, 64) {
            return Err("Unrecognized workforce mission entry.".into());
        }
        if safe_meta(&e.path().join(event_name(1))).is_err() {
            continue;
        }
        out.push(load(root, &id)?);
    }
    Ok(out)
}
pub fn list(root: &Path, repo: &str) -> Res<Vec<View>> {
    if !slug(repo) {
        return Err("Invalid exact repository name.".into());
    }
    let mut out = Vec::new();
    for m in list_all(root)? {
        if m.manifest().repo == repo {
            out.push(m.view(root)?);
        }
    }
    out.sort_by_key(|v| std::cmp::Reverse(v.events[0].at));
    Ok(out)
}
fn check_head(m: &Mission, head: &str) -> Res<()> {
    if m.head() != head {
        return Err("Workforce state changed. Reload before confirming.".into());
    }
    Ok(())
}
fn lead(root: &Path, m: &mut Mission, next: State) -> Res<bool> {
    let at = now()?;
    if at >= m.manifest().expires_at && allowed(m.state(), State::Expired) {
        save(root, m, State::Expired, at, None, None)?;
        return Ok(false);
    }
    save(root, m, next, at, None, None)?;
    Ok(true)
}
fn finalize(root: &Path, m: &mut Mission, p: &Path) -> Res<()> {
    let started = Instant::now();
    if m.state() == State::Running && !lead(root, m, State::Verifying)? {
        return Ok(());
    }
    let receipt = read_bounded(p, MAX_DOC).and_then(|raw| verify_readback(m.manifest(), &raw));
    let at = now()?;
    if at >= m.manifest().expires_at {
        save(root, m, State::Expired, at, None, None)?;
    } else if let Ok(receipt) =
        receipt.filter_time(started.elapsed().as_millis() <= MAX_TIME as u128)
    {
        save(root, m, State::ReviewReady, at, None, Some(receipt))?;
    } else {
        save(root, m, State::Failed, at, None, None)?;
    }
    Ok(())
}
trait BoundedResult<T> {
    fn filter_time(self, within: bool) -> Res<T>;
}
impl<T> BoundedResult<T> for Res<T> {
    fn filter_time(self, within: bool) -> Res<T> {
        if within {
            self
        } else {
            Err("Time budget exceeded.".into())
        }
    }
}
pub fn action(root: &Path, id: &str, head: &str, action: &str, manifest_sha: &str) -> Res<View> {
    let _guard = guard(root)?;
    let mut m = load(root, id)?;
    check_head(&m, head)?;
    if matches!(action, "authorize" | "run") && manifest_sha != id {
        return Err("Exact reviewed manifest SHA-256 is required.".into());
    }
    match action {
        "scope" => {
            lead(root, &mut m, State::Scoped)?;
        }
        "authorize" | "run" => {
            if action == "authorize" && !lead(root, &mut m, State::Authorized)? {
                return m.view(root);
            }
            if m.state() == State::Authorized && !lead(root, &mut m, State::Queued)? {
                return m.view(root);
            }
            if m.state() != State::Queued {
                return Err("No unconsumed authorized task is queued.".into());
            }
            if !lead(root, &mut m, State::Running)? {
                return m.view(root);
            }
            let p = path(root, id)?.join("artifact.md");
            let started = Instant::now();
            if publish_new(&p, &m.manifest().bytes()).is_err()
                || started.elapsed().as_millis() > MAX_TIME as u128
            {
                lead(root, &mut m, State::Failed)?;
            } else {
                finalize(root, &mut m, &p)?;
            }
        }
        "recover" => {
            if !matches!(m.state(), State::Running | State::Verifying) {
                return Err("No interrupted running or verifying mission.".into());
            }
            let p = path(root, id)?.join("artifact.md");
            if safe_meta(&p).is_ok() {
                finalize(root, &mut m, &p)?;
            } else {
                lead(root, &mut m, State::Blocked)?;
            }
        }
        "revoke" => {
            save(root, &mut m, State::Revoked, now()?, None, None)?;
        }
        "cancel" => {
            save(root, &mut m, State::Cancelled, now()?, None, None)?;
        }
        "close" => {
            save(root, &mut m, State::Closed, now()?, None, None)?;
        }
        _ => return Err("Unsupported workforce transition.".into()),
    }
    m.view(root)
}
// Human file creation is a separate capability. Keep the mission locked across
// the final decision and commit, but never across a user interaction.
pub(crate) fn with_reviewed_document<T>(
    root: &Path,
    id: &str,
    head: &str,
    visit: impl FnOnce(&View, &str, u64, &[u8]) -> Res<T>,
) -> Res<T> {
    let _guard = guard(root)?;
    let m = load(root, id)?;
    check_head(&m, head)?;
    let view = m.view(root)?;
    if view.state != State::ReviewReady || view.expired || view.manifest_sha != id {
        return Err("An unexpired, review-ready mission is required.".into());
    }
    let bytes = view.artifact.as_deref().ok_or("No reviewed artifact.")?.as_bytes();
    visit(&view, &view.manifest.source_sha, view.manifest.expires_at, bytes)
}

pub fn export(root: &Path, id: &str, head: &str, dest: &Path) -> Res<Export> {
    let _guard = guard(root)?;
    let m = load(root, id)?;
    check_head(&m, head)?;
    if m.state() != State::ReviewReady || now()? >= m.manifest().expires_at {
        return Err("Only an unexpired review-ready mission can prepare a handoff.".into());
    }
    let raw = read_bounded(&path(root, id)?.join("artifact.md"), MAX_DOC)?;
    let receipt = verify_readback(m.manifest(), &raw)?;
    if m.events.last().and_then(|r| r.receipt.as_ref()) != Some(&receipt) {
        return Err("Review receipt mismatch.".into());
    }
    let artifact = String::from_utf8(raw).map_err(|_| "UTF-8 artifact required.")?;
    let packet: Value = json!({"schema":HANDOFF,"mission_id":id,"manifest_sha256":hash(m.manifest())?,"manifest":m.manifest(),
        "artifact":{"path":m.manifest().path,"text":artifact,"sha256":receipt.artifact_sha256},
        "receipt":receipt,"ledger_head":m.head(),"authority":"NONE"});
    let bytes = encoded(&packet)?;
    publish_new(dest, &bytes)?;
    Ok(Export {
        sha256: sha(&bytes),
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    const REPO: &str = "example-labs/SyntheticOffice";
    const BODY:&str="Inspect the exact source pin before reviewing.\nThe local package has no external authority.";
    struct Temp(PathBuf);
    impl Temp {
        fn make() -> Self {
            let p = std::env::temp_dir().join(format!(
                "workforce-test-{}-{}",
                std::process::id(),
                SystemTime::now()
                    .duration_since(UNIX_EPOCH)
                    .unwrap()
                    .as_nanos()
            ));
            fs::create_dir(&p).unwrap();
            Self(p)
        }
    }
    impl Drop for Temp {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }
    fn new(root: &Path) -> View {
        propose(
            root,
            REPO.into(),
            "a".repeat(40),
            "docs/workforce-review.md".into(),
            "Explain local evidence boundaries".into(),
            "Review the local mission".into(),
            BODY.into(),
        )
        .unwrap()
    }
    fn scope(root: &Path, v: &View) -> View {
        action(root, &v.id, &v.head, "scope", "").unwrap()
    }
    #[test]
    fn pilot_exact_scope_single_gate_to_review_with_verifier_and_real_handoff() {
        let t = Temp::make();
        let proposed = new(&t.0);
        assert_eq!(proposed.state, State::Proposed);
        assert!(action(
            &t.0,
            &proposed.id,
            &proposed.head,
            "authorize",
            &proposed.id
        )
        .is_err());
        let scoped = scope(&t.0, &proposed);
        assert!(action(&t.0, &scoped.id, &scoped.head, "authorize", &"b".repeat(64)).is_err());
        let ready = action(&t.0, &scoped.id, &scoped.head, "authorize", &scoped.id).unwrap();
        assert_eq!(ready.state, State::ReviewReady);
        assert!(!ready.externally_reviewed);
        assert!(ready.artifact.as_ref().unwrap().contains(BODY));
        assert_eq!(
            ready.events.iter().map(|r| r.state).collect::<Vec<_>>(),
            [
                State::Proposed,
                State::Scoped,
                State::Authorized,
                State::Queued,
                State::Running,
                State::Verifying,
                State::ReviewReady
            ]
        );
        let dst = t.0.join("receipt.workreview");
        let evidence = export(&t.0, &ready.id, &ready.head, &dst).unwrap();
        let packet: Value = serde_json::from_slice(&fs::read(&dst).unwrap()).unwrap();
        assert_eq!(packet["authority"], "NONE");
        assert_eq!(packet["manifest_sha256"], ready.id);
        assert_eq!(evidence.sha256, sha(&fs::read(&dst).unwrap()));
        if let Some(target) = std::env::var_os("PHIMADA_WORKFORCE_SYNTHETIC_PACKET") {
            publish_new(Path::new(&target), &fs::read(&dst).unwrap()).unwrap();
            println!(
                "packet_sha256={} manifest_sha256={}",
                evidence.sha256, ready.id
            );
        }
        assert!(action(&t.0, &ready.id, &ready.head, "run", &ready.id).is_err());
        assert!(export(&t.0, &ready.id, &ready.head, &dst).is_err());
        assert!(list(&t.0, "example-labs/Other").unwrap().is_empty());
        assert_eq!(list(&t.0, REPO).unwrap()[0].head, ready.head);
        let revoked = action(&t.0, &ready.id, &ready.head, "revoke", "").unwrap();
        assert_eq!(revoked.state, State::Revoked);
        assert!(revoked.artifact.is_some());
        assert!(export(
            &t.0,
            &revoked.id,
            &revoked.head,
            &t.0.join("revoked.workreview")
        )
        .is_err());
        assert!(action(&t.0, &revoked.id, &revoked.head, "run", &revoked.id).is_err());
    }
    #[test]
    fn pilot_escapes_bad_source_duplicates_and_wrong_paths_are_refused() {
        let t = Temp::make();
        for input in [
            "docs/../secrets.md",
            "docs/subdir/test.md",
            "DOCS/test.md",
            "docs/run.js",
            "docs/con.md",
            "../outside.md",
            "docs/.hidden.md",
        ] {
            assert!(propose(
                &t.0,
                REPO.into(),
                "a".repeat(40),
                input.into(),
                "Example".into(),
                "Example".into(),
                "None".into()
            )
            .is_err());
        }
        assert!(propose(
            &t.0,
            REPO.into(),
            "a".repeat(39),
            "docs/test.md".into(),
            "Example".into(),
            "Example".into(),
            "None".into()
        )
        .is_err());
        assert!(propose(
            &t.0,
            REPO.into(),
            "a".repeat(40),
            "docs/test.md".into(),
            "Example".into(),
            "Example".into(),
            "<a>bad</a>".into()
        )
        .is_err());
        let _ = new(&t.0);
        assert!(propose(
            &t.0,
            REPO.into(),
            "a".repeat(40),
            "docs/workforce-review.md".into(),
            "Another".into(),
            "Another".into(),
            "Different".into()
        )
        .is_err());
    }
    #[test]
    #[ignore = "Used as a separate process to prove cold restart"]
    fn workforce_recovery_child() {
        let p = PathBuf::from(std::env::var_os("PHI_WORK_TEST_ROOT").unwrap());
        let id = std::env::var("PHI_WORK_TEST_ID").unwrap();
        let listed = list(&p, REPO).unwrap();
        assert_eq!(listed.len(), 1);
        let view = &listed[0];
        assert_eq!(view.id, id);
        assert_eq!(view.state, State::Running);
        let r = action(&p, &id, &view.head, "recover", "").unwrap();
        assert_eq!(
            r.state,
            if std::env::var_os("PHI_WORK_TEST_MATERIALIZED").is_some() {
                State::ReviewReady
            } else {
                State::Blocked
            }
        );
    }
    #[test]
    fn pilot_cold_process_recovers_existing_artifact_or_blocks_without_rerun() {
        for materialized in [false, true] {
            let t = Temp::make();
            let v = scope(&t.0, &new(&t.0));
            let mut m = load(&t.0, &v.id).unwrap();
            for s in [State::Authorized, State::Queued, State::Running] {
                assert!(lead(&t.0, &mut m, s).unwrap());
            }
            let p = path(&t.0, &v.id).unwrap().join("artifact.md");
            if materialized {
                publish_new(&p, &m.manifest().bytes()).unwrap();
            }
            let mut cmd = std::process::Command::new(std::env::current_exe().unwrap());
            cmd.args([
                "--ignored",
                "--exact",
                "workforce::tests::workforce_recovery_child",
            ])
            .env("PHI_WORK_TEST_ROOT", &t.0)
            .env("PHI_WORK_TEST_ID", &v.id);
            if materialized {
                cmd.env("PHI_WORK_TEST_MATERIALIZED", "1");
            } else {
                cmd.env_remove("PHI_WORK_TEST_MATERIALIZED");
            }
            let out = cmd.output().unwrap();
            let stdout = String::from_utf8_lossy(&out.stdout);
            assert!(
                out.status.success() && stdout.contains("1 passed"),
                "{stdout}"
            );
            assert_eq!(p.exists(), materialized);
            let recovered = load(&t.0, &v.id).unwrap();
            assert_eq!(
                recovered
                    .events
                    .iter()
                    .filter(|r| r.state == State::Running)
                    .count(),
                1
            );
            assert!(action(&t.0, &v.id, &recovered.head(), "run", &v.id).is_err());
        }
    }
    #[test]
    fn pilot_clock_rollback_expiry_and_ledger_mutation_fail_closed() {
        let t = Temp::make();
        let v = scope(&t.0, &new(&t.0));
        let mut m = load(&t.0, &v.id).unwrap();
        let expires = m.manifest().expires_at;
        assert!(m.add(State::Authorized, expires, None, None).is_err());
        assert!(m
            .add(State::Authorized, m.events[0].at - 1, None, None)
            .is_err());
        save(&t.0, &mut m, State::Expired, expires, None, None).unwrap();
        assert_eq!(load(&t.0, &v.id).unwrap().state(), State::Expired);
        let p = path(&t.0, &v.id).unwrap().join(event_name(2));
        let mut row: Row = serde_json::from_slice(&fs::read(&p).unwrap()).unwrap();
        row.actor = "invented authority".into();
        fs::write(&p, encoded(&row).unwrap()).unwrap();
        assert!(load(&t.0, &v.id).is_err());
    }
    #[cfg(target_os = "linux")]
    #[test]
    fn workforce_releases_slot_with_an_inherited_file_description() {
        let t = Temp::make();
        let owner = guard(&t.0).unwrap();
        let inherited = owner.0.try_clone().unwrap();
        assert!(guard(&t.0).is_err(), "a live owner must exclude other requests");
        drop(owner);
        // Like the descriptor copied by a parallel process launch before exec,
        // the duplicate still exists, but the original action has finished.
        let next = guard(&t.0).expect("a finished action must release the slot");
        drop(inherited);
        drop(next);
    }
    #[test]
    fn pilot_exclusive_queue_and_route_revocation() {
        let t = Temp::make();
        let v = scope(&t.0, &new(&t.0));
        let held = guard(&t.0).unwrap();
        assert!(action(&t.0, &v.id, &v.head, "authorize", &v.id).is_err());
        drop(held);
        let r = action(&t.0, &v.id, &v.head, "revoke", "").unwrap();
        assert!(action(&t.0, &r.id, &r.head, "authorize", &r.id).is_err());
        assert!(!path(&t.0, &r.id).unwrap().join("artifact.md").exists());
    }
}

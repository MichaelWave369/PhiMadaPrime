//! First Worktree. One saved desk task, one file, one privately confirmed
//! snapshot. Nothing in this module runs project code or writes to a checkout.
#[path = "snapshot_git.rs"]
mod git;
use super::{
    absent, fingerprint, pin_directories, project_snapshot, publish_new, read_bounded, sha, Res,
    Session, WorkingOffice, BUDGET, STALE,
};
use crate::desk_inbox;
use serde::{Deserialize, Serialize};
use std::{
    collections::BTreeSet,
    fs,
    path::Path,
    time::{Duration, Instant, SystemTime, UNIX_EPOCH},
};

const STORE: &str = "worktrees-v1";
const CAP: usize = 32;
const MAX: usize = 65536;
const TTL: u64 = 600_000;
const BAD: &str = "Worktree evidence differs. Preserve this run for review.";
const STORAGE: &str = "Cannot safely use the private worktree folder.";
const EXPIRED: &str = "Plan expired or replaced. Review the checks again.";
const SCHEMA: &str = "phimada.first-worktree.v1";
const POLICY: &str = "one_file_private_copy_no_execution";
const APPROVAL: &str = "operator_checkbox_and_native_confirmation";

#[derive(Deserialize, Clone)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub struct Proposal {
    selection_id: String,
    task_id: String,
    head: String,
    file: String,
    original: String,
    proposed: String,
    draft: String,
    required: String,
    forbidden: String,
}

#[derive(Serialize, Deserialize, Clone)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub struct Manifest {
    schema: String,
    policy: String,
    approval: String,
    output_root: String,
    checkout_sha: String,
    max_files: u8,
    max_file_bytes: usize,
    max_runs: usize,
    budget_ms: u64,
    pub desk: u8,
    pub task_id: String,
    task_sha: String,
    pub repo: String,
    pub head: String,
    snapshot_sha: String,
    pub file: String,
    pub original: String,
    pub proposed: String,
    pub required: String,
    pub forbidden: String,
    created_ms: u64,
    expires_ms: u64,
    network: bool,
    credentials: bool,
    shell: bool,
    checkout_write: bool,
    project_tests: bool,
}
#[derive(Serialize, Clone)]
pub struct Preview {
    pub manifest: Manifest,
    pub digest: String,
}
pub(super) struct Prepared {
    preview: Preview,
    draft: String,
    started: Instant,
    generation: u64,
}
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Checks {
    required: bool,
    forbidden_absent: Option<bool>,
    json_object: Option<bool>,
}
impl Checks {
    fn run(m: &Manifest, text: &str) -> Self {
        Self {
            required: text.contains(&m.required),
            forbidden_absent: (!m.forbidden.is_empty()).then(|| !text.contains(&m.forbidden)),
            json_object: (m.file == "package.json").then(|| {
                serde_json::from_str::<serde_json::Value>(text).is_ok_and(|v| v.is_object())
            }),
        }
    }
    fn passed(&self) -> bool {
        self.required && self.forbidden_absent != Some(false) && self.json_object != Some(false)
    }
}
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Report {
    manifest_sha: String,
    approved_ms: u64,
    git_head: String,
    before: Checks,
    after: Checks,
    outcome: &'static str,
    authority: &'static str,
}
#[derive(Serialize)]
pub struct Summary {
    digest: String,
    state: &'static str,
    manifest: Option<Manifest>,
    report: Option<Report>,
}
fn encode<T: Serialize>(v: &T) -> Res<Vec<u8>> {
    serde_json::to_vec(v).map_err(|_| BAD.into())
}
fn now() -> Res<u64> {
    Ok(SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_err(|_| "Clock unavailable.")?
        .as_millis() as u64)
}
fn hex(s: &str, n: usize) -> bool {
    s.len() == n
        && s.bytes()
            .all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b))
}
fn unsafe_char(c: char) -> bool {
    c.is_control()
        || matches!(c,'\u{061c}'|'\u{200e}'|'\u{200f}'|'\u{2028}'..='\u{202e}'|'\u{2066}'..='\u{2069}')
}
fn validate(m: &Manifest) -> Res<()> {
    let Some(name) = m.repo.strip_prefix("MichaelWave369/") else {
        return Err(BAD.into());
    };
    if name.len() > 100
        || !name.starts_with(|c: char| c.is_ascii_alphanumeric() || c == '_')
        || !name
            .bytes()
            .all(|c| c.is_ascii_alphanumeric() || b"_-.".contains(&c))
    {
        return Err("Use a checkout named for the repository.".into());
    }
    if m.schema != SCHEMA
        || m.policy != POLICY
        || m.approval != APPROVAL
        || m.output_root != STORE
        || !hex(&m.checkout_sha, 64)
        || m.max_files != 1
        || m.max_file_bytes != MAX
        || m.max_runs != CAP
        || m.budget_ms != BUDGET.as_millis() as u64
        || m.network
        || m.credentials
        || m.shell
        || m.checkout_write
        || m.project_tests
        || !(1..=12).contains(&m.desk)
        || !desk_inbox::id_ok(&m.task_id)
        || !project_snapshot::SOURCES.contains(&m.file.as_str())
        || !hex(&m.head, 40)
        || m.head == "0".repeat(40)
        || [&m.snapshot_sha, &m.task_sha, &m.original, &m.proposed]
            .iter()
            .any(|s| !hex(s, 64))
        || m.original == m.proposed
        || m.expires_ms.checked_sub(m.created_ms) != Some(TTL)
    {
        return Err(BAD.into());
    }
    let literal = |s: &str| !s.trim().is_empty() && s.len() <= 128 && !s.chars().any(unsafe_char);
    if !literal(&m.required)
        || (!m.forbidden.is_empty()
            && (!literal(&m.forbidden) || m.required.contains(&m.forbidden)))
    {
        return Err("Choose compatible, single-line checks of 1–128 UTF-8 bytes each.".into());
    }
    Ok(())
}
fn validate_bytes(m: &Manifest, base: &str, draft: &str) -> Res<()> {
    let crlf = base.contains("\r\n");
    for (text, id) in [(base, &m.original), (draft, &m.proposed)] {
        if text.len() > MAX
            || text.split('\n').count() > 4096
            || sha(text.as_bytes()) != *id
            || (if crlf {
                text.replace("\r\n", "").contains('\n')
            } else {
                text.contains('\r')
            })
            || text
                .replace("\r\n", "\n")
                .chars()
                .any(|c| c != '\n' && c != '\t' && unsafe_char(c))
        {
            return Err(
                "File size, encoding, line endings or SHA-256 changed. Review the diff again."
                    .into(),
            );
        }
    }
    Ok(())
}
fn compare(session: &Session, root: &Path, p: &Prepared) -> Res<String> {
    let selected = session.selected.as_ref().ok_or(STALE)?;
    let m = &p.preview.manifest;
    if !session.enabled
        || session.generation != p.generation
        || selected.snapshot != m.snapshot_sha
        || selected.repo != m.repo
        || selected.head != m.head
    {
        return Err(STALE.into());
    }
    let _pins = pin_directories(&selected.dir)?;
    let dir = selected.dir.canonicalize().map_err(|_| STALE)?;
    if sha(dir.to_str().ok_or(STALE)?.as_bytes()) != m.checkout_sha {
        return Err(STALE.into());
    }
    let home = root.canonicalize().map_err(|_| STORAGE)?;
    let inside = |a: &Path, b: &Path| {
        a.ancestors().any(|x| {
            x.to_string_lossy()
                .eq_ignore_ascii_case(&b.to_string_lossy())
        })
    };
    if inside(&dir, &home) || inside(&home, &dir) {
        return Err("Choose a project separate from Office storage.".into());
    }
    let (desk, task) = desk_inbox::worktree_task(root, &m.task_id)?;
    if desk != m.desk || task != m.task_sha {
        return Err("The desk task changed. Review it again.".into());
    }
    let snapshot = project_snapshot::inspect(&selected.dir)?;
    if fingerprint(&snapshot)? != m.snapshot_sha {
        return Err("HEAD or inspected files changed. Choose the checkout again.".into());
    }
    let base = snapshot["files"]
        .as_array()
        .and_then(|files| files.iter().find(|f| f["name"] == m.file))
        .and_then(|f| f["text"].as_str())
        .ok_or(STALE)?;
    validate_bytes(m, base, &p.draft)?;
    if p.started.elapsed() >= Duration::from_millis(TTL)
        || !(m.created_ms..m.expires_ms).contains(&now()?)
    {
        return Err(EXPIRED.into());
    }
    Ok(base.to_owned())
}

pub fn prepare(office: &WorkingOffice, root: &Path, q: Proposal) -> Res<Preview> {
    let mut s = office.lock()?;
    s.prepared = None;
    if !s.enabled || s.generation.to_string() != q.selection_id {
        return Err(STALE.into());
    }
    let selected = s.selected.as_ref().ok_or(STALE)?;
    let _pins = pin_directories(root)?;
    let (desk, task_sha) = desk_inbox::worktree_task(root, &q.task_id)?;
    let created_ms = now()?;
    let manifest = Manifest {
        schema: SCHEMA.into(),
        policy: POLICY.into(),
        approval: APPROVAL.into(),
        output_root: STORE.into(),
        checkout_sha: sha(selected
            .dir
            .canonicalize()
            .map_err(|_| STALE)?
            .to_str()
            .ok_or(STALE)?
            .as_bytes()),
        max_files: 1,
        max_file_bytes: MAX,
        max_runs: CAP,
        budget_ms: BUDGET.as_millis() as u64,
        desk,
        task_id: q.task_id,
        task_sha,
        repo: selected.repo.clone(),
        head: q.head,
        snapshot_sha: selected.snapshot.clone(),
        file: q.file,
        original: q.original,
        proposed: q.proposed,
        required: q.required,
        forbidden: q.forbidden,
        created_ms,
        expires_ms: created_ms + TTL,
        network: false,
        credentials: false,
        shell: false,
        checkout_write: false,
        project_tests: false,
    };
    validate(&manifest)?;
    let preview = Preview {
        digest: sha(&encode(&manifest)?),
        manifest,
    };
    let prepared = Prepared {
        draft: q.draft,
        preview: preview.clone(),
        generation: s.generation,
        started: Instant::now(),
    };
    compare(&s, root, &prepared)?;
    s.prepared = Some(prepared);
    Ok(preview)
}

fn materialize(
    m: &Manifest,
    id: &str,
    base: &str,
    draft: &str,
    approved_ms: u64,
) -> Res<(Report, git::Files)> {
    if !(m.created_ms..m.expires_ms).contains(&approved_ms) {
        return Err(EXPIRED.into());
    }
    validate_bytes(m, base, draft)?;
    let (git_head, mut files) = git::build(&m.file, base, draft)?;
    files.insert("original.txt".into(), base.as_bytes().to_vec());
    files.insert("manifest.json".into(), encode(m)?);
    let before = Checks::run(m, base);
    let after = Checks::run(m, draft);
    let outcome = if !after.passed() {
        "failed"
    } else if before.passed() {
        "already_passed"
    } else {
        "improved"
    };
    Ok((
        Report {
            manifest_sha: id.into(),
            approved_ms,
            git_head,
            before,
            after,
            outcome,
            authority: "none",
        },
        files,
    ))
}
fn folders(files: &git::Files) -> BTreeSet<&str> {
    git::DIRS
        .iter()
        .copied()
        .chain(
            files
                .keys()
                .filter_map(|f| f.rsplit_once('/').map(|(d, _)| d)),
        )
        .collect()
}
// Pin ancestors before checking or reading descendants. Count unknown entries
// without opening them, including any added hooks, refs or loose objects.
fn verify(dir: &Path, files: &git::Files) -> Res<()> {
    let _root = pin_directories(dir)?;
    let dirs = folders(files);
    let mut count = 0;
    let mut pins = Vec::new();
    for d in std::iter::once("").chain(dirs.iter().copied()) {
        let p = if d.is_empty() {
            dir.to_owned()
        } else {
            dir.join(d)
        };
        pins.push(pin_directories(&p)?);
        for item in fs::read_dir(p).map_err(|_| BAD)? {
            item.map_err(|_| BAD)?;
            count += 1;
            if count > dirs.len() + files.len() {
                return Err(BAD.into());
            }
        }
    }
    for (name, bytes) in files {
        if read_bounded(&dir.join(name), bytes.len())? != *bytes {
            return Err(BAD.into());
        }
    }
    if count != dirs.len() + files.len() {
        return Err(BAD.into());
    }
    Ok(())
}
fn list(root: &Path) -> Res<Vec<String>> {
    let dir = root.join(STORE);
    if absent(&dir) {
        return Ok(vec![]);
    }
    let _pins = pin_directories(&dir)?;
    let mut ids = vec![];
    for entry in fs::read_dir(dir).map_err(|_| STORAGE)? {
        let name = entry
            .map_err(|_| STORAGE)?
            .file_name()
            .into_string()
            .map_err(|_| STORAGE)?;
        if ids.len() >= CAP || !hex(&name, 64) {
            return Err(STORAGE.into());
        }
        ids.push(name);
    }
    Ok(ids)
}

pub fn run(
    office: &WorkingOffice,
    root: &Path,
    digest: &str,
    confirm: impl FnOnce(&Path, &Preview) -> bool,
) -> Res<Option<Summary>> {
    let _pins = pin_directories(root)?;
    let prepared = {
        let mut s = office.lock()?;
        let p = s.prepared.take().ok_or(EXPIRED)?;
        if digest != p.preview.digest {
            return Err(EXPIRED.into());
        }
        compare(&s, root, &p)?;
        p
    };
    // Never hold either the session mutex or the cross-process inbox lock
    // while a person is deciding. Decline, interruption and errors consume it.
    let store = root.join(STORE);
    let dir = store.join(digest);
    if !confirm(&dir, &prepared.preview) {
        return Ok(None);
    }
    let approved_ms = now()?;
    let session = office.lock()?;
    if session.prepared.is_some() {
        return Err(EXPIRED.into());
    }
    let start = Instant::now();
    let budget = || {
        if start.elapsed() >= BUDGET {
            Err("Check budget elapsed. Inspect local evidence before retrying.")
        } else {
            Ok(())
        }
    };
    let _lock = desk_inbox::lock_inbox(root)?;
    let base = compare(&session, root, &prepared)?;
    let m = prepared.preview.manifest;
    let (report, mut files) = materialize(&m, digest, &base, &prepared.draft, approved_ms)?;
    if list(root)?.len() >= CAP {
        return Err(
            "32 private runs retained. Preserve them for review. No automatic pruning.".into(),
        );
    }
    budget()?;
    if absent(&store) {
        fs::create_dir(&store).map_err(|_| STORAGE)?;
    }
    let _store = pin_directories(&store)?;
    fs::create_dir(&dir)
        .map_err(|_| "Cannot reserve this run. Existing evidence is never replaced.")?;
    let _dir = pin_directories(&dir)?;
    publish_new(&dir.join("manifest.json"), &files["manifest.json"])?;
    let mut pins = Vec::new();
    for d in folders(&files) {
        budget()?;
        let p = dir.join(d);
        fs::create_dir(&p).map_err(|_| STORAGE)?;
        pins.push(pin_directories(&p)?);
    }
    for (file, data) in &files {
        budget()?;
        if file != "manifest.json" {
            publish_new(&dir.join(file), data)?;
        }
    }
    // A passing result is only published after a complete byte-for-byte readback.
    verify(&dir, &files)?;
    budget()?;
    let receipt = encode(&report)?;
    publish_new(&dir.join("receipt.json"), &receipt)?;
    files.insert("receipt.json".into(), receipt);
    verify(&dir, &files)?;
    Ok(Some(Summary {
        digest: digest.into(),
        state: "verified",
        manifest: Some(m),
        report: Some(report),
    }))
}

fn replay(dir: &Path, id: &str) -> Res<Summary> {
    let _pins = pin_directories(dir)?;
    if absent(&dir.join("receipt.json")) {
        return Ok(Summary {
            digest: id.into(),
            state: "incomplete",
            manifest: None,
            report: None,
        });
    }
    let raw = read_bounded(&dir.join("manifest.json"), 4096)?;
    if sha(&raw) != id {
        return Err(BAD.into());
    }
    let m: Manifest = serde_json::from_slice(&raw).map_err(|_| BAD)?;
    validate(&m)?;
    let target = dir.join("tree").join(&m.file);
    let _parent = pin_directories(target.parent().ok_or(BAD)?)?;
    let base = String::from_utf8(read_bounded(&dir.join("original.txt"), MAX)?).map_err(|_| BAD)?;
    let draft = String::from_utf8(read_bounded(&target, MAX)?).map_err(|_| BAD)?;
    let saved: serde_json::Value =
        serde_json::from_slice(&read_bounded(&dir.join("receipt.json"), 4096)?).map_err(|_| BAD)?;
    let (report, mut files) = materialize(
        &m,
        id,
        &base,
        &draft,
        saved["approvedMs"].as_u64().ok_or(BAD)?,
    )?;
    files.insert("receipt.json".into(), encode(&report)?);
    verify(dir, &files)?;
    Ok(Summary {
        digest: id.into(),
        state: "verified",
        manifest: Some(m),
        report: Some(report),
    })
}
pub fn history(office: &WorkingOffice, root: &Path) -> Res<Vec<Summary>> {
    office.while_enabled(|| {
        let _pins = pin_directories(root)?;
        let mut rows = vec![];
        for id in list(root)? {
            let dir = root.join(STORE).join(&id);
            rows.push(replay(&dir, &id).unwrap_or(Summary {
                digest: id,
                state: "invalid",
                manifest: None,
                report: None,
            }));
        }
        rows.sort_by_key(|r| {
            std::cmp::Reverse(
                r.manifest
                    .as_ref()
                    .map(|m| m.created_ms)
                    .unwrap_or(u64::MAX),
            )
        });
        Ok(rows)
    })
}

#[cfg(test)]
#[path = "worktree_tests.rs"]
mod tests;

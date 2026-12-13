//! One operator-confirmed creation. No renderer-supplied path or document bytes.
//! The documentation worker has no access to this capability.
#[path = "worktree.rs"]
pub mod worktree;
use crate::{
    office_monday::sha,
    ori_memory::{publish_new, read_bounded, safe_meta},
    project_snapshot, workforce,
};
use serde::Deserialize;
use serde_json::{json, Value};
use std::{
    fs::{self, OpenOptions},
    io::{ErrorKind, Write},
    path::{Path, PathBuf},
    sync::{Mutex, MutexGuard},
    time::{Duration, Instant, SystemTime, UNIX_EPOCH},
};

type Res<T> = Result<T, String>;
const LIMIT: usize = 4096;
const BUDGET: Duration = Duration::from_secs(5);
const STALE: &str = "Working Office selection changed. Choose the local checkout again.";
const INTERRUPTED: &str = "Approval consumed. Creation or receipt incomplete. Inspect the destination and Office evidence before taking any further action.";

#[derive(Default)]
pub struct WorkingOffice(Mutex<Session>);
#[derive(Default)]
struct Session {
    enabled: bool,
    generation: u64,
    selected: Option<Selection>,
    prepared: Option<worktree::Prepared>,
}
struct Selection {
    dir: PathBuf,
    snapshot: String,
    repo: String,
    head: String,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Approval {
    selection_id: String,
    manifest_sha: String,
    ledger_head: String,
    artifact_sha: String,
}

fn absent(path: &Path) -> bool {
    matches!(fs::symlink_metadata(path), Err(e) if e.kind() == ErrorKind::NotFound)
}
fn fingerprint(snapshot: &Value) -> Res<String> {
    Ok(sha(
        &serde_json::to_vec(snapshot).map_err(|_| "Snapshot encoding failed.")?
    ))
}

// Walk from the root and hold Windows directories without delete sharing
// through create/readback. Reject reparse points on both paths and handles.
fn pin_directories(dir: &Path) -> Res<Vec<fs::File>> {
    let mut handles = Vec::new();
    let ancestors: Vec<_> = dir.ancestors().collect();
    for path in ancestors.into_iter().rev() {
        let err = "An existing local docs folder without links or redirects is required.";
        if !safe_meta(path).is_ok_and(|m| m.is_dir()) {
            return Err(err.into());
        }
        #[cfg(windows)]
        {
            use std::os::windows::fs::{MetadataExt, OpenOptionsExt};
            let file = OpenOptions::new()
                .access_mode(0x80) // FILE_READ_ATTRIBUTES
                .custom_flags(0x02000000 | 0x00200000) // BACKUP_SEMANTICS | OPEN_REPARSE_POINT
                .share_mode(1 | 2) // FILE_SHARE_READ | FILE_SHARE_WRITE
                .open(path)
                .map_err(|_| err)?;
            if !file
                .metadata()
                .is_ok_and(|m| m.is_dir() && m.file_attributes() & 0x400 == 0)
            {
                return Err(err.into());
            }
            handles.push(file);
        }
        #[cfg(not(windows))]
        handles.push(fs::File::open(path).map_err(|_| err)?);
    }
    Ok(handles)
}

impl WorkingOffice {
    pub fn working_epoch(&self) -> Res<u64> {
        let session = self.lock()?;
        if !session.enabled { return Err("Working Office is required for this operation.".into()); }
        Ok(session.generation)
    }
    // Serialize local task updates with switching the office back to read only.
    pub(crate) fn while_enabled<T>(&self, f: impl FnOnce() -> Res<T>) -> Res<T> {
        let session = self.lock()?;
        if !session.enabled {
            return Err("Turn on Working Office to access the task inbox.".into());
        }
        f()
    }
    fn lock(&self) -> Res<MutexGuard<'_, Session>> {
        self.0
            .lock()
            .map_err(|_| "Working Office unavailable. Restart in read only.".into())
    }
    pub fn set_enabled(&self, enabled: bool) -> Res<bool> {
        let mut session = self.lock()?;
        session.selected = None;
        session.prepared = None;
        session.generation += 1;
        session.enabled = enabled;
        Ok(enabled)
    }
    // Even a cancelled picker invalidates the previous selection.
    pub fn begin_selection(&self) -> Res<u64> {
        let mut session = self.lock()?;
        session.selected = None;
        session.prepared = None;
        session.generation += 1;
        Ok(session.generation)
    }
    pub fn inspect(&self, generation: u64, dir: PathBuf) -> Res<Value> {
        let mut snapshot = project_snapshot::inspect(&dir)?;
        let mut session = self.lock()?;
        if session.generation != generation || session.selected.is_some() {
            return Err(STALE.into());
        }
        if session.enabled {
            session.selected = Some(Selection {
                repo: format!("MichaelWave369/{}", snapshot["name"].as_str().ok_or(STALE)?),
                head: snapshot["head"].as_str().ok_or(STALE)?.into(),
                snapshot: fingerprint(&snapshot)?,
                dir,
            });
            snapshot["selectionId"] = json!(generation.to_string());
        }
        Ok(snapshot)
    }

    pub fn create_document(
        &self,
        root: &Path,
        approval: &Approval,
        validate: impl Fn(&Path) -> Res<()>,
        confirm: impl FnOnce(&Path, &str, &str) -> bool,
    ) -> Res<Option<Value>> {
        // Never hold the session or mission lock across a native dialog.
        // A concurrent revoke, re-pick or mode change must win during the wait.
        let check = |commit: bool| -> Res<(PathBuf, String, Value)> {
            let started = Instant::now();
            let session = self.lock()?;
            if !session.enabled || session.generation.to_string() != approval.selection_id {
                return Err(STALE.into());
            }
            let selected = session.selected.as_ref().ok_or(STALE)?;
            let id = &approval.manifest_sha;
            workforce::with_reviewed_document(
                root,
                id,
                &approval.ledger_head,
                |view, head, expires, bytes| {
                    let m = &view.manifest;
                    let digest = sha(bytes);
                    if m.repo != selected.repo
                        || head != selected.head
                        || bytes.len() > LIMIT
                        || digest != approval.artifact_sha
                    {
                        return Err("Repository, source or exact reviewed document changed.".into());
                    }
                    // Workforce replay enforces docs/<one safe ASCII filename>.md.
                    let docs = selected.dir.join("docs");
                    let dest = docs.join(m.path.strip_prefix("docs/").ok_or("Unexpected path.")?);
                    if dest.parent() != Some(docs.as_path()) {
                        return Err("Unexpected destination.".into());
                    }
                    let _pins = pin_directories(&docs)?;
                    validate(&dest)?;
                    if !absent(&dest) {
                        return Err("File already exists. No overwrite permitted.".into());
                    }
                    let intent = root.join(format!("office-create-{id}.intent.json"));
                    let receipt = root.join(format!("office-create-{id}.receipt.json"));
                    if !absent(&intent) || !absent(&receipt) {
                        return Err("This mission already consumed its creation. Inspect the original result.".into());
                    }
                    if fingerprint(&project_snapshot::inspect(&selected.dir)?)? != selected.snapshot
                    {
                        return Err(
                            "HEAD or inspected files changed. Choose the checkout again.".into(),
                        );
                    }
                    let now = SystemTime::now()
                        .duration_since(UNIX_EPOCH)
                        .map_err(|_| "Clock unavailable.")?
                        .as_secs();
                    if started.elapsed() >= BUDGET
                        || now >= expires
                        || view.events.last().is_none_or(|event| event.at > now)
                    {
                        return Err("Review or validation budget elapsed.".into());
                    }
                    let grant = json!({
                        "schema":"phimada.operator-create.v1","operation":"create_new",
                        "repo":m.repo,"path":m.path,"source_sha":head,"snapshot_sha256":selected.snapshot,
                        "checkout_sha256":sha(selected.dir.to_str().ok_or("Invalid local path.")?.as_bytes()),
                        "manifest_sha256":id,"ledger_head":view.head,"artifact_sha256":digest,
                        "max_files":1,"max_bytes":LIMIT,"validation_ms":BUDGET.as_millis() as u64,
                        "network":false,"credentials":false,"shell":false,"overwrite":false,
                        "approval":"operator_checkbox_and_native_confirmation","approved_at":now,"expires_at":expires
                    });
                    let record = json!({"schema":"phimada.operator-create-receipt.v1","path":m.path,
                    "sha256":digest,"bytes":bytes.len(),"intent_sha256":sha(grant.to_string().as_bytes()),
                    "readback":true,"authority":"none"});
                    if commit {
                        // Fail closed after interruption. Never replay, replace or delete a partial file.
                        publish_new(&intent, grant.to_string().as_bytes()).map_err(|_| {
                            "Could not reserve the single creation. Check Office evidence."
                        })?;
                        let mut file = OpenOptions::new()
                            .write(true)
                            .create_new(true)
                            .open(&dest)
                            .map_err(|_| INTERRUPTED)?;
                        file.write_all(bytes)
                            .and_then(|_| file.sync_all())
                            .map_err(|_| INTERRUPTED)?;
                        drop(file);
                        if read_bounded(&dest, LIMIT).map_err(|_| INTERRUPTED)? != bytes {
                            return Err(INTERRUPTED.into());
                        }
                        publish_new(&receipt, record.to_string().as_bytes())
                            .map_err(|_| INTERRUPTED)?;
                    }
                    Ok((dest, m.repo.clone(), record))
                },
            )
        };
        let (target, repo, _) = check(false)?;
        if !confirm(&target, &repo, &approval.artifact_sha) {
            return Ok(None);
        }
        check(true).map(|(_, _, receipt)| Some(receipt))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    struct Fixture {
        base: PathBuf,
        root: PathBuf,
        checkout: PathBuf,
        office: WorkingOffice,
        approval: Approval,
    }
    impl Drop for Fixture {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.base);
        }
    }
    impl Fixture {
        fn make() -> Self {
            let base = std::env::temp_dir().join(format!(
                "phimada-create-{}-{}",
                std::process::id(),
                SystemTime::now()
                    .duration_since(UNIX_EPOCH)
                    .unwrap()
                    .as_nanos()
            ));
            fs::create_dir(&base).unwrap();
            let root = base.join("office");
            let checkout = base.join("Demo");
            fs::create_dir(&root).unwrap();
            fs::create_dir_all(checkout.join(".git")).unwrap();
            fs::create_dir(checkout.join("docs")).unwrap();
            fs::write(checkout.join(".git/HEAD"), "a".repeat(40)).unwrap();
            fs::write(checkout.join("README.md"), "keep").unwrap();
            let v = workforce::propose(
                &root,
                "MichaelWave369/Demo".into(),
                "a".repeat(40),
                "docs/first.md".into(),
                "Write a test note".into(),
                "First".into(),
                "Approved text".into(),
            )
            .unwrap();
            let v = workforce::action(&root, &v.id, &v.head, "scope", "").unwrap();
            let v = workforce::action(&root, &v.id, &v.head, "authorize", &v.id).unwrap();
            let office = WorkingOffice::default();
            let approval = Approval {
                selection_id: "0".into(),
                manifest_sha: v.id,
                ledger_head: v.head,
                artifact_sha: sha(v.artifact.unwrap().as_bytes()),
            };
            Self {
                base,
                root,
                checkout,
                office,
                approval,
            }
        }
        fn select(&mut self) {
            self.office.set_enabled(true).unwrap();
            let generation = self.office.begin_selection().unwrap();
            let snap = self
                .office
                .inspect(generation, self.checkout.clone())
                .unwrap();
            self.approval.selection_id = snap["selectionId"].as_str().unwrap().into();
        }
        fn target(&self) -> PathBuf {
            self.checkout.join("docs/first.md")
        }
        fn run(&self, confirm: impl FnOnce() -> bool) -> Res<Option<Value>> {
            self.office.create_document(
                &self.root,
                &self.approval,
                |_| Ok(()),
                |path, repo, hash| {
                    assert_eq!(path, self.target());
                    assert_eq!(repo, "MichaelWave369/Demo");
                    assert_eq!(hash, sha(b"# First\n\nApproved text\n"));
                    confirm()
                },
            )
        }
    }
    #[test]
    fn off_cancel_create_once_and_refuse_replay_after_removal_and_restart() {
        let mut t = Fixture::make();
        let n = t.office.begin_selection().unwrap();
        let read = t.office.inspect(n, t.checkout.clone()).unwrap();
        assert!(read.get("selectionId").is_none());
        assert!(t.run(|| panic!()).is_err());
        t.office.set_enabled(true).unwrap();
        assert!(t.run(|| panic!()).is_err());
        t.select();
        assert!(t.run(|| false).unwrap().is_none());
        assert!(!t.target().exists());
        let record = t.run(|| true).unwrap().unwrap();
        let bytes = fs::read(t.target()).unwrap();
        assert_eq!(bytes, b"# First\n\nApproved text\n");
        assert_eq!(record["sha256"], sha(&bytes));
        assert_eq!(fs::read(t.checkout.join("README.md")).unwrap(), b"keep");
        let prefix = format!("office-create-{}", t.approval.manifest_sha);
        let grant = fs::read(t.root.join(format!("{prefix}.intent.json"))).unwrap();
        assert_eq!(record["intent_sha256"], sha(&grant));
        assert_eq!(
            fs::read(t.root.join(format!("{prefix}.receipt.json"))).unwrap(),
            record.to_string().as_bytes()
        );
        fs::remove_file(t.target()).unwrap();
        t.office = WorkingOffice::default();
        t.select();
        assert!(t.run(|| panic!()).is_err());
        assert!(!t.target().exists());
    }
    #[test]
    fn stale_selection_wrong_document_and_existing_path_cannot_write() {
        let mut t = Fixture::make();
        t.select();
        let old = t.approval.artifact_sha.clone();
        t.approval.artifact_sha = "b".repeat(64);
        assert!(t.run(|| panic!()).is_err());
        t.approval.artifact_sha = old;
        assert!(t
            .run(|| {
                t.office.begin_selection().unwrap();
                true
            })
            .is_err());
        t.select();
        assert!(t
            .run(|| {
                t.office.set_enabled(false).unwrap();
                true
            })
            .is_err());
        t.select();
        assert!(t
            .run(|| {
                fs::write(t.target(), "existing").unwrap();
                true
            })
            .is_err());
        assert!(t.run(|| panic!()).is_err());
        assert_eq!(fs::read(t.target()).unwrap(), b"existing");
    }
    #[test]
    fn stale_head_snapshot_or_revocation_while_confirming_fails_closed() {
        let mut t = Fixture::make();
        t.select();
        assert!(t
            .run(|| {
                fs::write(t.checkout.join(".git/HEAD"), "c".repeat(40)).unwrap();
                true
            })
            .is_err());
        fs::write(t.checkout.join(".git/HEAD"), "a".repeat(40)).unwrap();
        assert!(t
            .run(|| {
                fs::write(t.checkout.join("README.md"), "drift").unwrap();
                true
            })
            .is_err());
        t.select();
        assert!(t
            .run(|| {
                workforce::action(
                    &t.root,
                    &t.approval.manifest_sha,
                    &t.approval.ledger_head,
                    "revoke",
                    "",
                )
                .unwrap();
                true
            })
            .is_err());
        assert!(!t.target().exists());
    }
    #[test]
    fn redirected_missing_or_interrupted_destinations_denied() {
        let mut t = Fixture::make();
        t.select();
        let docs = t.checkout.join("docs");
        fs::remove_dir(&docs).unwrap();
        assert!(t.run(|| panic!()).is_err());
        #[cfg(unix)]
        {
            std::os::unix::fs::symlink(&t.root, &docs).unwrap();
            assert!(t.run(|| panic!()).is_err());
            assert!(!t.root.join("first.md").exists());
            fs::remove_file(&docs).unwrap();
        }
        fs::create_dir(docs).unwrap();
        fs::write(
            t.root.join(format!(
                "office-create-{}.intent.json",
                t.approval.manifest_sha
            )),
            b"interrupted",
        )
        .unwrap();
        assert!(t.run(|| panic!()).is_err());
        assert!(!t.target().exists());
    }
}

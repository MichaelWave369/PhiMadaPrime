use super::*;
use serde_json::{json, Value};
use std::path::PathBuf;
const ID: &str = "d0000000-0000-4000-8000-000000000008";
const OLD: &str = "fn main() { println!(\"blue\"); }\r\n";
const NEW: &str = "fn main() { println!(\"gold\"); }\r\n";
struct Fixture {
    temp: PathBuf,
    root: PathBuf,
    project: PathBuf,
    office: WorkingOffice,
    proposal: Proposal,
}
impl Drop for Fixture {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.temp);
    }
}
impl Fixture {
    fn new() -> Self {
        Self::with("src/main.rs", OLD, NEW)
    }
    fn with(file: &str, old: &str, new: &str) -> Self {
        let temp = std::env::temp_dir().join(format!(
            "worktree-{}-{:?}-{}",
            std::process::id(),
            std::thread::current().id(),
            now().unwrap()
        ));
        fs::create_dir(&temp).unwrap();
        let project = temp.join("Sample");
        let root = temp.join("profile");
        fs::create_dir(&root).unwrap();
        fs::create_dir_all(project.join(".git/hooks")).unwrap();
        fs::create_dir(project.join("src")).unwrap();
        fs::write(project.join(".git/HEAD"), "1".repeat(40)).unwrap();
        fs::write(project.join(".git/config"), b"must remain unread").unwrap();
        fs::write(project.join(".git/hooks/post-checkout"), b"must never run").unwrap();
        fs::write(project.join(".env"), b"private fixture").unwrap();
        fs::write(project.join(file), old).unwrap();
        let office = WorkingOffice::default();
        office.set_enabled(true).unwrap();
        let generation = office.begin_selection().unwrap();
        office.inspect(generation, project.clone()).unwrap();
        let f = Self {
            root,
            project,
            office,
            temp,
            proposal: Proposal {
                selection_id: generation.to_string(),
                task_id: ID.into(),
                head: "1".repeat(40),
                file: file.into(),
                original: sha(old.as_bytes()),
                proposed: sha(new.as_bytes()),
                draft: new.into(),
                required: "gold".into(),
                forbidden: "blue".into(),
            },
        };
        f.update(json!({"kind":"assign","desk":8,"worker":"Mira","role":"gaia","brief":"Check this change."}));
        f
    }
    fn update(&self, action: Value) {
        let b = desk_inbox::inbox(&self.office, &self.root, None).unwrap();
        let head = serde_json::to_value(b).unwrap()["head"].clone();
        let request = serde_json::from_value(json!({"head":head,"id":ID,"action":action})).unwrap();
        desk_inbox::inbox(&self.office, &self.root, Some(request)).unwrap();
    }
    fn preview(&self) -> Preview {
        prepare(&self.office, &self.root, self.proposal.clone()).unwrap()
    }
    fn save(&self) -> Summary {
        run(&self.office, &self.root, &self.preview().digest, |_, _| {
            true
        })
        .unwrap()
        .unwrap()
    }
    fn outcome(&self) -> &'static str {
        self.save().report.unwrap().outcome
    }
}
#[test]
fn private_crlf_snapshot_and_cold_replay() {
    let f = Fixture::new();
    let p = f.preview();
    assert!(!f.root.join(STORE).exists());
    let row = run(&f.office, &f.root, &p.digest, |dir, preview| {
        assert_eq!(dir, f.root.join(STORE).join(&p.digest));
        assert_eq!(preview.manifest.desk, 8);
        assert_eq!(preview.digest, sha(&encode(&p.manifest).unwrap()));
        true
    })
    .unwrap()
    .unwrap();
    let run_dir = f.root.join(STORE).join(&p.digest);
    let tree = run_dir.join("tree");
    assert_eq!(row.report.as_ref().unwrap().outcome, "improved");
    assert_eq!(fs::read_to_string(tree.join("src/main.rs")).unwrap(), NEW);
    assert_eq!(
        fs::read_to_string(f.project.join("src/main.rs")).unwrap(),
        OLD
    );
    assert!(
        !tree.join(".git/hooks").exists()
            && !tree.join(".env").exists()
            && !f.project.join(".git/index").exists()
    );
    assert_eq!(
        fs::read(f.project.join(".git/config")).unwrap(),
        b"must remain unread"
    );
    assert!(run(&f.office, &f.root, &p.digest, |_, _| panic!()).is_err());
    let restart = WorkingOffice::default();
    assert!(history(&restart, &f.root).is_err());
    restart.set_enabled(true).unwrap();
    assert_eq!(
        encode(&history(&restart, &f.root).unwrap()).unwrap(),
        encode(&[row]).unwrap()
    );
    // Optional disposable specimen for independent Git and verifier tests.
    if let Some(path) = std::env::var_os("PHIMADA_EXPORT_TEST_WORKTREE") {
        let dir = PathBuf::from(path);
        fs::create_dir(&dir).unwrap();
        fn export(src: &Path, dst: &Path) {
            fs::create_dir(dst).unwrap();
            for entry in fs::read_dir(src).unwrap() {
                let entry = entry.unwrap();
                let target = dst.join(entry.file_name());
                if entry.file_type().unwrap().is_dir() {
                    export(&entry.path(), &target);
                } else {
                    publish_new(&target, &fs::read(entry.path()).unwrap()).unwrap();
                }
            }
        }
        export(&run_dir, &dir.join(p.digest));
    }
}
#[test]
fn decline_mismatch_and_timeout_consume_plans() {
    let f = Fixture::new();
    let p = f.preview();
    assert!(run(&f.office, &f.root, &p.digest, |_, _| false)
        .unwrap()
        .is_none());
    assert!(run(&f.office, &f.root, &p.digest, |_, _| panic!()).is_err());
    let p = f.preview();
    assert!(run(&f.office, &f.root, "wrong", |_, _| panic!()).is_err());
    assert!(run(&f.office, &f.root, &p.digest, |_, _| panic!()).is_err());
    let p = f.preview();
    f.office.lock().unwrap().prepared.as_mut().unwrap().started -= Duration::from_millis(TTL);
    assert!(run(&f.office, &f.root, &p.digest, |_, _| panic!()).is_err());
    assert!(!f.root.join(STORE).exists());
}
#[test]
fn revocation_or_drift_during_native_prompt_wins() {
    for case in 0..6 {
        let f = Fixture::new();
        let p = f.preview();
        assert!(run(&f.office, &f.root, &p.digest, |_, _| {
            match case {
                0 => {
                    f.office.set_enabled(false).unwrap();
                }
                1 => {
                    f.office.begin_selection().unwrap();
                }
                2 => f.update(json!({"kind":"move","stage":"held"})),
                3 => f.update(json!({"kind":"move","stage":"active"})),
                4 => fs::write(f.project.join(".git/HEAD"), "2".repeat(40)).unwrap(),
                _ => fs::write(f.project.join("README.md"), "Snapshot changed").unwrap(),
            }
            true
        })
        .is_err());
        assert!(!f.root.join(STORE).exists());
    }
}
#[test]
fn paths_text_digests_and_task_scope_are_enforced_natively() {
    let f = Fixture::new();
    for case in 0..12 {
        let mut q = f.proposal.clone();
        match case {
            0 => q.file = "../README.md".into(),
            1 => q.task_id = "0".repeat(36),
            2 => q.head = "7".repeat(40),
            3 => q.required.clear(),
            4 => q.required = "é".repeat(65),
            5 => q.forbidden = "old".into(),
            6 => q.original = "0".repeat(64),
            7 => q.draft = "Changed".into(),
            8 => q.selection_id = "4".into(),
            _ => {
                q.draft = match case {
                    9 => "mixed\r\nend\n".into(),
                    10 => "\u{202e}hidden".into(),
                    _ => "a".repeat(MAX + 1),
                };
                q.proposed = sha(q.draft.as_bytes());
            }
        }
        assert!(prepare(&f.office, &f.root, q).is_err(), "case {case}");
    }
    f.update(json!({"kind":"move","stage":"held"}));
    assert!(prepare(&f.office, &f.root, f.proposal.clone()).is_err());
    f.office.set_enabled(false).unwrap();
    assert!(prepare(&f.office, &f.root, f.proposal.clone()).is_err());
    assert!(!f.root.join(STORE).exists());
}
#[test]
fn failures_and_non_discriminating_checks_are_not_improvements() {
    assert_eq!(
        Fixture::with("package.json", "{}", "gold").outcome(),
        "failed"
    );
    assert_eq!(
        Fixture::with("package.json", r#"{"color":"blue"}"#, r#"{"color":"gold"}"#).outcome(),
        "improved"
    );
    assert_eq!(
        Fixture::with("README.md", "gold", "gold already").outcome(),
        "already_passed"
    );
    assert_eq!(
        Fixture::with("README.md", "blue", "blue and gold").outcome(),
        "failed"
    );
    assert_eq!(
        Fixture::with("README.md", "blue", "<script>no</script>").outcome(),
        "failed"
    );
}
#[test]
fn partial_or_modified_evidence_is_retained_and_untrusted() {
    let f = Fixture::new();
    let dir = f.root.join(STORE).join(f.save().digest);
    let check = || history(&f.office, &f.root).unwrap().remove(0).state;
    for name in [
        "manifest.json",
        "original.txt",
        "tree/.git/index",
        "tree/.git/config",
        "tree/src/main.rs",
        "receipt.json",
    ] {
        let path = dir.join(name);
        let bytes = fs::read(&path).unwrap();
        fs::write(&path, b"changed").unwrap();
        assert_eq!(check(), "invalid");
        fs::write(&path, bytes).unwrap();
    }
    assert_eq!(check(), "verified");
    fs::create_dir(dir.join("tree/.git/hooks")).unwrap();
    assert_eq!(check(), "invalid");
    fs::remove_file(dir.join("receipt.json")).unwrap();
    assert_eq!(check(), "incomplete");
    assert!(dir.join("original.txt").exists());
}
#[test]
fn capacity_lock_and_exclusive_reservation_prevent_overwrite() {
    let f = Fixture::new();
    let guard = desk_inbox::lock_inbox(&f.root).unwrap();
    assert!(run(&f.office, &f.root, &f.preview().digest, |_, _| true).is_err());
    drop(guard);
    let id = f.preview().digest;
    let root = f.root.join(STORE);
    fs::create_dir_all(root.join(&id)).unwrap();
    assert!(run(&f.office, &f.root, &id, |_, _| true).is_err());
    assert_eq!(fs::read_dir(root.join(&id)).unwrap().count(), 0);
    for i in 1..CAP {
        fs::create_dir(root.join(format!("{i:064x}"))).unwrap()
    }
    assert!(run(&f.office, &f.root, &f.preview().digest, |_, _| true).is_err());
    assert_eq!(list(&f.root).unwrap().len(), CAP);
}
#[cfg(unix)]
#[test]
fn redirected_evidence_and_overlapping_checkout_are_refused() {
    let f = Fixture::new();
    std::os::unix::fs::symlink(&f.project, f.root.join(STORE)).unwrap();
    assert!(run(&f.office, &f.root, &f.preview().digest, |_, _| true).is_err());
    assert!(history(&f.office, &f.root).is_err());
    assert_eq!(fs::read_dir(&f.project).unwrap().count(), 3);
    let generation = f.office.begin_selection().unwrap();
    fs::create_dir(f.temp.join(".git")).unwrap();
    fs::write(f.temp.join(".git/HEAD"), "1".repeat(40)).unwrap();
    fs::write(f.temp.join("README.md"), OLD).unwrap();
    f.office.inspect(generation, f.temp.clone()).unwrap();
    let mut q = f.proposal.clone();
    q.selection_id = generation.to_string();
    q.file = "README.md".into();
    assert!(prepare(&f.office, &f.root, q).is_err());
}

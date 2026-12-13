use super::*;
use crate::{
    office_admission::{Lane, OfficeAdmission, Outcome},
    round_runtime::Contribution,
    DeviceMode,
};
use serde_json::{json, Value};
const ID: &str = "d0000000-0000-4000-8000-000000000008";
const JOB: &str = "00000001-0000-4000-8000-000000000009";
struct Fixture {
    root: std::path::PathBuf,
    office: WorkingOffice,
}
impl Drop for Fixture {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.root);
    }
}
impl Fixture {
    fn new() -> Self {
        let root = std::env::temp_dir().join(format!(
            "inbox-{}-{}-{:?}",
            std::process::id(),
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_nanos(),
            std::thread::current().id()
        ));
        fs::create_dir(&root).unwrap();
        let office = WorkingOffice::default();
        office.set_enabled(true).unwrap();
        Self { root, office }
    }
    fn list(&self) -> Board {
        inbox(&self.office, &self.root, None).unwrap()
    }
    fn apply(&self, head: &str, action: Value) -> Res<Board> {
        inbox(
            &self.office,
            &self.root,
            Some(serde_json::from_value(json!({"head":head,"id":ID,"action":action})).unwrap()),
        )
    }
    fn assign(&self) -> Board {
        self.apply(&self.list().head, assign()).unwrap()
    }
}
fn assign() -> Value {
    json!({"kind":"assign","desk":8,"worker":"Mire","role":"gaia","brief":"Compare two designs."})
}
#[test]
fn twelve_desks_replay_across_cold_starts_and_reject_stale_or_duplicate_updates() {
    let f = Fixture::new();
    let mut b = f.list();
    assert!(!f.root.join(DIR).exists());
    for i in 1..=12 {
        let a = Action::Assign {
            desk: i,
            worker: format!("Agent {i}"),
            role: "brainc".into(),
            brief: "Inert <script> task".into(),
        };
        b = inbox(
            &f.office,
            &f.root,
            Some(Request {
                id: format!("{i:08}-0000-4000-8000-000000000099"),
                head: b.head,
                action: a,
            }),
        )
        .unwrap();
    }
    assert_eq!(b.tasks.len(), 12);
    let original = f.root.join(DIR).join(file(1));
    let bytes = fs::read(&original).unwrap();
    let assigned = f.assign();
    assert!(f.apply(&b.head, assign()).is_err());
    assert!(f.apply(&assigned.head, assign()).is_err());
    let mut head = assigned.head;
    for stage in ["active", "held", "archived", "queued"] {
        head = f
            .apply(&head, json!({"kind":"move","stage":stage}))
            .unwrap()
            .head;
    }
    for _ in 0..2 {
        let office = WorkingOffice::default();
        assert!(inbox(&office, &f.root, None).is_err());
        office.set_enabled(true).unwrap();
        let loaded = inbox(&office, &f.root, None).unwrap();
        assert_eq!(loaded.head, head);
        assert_eq!(loaded.tasks[12].history.len(), 4);
    }
    assert_eq!(fs::read(original).unwrap(), bytes);
    assert_eq!(fs::read_dir(&f.root).unwrap().count(), 2);
}
#[test]
fn schema_scope_and_session_are_enforced_natively() {
    let f = Fixture::new();
    let head = f.list().head;
    for (name, value) in [
        ("desk", json!(0)),
        ("desk", json!(13)),
        ("worker", json!(" ")),
        ("role", json!("shell")),
        ("brief", json!("🥷".repeat(2050))),
    ] {
        let mut a = assign();
        a[name] = value;
        assert!(f.apply(&head, a).is_err());
    }
    let mut bad = assign();
    bad["authority"] = json!("write");
    assert!(serde_json::from_value::<Action>(bad).is_err());
    f.office.set_enabled(false).unwrap();
    assert!(f.apply(&head, assign()).is_err());
    assert!(!f.root.join(DIR).exists());
}
#[test]
fn chain_corruption_and_slot_gaps_block_updates_without_repairs() {
    let f = Fixture::new();
    let b = f.assign();
    let dir = f.root.join(DIR);
    let first = dir.join(file(1));
    let raw = fs::read(&first).unwrap();
    fs::rename(&first, dir.join(file(2))).unwrap();
    assert!(inbox(&f.office, &f.root, None).is_err());
    fs::rename(dir.join(file(2)), &first).unwrap();
    let changed = String::from_utf8(raw).unwrap().replace("Mire", "Other");
    fs::write(&first, &changed).unwrap();
    assert!(f
        .apply(&b.head, json!({"kind":"move","stage":"held"}))
        .is_err());
    assert_eq!(fs::read_to_string(first).unwrap(), changed);
}
#[test]
fn linked_dream_requires_exact_role_session_brief_and_normal_stop() {
    let f = Fixture::new();
    let b = f.assign();
    for (n, session, role, brief, stop) in [
        (1, JOB, "gaia", "Compare two designs.", true),
        (2, ID, "brainc", "Compare two designs.", true),
        (3, ID, "gaia", "Other", true),
        (4, ID, "gaia", "Compare two designs.", false),
        (5, ID, "gaia", "Compare two designs.", true),
    ] {
        let id = format!("00000000-0000-4000-8000-{n:012}");
        let a = OfficeAdmission::default();
        let job = a.begin(&f.root, Lane::Ollama, &id).unwrap();
        let request = dream_history::Request {
            session_id: session.into(),
            role: role.into(),
            model: "synthetic".into(),
            idea: brief.into(),
            output_tokens: 2048,
            mode: DeviceMode::Cpu,
            settings: None,
        };
        dream_history::reserve(&f.root, &id, request).unwrap();
        let reply = json!({"role":role,"model":"synthetic","response":"Local result","requested_tokens":2048,"runtime":{"mode":"cpu"},"classification":"OLLAMA_RESPONSE_UNVERIFIED_PROPOSAL","completion":if stop{"STOP_REPORTED"}else{"TOKEN_LIMIT_REACHED"},"dispatch_authority":false,"merge_authority":false});
        dream_history::finish(
            &f.root,
            &id,
            job.finish(Outcome::Succeeded).unwrap(),
            Some(reply),
            None,
        )
        .unwrap();
        let action = json!({"kind":"reply","jobId":id});
        let result = f.apply(&b.head, action.clone());
        if n != 5 {
            assert!(result.is_err());
        } else {
            let next = result.unwrap();
            assert!(f.apply(&next.head, action).is_err());
            let wire = serde_json::to_value(f.list()).unwrap();
            assert_eq!(wire["tasks"][0]["history"][0]["change"]["jobId"], id);
            assert!(!wire.to_string().contains("Local result"));
        }
    }
}
#[test]
fn table_link_recovers_genesis_and_requires_referenced_distinct_completed_roles() {
    let f = Fixture::new();
    let b = f.assign();
    let objective = "Independent design review.";
    let seed = round_table::create(&f.root, ID, b.tasks[0].title(), objective.into()).unwrap();
    assert!(f
        .apply(&b.head, json!({"kind":"convene","objective":"Wrong."}))
        .is_err());
    let linked = f
        .apply(&b.head, json!({"kind":"convene","objective":objective}))
        .unwrap();
    assert_eq!(round_table::list(&f.root).unwrap().len(), 1);
    let review = |head: &str| f.apply(&linked.head, json!({"kind":"review","roundHead":head}));
    assert!(review(&seed.head).is_err());
    let mut v = seed;
    let mut refs = vec![];
    for (i, role, stop) in [
        (1, "analyst", true),
        (2, "analyst", true),
        (3, "skeptic", false),
        (4, "skeptic", true),
    ] {
        let jid = format!("00000000-0000-4000-8000-{i:012}");
        let a = OfficeAdmission::default();
        let job = a.begin(&f.root, Lane::Ollama, &jid).unwrap();
        let req = round_table::reserve(
            &f.root,
            ID,
            &v.head,
            jid,
            format!("ori:{role}"),
            "test:local".into(),
            format!("Compare {i}"),
            vec![],
        )
        .unwrap();
        let c = Contribution {
            origin: "local_ollama_prompted_role".into(),
            model: Some("test:local".into()),
            fingerprint: Some("a".repeat(64)),
            text: "Review.".into(),
            artifact: None,
            completion: Some(
                if stop {
                    "STOP_REPORTED"
                } else {
                    "TOKEN_LIMIT_REACHED"
                }
                .into(),
            ),
        };
        v = round_table::finish(
            &f.root,
            ID,
            req.turn,
            job.finish(Outcome::Succeeded).unwrap(),
            Some(c),
        )
        .unwrap();
        refs.push(v.rows.last().unwrap().seq);
        v = round_table::apply(
            &f.root,
            ID,
            &v.head,
            round_table::Action::Review {
                text: "Compare these replies.".into(),
                decision: "defer".into(),
                refs: refs.clone(),
            },
        )
        .unwrap();
        if i < 4 {
            assert!(review(&v.head).is_err());
        }
    }
    assert!(review(&"c".repeat(64)).is_err());
    let accepted = review(&v.head).unwrap();
    assert_eq!(accepted.tasks[0].stage, Stage::Queued);
    assert!(f
        .apply(&accepted.head, json!({"kind":"review","roundHead":v.head}))
        .is_err());
    let result = serde_json::to_value(f.list()).unwrap();
    assert_eq!(
        result["tasks"][0]["history"][1]["change"]["roles"],
        json!(["ori:analyst", "ori:skeptic"])
    );
}
#[cfg(unix)]
#[test]
fn redirected_inbox_is_not_followed() {
    let f = Fixture::new();
    let dir = f.root.join("other");
    fs::create_dir(&dir).unwrap();
    std::os::unix::fs::symlink(&dir, f.root.join(DIR)).unwrap();
    assert!(inbox(&f.office, &f.root, None).is_err());
    assert_eq!(fs::read_dir(dir).unwrap().count(), 0);
}

#[test]
fn shift_uses_saved_brief_and_never_retries_an_interrupted_session() {
    let f = Fixture::new();
    let b = f.assign();
    let attempt = |job, head: &str| reserve_shift(&f.office, &f.root, job, head, ID, "test".into(), "a".repeat(64));
    assert!(attempt(JOB, &"0".repeat(64)).is_err());
    f.office.set_enabled(false).unwrap();
    assert!(attempt(JOB, &b.head).is_err());
    f.office.set_enabled(true).unwrap();
    let r = attempt(JOB, &b.head).unwrap();
    assert_eq!(r.idea, "Compare two designs.");
    assert_eq!(r.role, "gaia");
    assert_eq!(r.output_tokens, 2048);
    assert!(r.settings.unwrap().prior.is_empty());
    assert!(attempt("00000002-0000-4000-8000-000000000009", &b.head).is_err());
    assert_eq!(dream_history::list(&f.root, None).unwrap().len(), 1);
}

#[test]
fn held_shift_cannot_reserve_history() {
    let f = Fixture::new();
    let b = f.apply(&f.assign().head,json!({"kind":"move","stage":"held"})).unwrap();
    assert!(reserve_shift(&f.office,&f.root,JOB,&b.head,ID,"test".into(),"a".repeat(64)).is_err());
    assert!(dream_history::list(&f.root,None).unwrap().is_empty());
}

#[cfg(unix)]
#[test]
fn inbox_transaction_unlocks_even_with_a_duplicate_descriptor() {
    let f = Fixture::new();
    let guard = lock_inbox(&f.root).unwrap();
    let duplicate = guard.0.try_clone().unwrap();
    assert!(lock_inbox(&f.root).is_err());
    drop(guard);
    let next = lock_inbox(&f.root).unwrap();
    drop(duplicate);
    assert!(lock_inbox(&f.root).is_err());
    drop(next);
}

//! XI01 local synthetic correspondence. No provider, bridge, or file-selection APIs.
use crate::{office_monday::sha, ori_memory::{publish_new, read_bounded, safe_meta}, xi_roundtable};
use serde::{Deserialize, Serialize};
use std::{fs, io::ErrorKind, path::Path, time::{SystemTime, UNIX_EPOCH}};

type Res<T> = Result<T, String>;
const DIR: &str = "xi-synthetic-inbox-v1";
const SCHEMA: &str = "phimada.xi-inbox.event.v1";
const BOARD: &str = "phimada.xi-inbox.view.v1";
const PIN: &str = "f8c66ffc26db518cc0e498bcd33146e33bdd3e18f07989ff16ea1fa3782b8fd3";
const MAX_EVENTS: usize = 512;
const INVALID: &str = "XI inbox history failed validation. Preserve the records for review.";
const STORAGE: &str = "XI inbox storage unavailable. No automatic repair was attempted.";

fn encode(v: &impl Serialize) -> Res<Vec<u8>> {
    serde_json::to_vec(v).map_err(|_| INVALID.into())
}
fn pin(s: &str) -> bool {
    s.len() == 64 && s.bytes().all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b))
}
fn slot(n: usize) -> String {
    format!("{n:04}.xi")
}
#[derive(Deserialize)]
#[serde(tag = "kind", rename_all = "snake_case", deny_unknown_fields)]
pub enum Request {
    Read { expected_head: Option<String> },
    LoadFixture { expected_head: String },
    Review { expected_head: String, id: u8 },
    Archive { expected_head: String, id: u8 },
    Reopen { expected_head: String, id: u8 },
}
#[derive(Serialize, Deserialize, Debug, PartialEq, Clone)]
#[serde(deny_unknown_fields)]
struct Projection {
    id: u8,
    source_digest: String,
    author_claim: String,
    body: String,
    created_claim: u64,
    reply_ref: Option<u8>,
}
fn fixture() -> Res<Vec<Projection>> {
    let source = xi_roundtable::snapshot()?;
    let rows = source["messages"].as_array().filter(|a| a.len() == 2).ok_or(INVALID)?;
    rows.iter().enumerate().map(|(i, m)| {
        let p = &m["payload"];
        let id = (i + 1) as u8;
        let digest = m["digest"].as_str().filter(|x| pin(x)).ok_or(INVALID)?;
        let author = p["author"].as_str().filter(|x| !x.is_empty() && x.len() <= 96).ok_or(INVALID)?;
        let body = p["body"].as_str().filter(|x| !x.is_empty() && x.len() <= 4096 && !x.contains('\0')).ok_or(INVALID)?;
        let created_claim = p["created"].as_u64().filter(|x| *x < 9_007_199_254_740_992).ok_or(INVALID)?;
        let reply_ref = match &p["reply_to"] {
            serde_json::Value::Null => None,
            v => Some(v.as_u64().filter(|n| (1..=2).contains(n)).ok_or(INVALID)? as u8),
        };
        if m["id"].as_u64() != Some(id.into()) || p["id"] != m["id"] || p["source"] != "fixture" {
            return Err(INVALID.into());
        }
        Ok(Projection { id, source_digest:digest.into(), author_claim:author.into(), body:body.into(), created_claim, reply_ref })
    }).collect()
}
#[derive(Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "snake_case", deny_unknown_fields)]
enum Change {
    Loaded { fixture_sha256: String, projections: Vec<Projection> },
    Reviewed { id: u8 },
    Archived { id: u8 },
    Reopened { id: u8 },
}
#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Entry {
    schema: String,
    sequence: usize,
    prior: String,
    observed_unix_ms: u64,
    actor: String,
    change: Change,
}
#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Record {
    entry: Entry,
    sha256: String,
}
#[derive(Serialize, Debug, PartialEq)]
#[serde(rename_all = "snake_case")]
enum Stage { Unread, Reviewed, Archived }

#[derive(Serialize)]
struct Item {
    projection: Projection,
    stage: Stage,
}
#[derive(Serialize)]
pub struct Board {
    schema: &'static str,
    classification: &'static str,
    authority: &'static str,
    head: String,
    count: usize,
    messages: Vec<Item>,
}
impl Board {
    fn empty() -> Self {
        Self { schema:BOARD, classification:"SYNTHETIC_ONLY", authority:"none",
            head:"0".repeat(64), count:0, messages:vec![] }
    }
    fn replay(&mut self, r: Record) -> Res<()> {
        let e = r.entry;
        if e.schema != SCHEMA || e.sequence != self.count + 1 || e.sequence > MAX_EVENTS ||
            e.observed_unix_ms >= 9_007_199_254_740_992 || e.actor != "local_operator_unverified" ||
            e.prior != self.head || r.sha256 != sha(&encode(&e)?) {
            return Err(INVALID.into());
        }
        match e.change {
            Change::Loaded { fixture_sha256, projections } => {
                if self.count != 0 || fixture_sha256 != PIN || projections != fixture()? {
                    return Err(INVALID.into());
                }
                self.messages = projections.into_iter().map(|projection| Item { projection, stage:Stage::Unread }).collect();
            }
            Change::Reviewed { id } => self.move_item(id, Stage::Unread, Stage::Reviewed)?,
            Change::Archived { id } => self.move_item(id, Stage::Reviewed, Stage::Archived)?,
            Change::Reopened { id } => self.move_item(id, Stage::Archived, Stage::Reviewed)?,
        }
        self.count += 1;
        self.head = r.sha256;
        Ok(())
    }
    fn move_item(&mut self, id: u8, required: Stage, next: Stage) -> Res<()> {
        let row = self.messages.iter_mut().find(|m| m.projection.id == id).ok_or(INVALID)?;
        if row.stage != required { return Err("XI inbox transition refused. Reload before retrying.".into()); }
        row.stage = next;
        Ok(())
    }
    fn check(&self, expected: &str) -> Res<()> {
        if !pin(expected) || self.head != expected {
            return Err("XI inbox head differs from the expected pin. Reload or preserve the store for review.".into());
        }
        Ok(())
    }
}

fn load(dir: &Path) -> Res<Board> {
    let mut board = Board::empty();
    match safe_meta(dir) {
        Ok(m) if m.is_dir() => {},
        Err(e) if e.kind() == ErrorKind::NotFound => return Ok(board),
        _ => return Err(STORAGE.into()),
    }
    let mut names = Vec::new();
    for (i, item) in fs::read_dir(dir).map_err(|_| STORAGE)?.enumerate() {
        if i >= MAX_EVENTS + 24 { return Err(STORAGE.into()); }
        let name = item.map_err(|_| STORAGE)?.file_name().into_string().map_err(|_| INVALID)?;
        if name.starts_with(".pending-") && name.ends_with(".tmp") { continue; }
        names.push(name);
    }
    names.sort_unstable();
    for name in names {
        if name != slot(board.count + 1) { return Err(INVALID.into()); }
        let raw = read_bounded(&dir.join(name), 16 * 1024).map_err(|_| STORAGE)?;
        let r: Record = serde_json::from_slice(&raw).map_err(|_| INVALID)?;
        if encode(&r)? != raw { return Err(INVALID.into()); }
        board.replay(r)?;
    }
    Ok(board)
}

// Fixed app-local root resolved by the existing native path guard. Mutation under
// Working Office lock with exclusive file publication across application instances.
pub fn access(office: &crate::working_office::WorkingOffice, root: impl FnOnce() -> Res<std::path::PathBuf>, request: Request) -> Res<Board> {
    office.while_enabled(|| inbox(&root()?, request))
}
fn inbox(root: &Path, request: Request) -> Res<Board> {
    if !safe_meta(root).map_err(|_| STORAGE)?.is_dir() { return Err(STORAGE.into()); }
    let dir = root.join(DIR);
    let mut board = load(&dir)?;
    let (expected, change) = match request {
        Request::Read { expected_head } => {
            if let Some(h) = expected_head { board.check(&h)?; }
            return Ok(board);
        }
        Request::LoadFixture { expected_head } => {
            board.check(&expected_head)?;
            if board.count != 0 { return Ok(board); } // fixed, immutable source: idempotent
            (expected_head, Change::Loaded { fixture_sha256: PIN.into(), projections: fixture()? })
        }
        Request::Review { expected_head, id } => (expected_head, Change::Reviewed { id }),
        Request::Archive { expected_head, id } => (expected_head, Change::Archived { id }),
        Request::Reopen { expected_head, id } => (expected_head, Change::Reopened { id }),
    };
    board.check(&expected)?;
    if board.count >= MAX_EVENTS { return Err("XI inbox capacity reached. Existing history is retained.".into()); }
    let observed = SystemTime::now().duration_since(UNIX_EPOCH).map_err(|_| STORAGE)?.as_millis();
    let entry = Entry { schema:SCHEMA.into(), sequence:board.count + 1, prior:board.head.clone(),
        observed_unix_ms:u64::try_from(observed).map_err(|_| STORAGE)?, actor:"local_operator_unverified".into(), change };
    let record = Record { sha256:sha(&encode(&entry)?), entry };
    let raw = encode(&record)?;
    board.replay(record)?;
    match fs::create_dir(&dir) {
        Ok(()) => {
            #[cfg(unix)]
            fs::File::open(root).and_then(|f| f.sync_all()).map_err(|_| STORAGE)?;
        }
        Err(e) if e.kind() == ErrorKind::AlreadyExists => {},
        Err(_) => return Err(STORAGE.into()),
    }
    publish_new(&dir.join(slot(board.count)), &raw)
        .map_err(|_| "XI inbox commit not confirmed. Reload before retrying.".to_string())?;
    Ok(board)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::{path::PathBuf, sync::atomic::{AtomicU32, Ordering}};
    static TEMP: AtomicU32 = AtomicU32::new(0);

    struct Scratch(PathBuf);
    impl Scratch {
        fn new() -> Self {
            let p = std::env::temp_dir().join(format!("xi01-core-{}-{}", std::process::id(), TEMP.fetch_add(1, Ordering::Relaxed)));
            fs::create_dir(&p).unwrap();
            Self(p)
        }
    }
    impl Drop for Scratch {
        fn drop(&mut self) { let _ = fs::remove_dir_all(&self.0); }
    }
    fn read(root: &Path) -> Board { inbox(root, Request::Read { expected_head:None }).unwrap() }
    fn seed(root: &Path) -> Board { inbox(root, Request::LoadFixture { expected_head:read(root).head }).unwrap() }

    #[test]
    fn cold_replay_idempotency_transition_and_pin_refusal() {
        let tmp = Scratch::new();
        assert_eq!(read(&tmp.0).count, 0);
        assert!(!tmp.0.join(DIR).exists());
        let seeded = seed(&tmp.0);
        assert_eq!(seed(&tmp.0).head, seeded.head);
        assert_eq!(seeded.messages[1].stage, Stage::Unread);
        assert!(inbox(&tmp.0, Request::Archive { expected_head:seeded.head.clone(), id:2 }).is_err());
        let reviewed = inbox(&tmp.0, Request::Review { expected_head:seeded.head.clone(), id:2 }).unwrap();
        assert!(inbox(&tmp.0, Request::Review { expected_head:seeded.head, id:1 }).is_err());
        let archived = inbox(&tmp.0, Request::Archive { expected_head:reviewed.head, id:2 }).unwrap();
        assert_eq!(read(&tmp.0).messages[1].stage, Stage::Archived);
        let reopened = inbox(&tmp.0, Request::Reopen { expected_head:archived.head, id:2 }).unwrap();
        assert_eq!(read(&tmp.0).messages[1].stage, Stage::Reviewed);
        assert_eq!(read(&tmp.0).head, reopened.head);
        let last = tmp.0.join(DIR).join(slot(4));
        assert!(publish_new(&last, b"refuse overwrite").is_err());
        assert_eq!(read(&tmp.0).head, reopened.head);
        fs::remove_file(last).unwrap();
        assert!(inbox(&tmp.0, Request::Read { expected_head:Some(reopened.head) }).is_err());
        assert_eq!(read(&tmp.0).count, 3); // tail loss requires independent pin
    }

    #[test]
    fn rejects_unknown_keys_duplicate_fields_and_unpublished_records() {
        for bad in [
            r#"{"kind":"post","expected_head":"","id":1}"#,
            r#"{"kind":"read","expected_head":null,"expected_head":null}"#,
            r#"{"kind":"load_fixture","expected_head":"","body":"foreign"}"#,
        ] { assert!(serde_json::from_str::<Request>(bad).is_err()); }
        let tmp = Scratch::new();
        let seeded = seed(&tmp.0);
        let dir = tmp.0.join(DIR);
        fs::write(dir.join(".pending-0-0.tmp"), b"interrupted staging").unwrap();
        assert_eq!(read(&tmp.0).head, seeded.head);
        fs::write(dir.join(slot(3)), b"{}").unwrap();
        assert!(inbox(&tmp.0, Request::Read { expected_head:None }).is_err());
        fs::remove_file(dir.join(slot(3))).unwrap();
        let path = dir.join(slot(1));
        let raw = fs::read(&path).unwrap();
        let mut forged: Record = serde_json::from_slice(&raw).unwrap();
        if let Change::Loaded { projections, .. } = &mut forged.entry.change {
            projections[0].body = "Changed source bytes.".to_string();
        }
        forged.sha256 = sha(&encode(&forged.entry).unwrap());
        fs::write(&path, encode(&forged).unwrap()).unwrap();
        assert!(inbox(&tmp.0, Request::Read { expected_head:None }).is_err());
        assert_ne!(fs::read(&path).unwrap(), raw); // no repair
    }

    #[test]
    fn disabled_office_does_not_resolve_local_data_root() {
        let office = crate::working_office::WorkingOffice::default();
        assert!(access(&office, || panic!("root should not be resolved"), Request::Read { expected_head:None }).is_err());
    }

    #[test]
    fn canonical_vector_matches_node_oracle() {
        let e = Entry { schema:SCHEMA.into(), sequence:2, prior:"f".repeat(64), observed_unix_ms:123,
            actor:"local_operator_unverified".into(), change:Change::Reviewed { id:2 } };
        let vector = include_str!("../../tests/fixtures/xi-inbox-v1-vector.json");
        let row: Record = serde_json::from_str(vector).unwrap();
        assert_eq!(encode(&e).unwrap(), encode(&row.entry).unwrap());
        assert_eq!(sha(&encode(&e).unwrap()), row.sha256);
    }
}

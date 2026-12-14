//! Private assignment bookkeeping. No scheduler, conversation mutation, or checkout access.
use crate::{
    dream_history,
    office_monday::sha,
    ori_memory::{publish_new, read_bounded, safe_meta},
    round_table::{self, Event},
    working_office::WorkingOffice,
};
use serde::{Deserialize, Serialize};
use std::{
    fs,
    io::ErrorKind,
    path::Path,
    time::{SystemTime, UNIX_EPOCH},
};
type Res<T> = Result<T, String>;
const DIR: &str = "desk-inbox-v1";
const MAX: usize = 512;
const SCHEMA: &str = "phimada.desk-inbox.v1";
const INVALID: &str = "Invalid inbox history. Preserve the local files for independent review.";
const STORAGE: &str = "Cannot read the local inbox. Preserve the profile and check the directory.";

#[derive(Serialize, Deserialize, Clone, PartialEq, Debug)]
#[serde(rename_all = "snake_case")]
pub enum Stage {
    Queued,
    Active,
    Held,
    Archived,
}
#[derive(Deserialize)]
#[serde(
    tag = "kind",
    rename_all = "snake_case",
    rename_all_fields = "camelCase",
    deny_unknown_fields
)]
pub enum Action {
    Assign {
        desk: u8,
        worker: String,
        role: String,
        brief: String,
    },
    Move {
        stage: Stage,
    },
    Reply {
        job_id: String,
    },
    Convene {
        objective: String,
    },
    Review {
        round_head: String,
    },
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Request {
    head: String,
    id: String,
    action: Action,
}

#[derive(Serialize, Deserialize, Clone)]
#[serde(
    tag = "kind",
    rename_all = "snake_case",
    rename_all_fields = "camelCase",
    deny_unknown_fields
)]
enum Change {
    Assigned {
        desk: u8,
        worker: String,
        role: String,
        brief: String,
    },
    Moved {
        stage: Stage,
    },
    Replied {
        job_id: String,
        digest: String,
    },
    Convened {
        objective: String,
        genesis: String,
    },
    Reviewed {
        round_head: String,
        decision: String,
        roles: Vec<String>,
    },
}
#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Entry {
    schema: String,
    sequence: usize,
    prior: String,
    id: String,
    at: u64,
    change: Change,
}
#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Record {
    entry: Entry,
    digest: String,
}
#[derive(Serialize)]
struct Item {
    at: u64,
    change: Change,
}
#[derive(Serialize)]
pub struct Task {
    id: String,
    desk: u8,
    worker: String,
    role: String,
    brief: String,
    stage: Stage,
    created: u64,
    history: Vec<Item>,
}
#[derive(Serialize)]
pub struct Board {
    head: String,
    count: usize,
    tasks: Vec<Task>,
}
pub(crate) fn id_ok(id: &str) -> bool {
    id.len() == 36
        && id.bytes().enumerate().all(|(i, b)| {
            if matches!(i, 8 | 13 | 18 | 23) {
                b == b'-'
            } else {
                b.is_ascii_digit() || matches!(b, b'a'..=b'f')
            }
        })
}
fn digest_ok(id: &str) -> bool {
    id.len() == 64
        && id
            .bytes()
            .all(|b| b.is_ascii_digit() || matches!(b, b'a'..=b'f'))
}
fn encode<T: Serialize>(x: &T) -> Res<Vec<u8>> {
    serde_json::to_vec(x).map_err(|_| INVALID.into())
}
fn file(i: usize) -> String {
    format!("{i:04}.desk")
}
fn valid_objective(s: &str) -> bool {
    !s.trim().is_empty() && s.len() <= 1200 && !s.contains('\0')
}
impl Task {
    fn title(&self) -> String {
        format!("Desk {:02} · task {}", self.desk, &self.id[..8])
    }
    fn table(&self) -> Option<(&str, &str)> {
        self.history.iter().find_map(|x| match &x.change {
            Change::Convened { objective, genesis } => Some((objective.as_str(), genesis.as_str())),
            _ => None,
        })
    }
    fn push(&mut self, at: u64, change: Change) -> Res<()> {
        match &change {
            Change::Moved { stage }
                if self.stage != *stage
                    && (self.stage != Stage::Archived || *stage == Stage::Queued) =>
            {
                self.stage = stage.clone()
            }
            _ if self.stage == Stage::Archived => return Err("Reopen this task first.".into()),
            Change::Convened { objective, genesis }
                if valid_objective(objective) && digest_ok(genesis) && self.table().is_none() => {}
            Change::Replied { job_id, digest }
                if id_ok(job_id)
                    && digest_ok(digest)
                    && !self.history.iter().any(
                        |e| matches!(&e.change,Change::Replied{job_id:seen,..} if seen==job_id),
                    ) => {}
            Change::Reviewed {
                round_head,
                decision,
                roles,
            } if self.table().is_some()
                && digest_ok(round_head)
                && matches!(decision.as_str(), "accept" | "decline" | "defer")
                && (2..=8).contains(&roles.len())
                && roles.windows(2).all(|x| x[0] < x[1])
                && roles.iter().all(|r| {
                    r.starts_with("ori:") && crate::round_runtime::classify(r).is_ok()
                })
                && !self.history.iter().any(
                    |e| matches!(&e.change,Change::Reviewed{round_head:h,..} if h==round_head),
                ) => {}
            _ => return Err("Invalid or repeated inbox action.".into()),
        }
        self.history.push(Item { at, change });
        Ok(())
    }
}
impl Board {
    fn accept(&mut self, r: Record) -> Res<()> {
        let e = r.entry;
        if e.schema != SCHEMA
            || e.at == 0
            || e.prior != self.head
            || e.sequence != self.count + 1
            || e.sequence > MAX
            || !id_ok(&e.id)
            || r.digest != sha(&encode(&e)?)
        {
            return Err(INVALID.into());
        }
        let prior = self.tasks.iter_mut().find(|x| x.id == e.id);
        match e.change {
            Change::Assigned {
                desk,
                worker,
                role,
                brief,
            } => {
                if prior.is_some()
                    || !(1..=12).contains(&desk)
                    || worker.trim().is_empty()
                    || worker.encode_utf16().count() > 24
                    || worker.chars().any(char::is_control)
                    || brief.contains('\0')
                    || crate::dream_request_valid(&role, &brief, 2048).is_err()
                {
                    return Err(
                        "Check assignment ID, desk, name, role and brief (1–8192 UTF-8 bytes)."
                            .into(),
                    );
                }
                if self.tasks.len() >= 96 {
                    return Err("Inbox capacity reached. Existing records retained.".into());
                }
                self.tasks.push(Task {
                    id: e.id,
                    desk,
                    worker,
                    role,
                    brief,
                    stage: Stage::Queued,
                    created: e.at,
                    history: vec![],
                });
            }
            other => prior.ok_or("Unknown desk task.")?.push(e.at, other)?,
        }
        self.count += 1;
        self.head = r.digest;
        Ok(())
    }
}
/// Snapshot identity only. Caller holds the Working Office session lock.
/// No worker name or private brief is copied into worktree receipts.
pub(crate) fn worktree_task(root: &Path, id: &str) -> Res<(u8, String)> {
    let board = load(&root.join(DIR))?;
    let task = board
        .tasks
        .iter()
        .find(|t| t.id == id)
        .ok_or("Select a saved desk task.")?;
    if !matches!(task.stage, Stage::Queued | Stage::Active) {
        return Err("Choose a queued or active task for this check.".into());
    }
    Ok((task.desk, sha(&encode(task)?)))
}

fn load(dir: &Path) -> Res<Board> {
    let mut b = Board {
        count: 0,
        head: "0".repeat(64),
        tasks: vec![],
    };
    match safe_meta(dir) {
        Err(e) if e.kind() == ErrorKind::NotFound => return Ok(b),
        Ok(m) if m.is_dir() => {}
        _ => return Err(STORAGE.into()),
    }
    let mut names = vec![];
    for (i, item) in fs::read_dir(dir).map_err(|_| STORAGE)?.enumerate() {
        if i >= MAX + 24 {
            return Err(STORAGE.into());
        }
        let name = item
            .map_err(|_| STORAGE)?
            .file_name()
            .into_string()
            .map_err(|_| STORAGE)?;
        if name.starts_with(".pending-") && name.ends_with(".tmp") {
            continue;
        }
        names.push(name);
    }
    names.sort();
    for name in names {
        if name != file(b.count + 1) {
            return Err(INVALID.into());
        }
        let raw = read_bounded(&dir.join(name), 56 * 1024)?;
        let saved: Record = serde_json::from_slice(&raw).map_err(|_| INVALID)?;
        if encode(&saved)? != raw {
            return Err(INVALID.into());
        }
        b.accept(saved)?;
    }
    Ok(b)
}

// Task UUID is also its private Dream session and Round Table session key.
// Existing tables may be recovered after an interrupted two-file operation,
// but only when the title, objective and original task binding still match.
fn bind(root: &Path, t: &Task, action: Action) -> Res<Change> {
    if let Action::Move { stage } = action {
        return Ok(Change::Moved { stage });
    }
    if t.stage == Stage::Archived {
        return Err("Reopen this task first.".into());
    }
    match action {
        Action::Reply { job_id } => {
            let data = dream_history::recover(root, &job_id)?;
            let req = &data["start"]["data"]["request"];
            let f = &data["finish"];
            if req["session_id"] != t.id
                || req["role"] != t.role
                || req["idea"] != t.brief
                || f["data"]["proposal"]["completion"] != "STOP_REPORTED"
                || f["data"]["proposal"]["response"]
                    .as_str()
                    .is_none_or(|s| s.trim().is_empty())
            {
                return Err("A saved, normally stopped reply to this exact desk session, role and brief is required.".into());
            }
            Ok(Change::Replied {
                job_id,
                digest: f["sha256"].as_str().ok_or(INVALID)?.into(),
            })
        }
        Action::Convene { objective } => {
            if t.table().is_some() || !valid_objective(&objective) {
                return Err(
                    "Use one shared objective of 1–1200 UTF-8 bytes for a new table.".into(),
                );
            }
            let title = t.title();
            let v = match round_table::open(root, &t.id) {
                Ok(s) if s.title == title && s.objective == objective => s,
                Ok(_) => return Err("Existing session differs. No new table opened.".into()),
                Err(_) => round_table::create(root, &t.id, title, objective.clone())?,
            };
            Ok(Change::Convened {
                objective,
                genesis: v.rows.first().ok_or(INVALID)?.head.clone(),
            })
        }
        Action::Review { round_head } => {
            let (objective, genesis) = t.table().ok_or("Open a task table first.")?;
            let v = round_table::open(root, &t.id)?;
            if v.head != round_head
                || v.title != t.title()
                || v.objective != objective
                || v.rows.first().is_none_or(|r| r.head != genesis)
                || v.pending.is_some()
                || !v.open_disagreements.is_empty()
            {
                return Err(
                    "Reload the linked table and resolve open turns or disagreements first.".into(),
                );
            }
            let Some(Event::Review { decision, refs, .. }) = v.rows.last().map(|r| &r.event) else {
                return Err("Append a human review as the most recent event.".into());
            };
            let mut roles = vec![];
            for row in &v.rows {
                if !refs.contains(&row.seq) {
                    continue;
                }
                if let Event::Finished {
                    turn,
                    contribution: Some(c),
                    ..
                } = &row.event
                {
                    if let Some(Event::Reserved { role, .. }) =
                        v.rows.iter().find(|r| r.seq == *turn).map(|r| &r.event)
                    {
                        if role.starts_with("ori:")
                            && c.completion.as_deref() == Some("STOP_REPORTED")
                            && !c.text.trim().is_empty()
                        {
                            roles.push(role.clone())
                        }
                    }
                }
            }
            roles.sort();
            roles.dedup();
            if roles.len() < 2 {
                return Err("Reference normally completed contributions from two distinct ORI roles in the human review.".into());
            }
            Ok(Change::Reviewed {
                round_head,
                decision: decision.clone(),
                roles,
            })
        }
        _ => Err(INVALID.into()),
    }
}

// Release the lock at the end of this transaction even if a concurrent
// fork temporarily retains another descriptor for the open file.
pub(crate) struct InboxGuard(fs::File);
impl Drop for InboxGuard {
    fn drop(&mut self) {
        let _ = self.0.unlock();
    }
}

pub(crate) fn lock_inbox(root: &Path) -> Res<InboxGuard> {
    let lock = root.join("desk-inbox-v1.lock");
    match safe_meta(&lock) {
        Ok(m) if m.is_file() => {}
        Err(e) if e.kind() == ErrorKind::NotFound => {}
        _ => return Err(STORAGE.into()),
    }
    let guard = fs::OpenOptions::new()
        .create(true)
        .truncate(false)
        .read(true)
        .write(true)
        .open(lock)
        .map_err(|_| STORAGE)?;
    guard
        .try_lock()
        .map_err(|_| "Another Office is updating the inbox. Reload.")?;
    Ok(InboxGuard(guard))
}

pub fn inbox(office: &WorkingOffice, root: &Path, request: Option<Request>) -> Res<Board> {
    office.while_enabled(|| {
        if !safe_meta(root).is_ok_and(|m| m.is_dir()) {
            return Err(STORAGE.into());
        }
        let dir = root.join(DIR);
        let Some(Request { head, id, action }) = request else {
            return load(&dir);
        };
        let _guard = lock_inbox(root)?;
        let mut b = load(&dir)?;
        if head != b.head {
            return Err("The inbox changed. Reload before trying again.".into());
        }
        if b.count >= MAX {
            return Err("Inbox event capacity reached. History retained.".into());
        }
        let at = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map_err(|_| "Clock unavailable.")?
            .as_millis() as u64;
        let change = match action {
            Action::Assign {
                desk,
                worker,
                role,
                brief,
            } => Change::Assigned {
                desk,
                worker,
                role,
                brief,
            },
            other => bind(
                root,
                b.tasks
                    .iter()
                    .find(|x| x.id == id)
                    .ok_or("Unknown desk task.")?,
                other,
            )?,
        };
        let entry = Entry {
            schema: SCHEMA.into(),
            sequence: b.count + 1,
            prior: b.head.clone(),
            id,
            at,
            change,
        };
        let record = Record {
            digest: sha(&encode(&entry)?),
            entry,
        };
        let raw = encode(&record)?;
        b.accept(record)?;
        match fs::create_dir(&dir) {
            Ok(()) => {}
            Err(e) if e.kind() == ErrorKind::AlreadyExists => {}
            _ => return Err(STORAGE.into()),
        }
        publish_new(&dir.join(file(b.count)), &raw)?;
        Ok(b)
    })
}
#[cfg(test)]
#[path = "desk_inbox_tests.rs"]
mod tests;

// The shared admission slot is held before checking history. The UI supplies
// identifiers only. Read the role and brief from the exact saved assignment.
pub fn shift_plan(
    office: &WorkingOffice, root: &Path, admission: &crate::office_admission::OfficeAdmission,
    job: &str, head: &str, id: &str, model: String, digest: String,
    check: impl FnOnce(&str,&str) -> Res<()>,
) -> Res<serde_json::Value> {
    let epoch = office.working_epoch()?;
    crate::local_runtime::run_reserved(root, admission, job,
        || {
            check(&model, &digest)?;
            if office.working_epoch()? != epoch { return Err("Working Office changed.".into()); }
            reserve_shift(office, root, job, head, id, model, digest)
        },
        || office.working_epoch().ok() != Some(epoch), |_| {})
}

fn reserve_shift(
    office: &WorkingOffice, root: &Path, job: &str, head: &str, id: &str,
    model: String, digest: String,
) -> Res<dream_history::Request> {
    office.while_enabled(|| {
        let _guard = lock_inbox(root)?;
        let board = load(&root.join(DIR))?;
        let t = board.tasks.iter().find(|t| t.id == id).ok_or("Missing shift task.")?;
        if board.head != head || board.count >= MAX || t.stage != Stage::Queued ||
            t.brief.len() > 4096 || t.history.iter().any(|e| !matches!(e.change, Change::Moved { .. })) {
            return Err("The task changed or is no longer eligible for this shift.".into());
        }
        if dream_history::list(root, None)?.iter().any(|s| s.session_id == id) {
            return Err("This task already has a Dream Desk attempt. Review its history.".into());
        }
        let settings = crate::local_runtime::Settings {
            digest, context: 8192, temperature_tenths: 3, conversation: false,
            instructions: String::new(), prior: vec![],
        };
        settings.validate(2048)?;
        let request = dream_history::Request {
            session_id: t.id.clone(), role: t.role.clone(), idea: t.brief.clone(),
            model, mode: crate::DeviceMode::Automatic, output_tokens: 2048, settings: Some(settings),
        };
        dream_history::reserve(root, job, request.clone())?;
        Ok(request)
    })
}

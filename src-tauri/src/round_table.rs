//! Round Table local, append-only review bus. No event grants external authority.
use crate::{
    office_admission::{Lane, Outcome, Receipt},
    ori_continuum::{Event as ChainEvent, Kind, Ledger},
    ori_memory::{publish_new, read_bounded, safe_meta},
    round_runtime::{self, Contribution, Person},
};
use serde::{Deserialize, Serialize};
use std::{
    fs,
    path::{Path, PathBuf},
    time::{SystemTime, UNIX_EPOCH},
};
type Res<T> = Result<T, String>;

const MAX_SESSIONS: usize = 24;
const MAX_ROWS: usize = 128;
const MAX_RECORD: usize = 32 * 1024;
const MAX_TURNS: usize = 12;
const MAX_PACKET: usize = 32 * 1024;
pub const POLICY: &str = "round-table-review/1";
const REQUEST: &str = "phimada.round.request.v1";
const REPLY: &str = "phimada.round.reply.v1";
const NO_AUTH: &str = "NONE";

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(
    tag = "kind",
    rename_all = "snake_case",
    rename_all_fields = "camelCase",
    deny_unknown_fields
)]
pub enum Action {
    Note {
        text: String,
        refs: Vec<u64>,
    },
    Disagreement {
        text: String,
        refs: Vec<u64>,
    },
    Review {
        text: String,
        refs: Vec<u64>,
        decision: String,
    },
    Plan {
        refs: Vec<u64>,
    },
    Checkpoint {
        text: String,
    },
    Interrupt {
        turn: u64,
    },
}
#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(
    tag = "kind",
    rename_all = "snake_case",
    rename_all_fields = "camelCase",
    deny_unknown_fields
)]
pub enum Event {
    Created {
        title: String,
        objective: String,
    },
    Note {
        text: String,
        refs: Vec<u64>,
    },
    Disagreement {
        text: String,
        refs: Vec<u64>,
    },
    Review {
        text: String,
        refs: Vec<u64>,
        decision: String,
    },
    Plan {
        text: String,
        refs: Vec<u64>,
    },
    Checkpoint {
        text: String,
        replay_head: String,
        remaining: usize,
    },
    Reserved {
        job_id: String,
        role: String,
        model: String,
        input: String,
        refs: Vec<u64>,
        request_sha256: String,
    },
    Finished {
        turn: u64,
        receipt: Receipt,
        contribution: Option<Contribution>,
    },
    Interrupted {
        turn: u64,
        text: String,
    },
    PacketPrepared {
        sha256: String,
        refs: Vec<u64>,
    },
    Imported {
        sha256: String,
        reply: Reply,
    },
}
#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Row {
    pub seq: u64,
    pub at: u64,
    pub prior: String,
    pub head: String,
    pub event: Event,
    pub authority: String,
    pub policy: String,
}
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct View {
    pub id: String,
    pub title: String,
    pub objective: String,
    pub head: String,
    pub remaining: usize,
    pub rows: Vec<Row>,
    pub people: Vec<Person>,
    pub pending: Option<u64>,
    pub open_disagreements: Vec<u64>,
}
#[derive(Serialize)]
pub struct Summary {
    pub id: String,
    pub title: String,
    pub head: String,
}
#[derive(Serialize)]
pub struct Handoff {
    pub sha256: String,
}
#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Reply {
    schema: String,
    session_id: String,
    request_sha256: String,
    author: String,
    text: String,
    evidence: Vec<ExternalEvidence>,
    authority: String,
}
#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct ExternalEvidence {
    kind: EvidenceKind,
    label: String,
    sha256: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    vibe: Option<VibeReport>,
}
#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct VibeReport {
    schema_version: String,
    report_type: String,
    merge_status: String,
    intent_outcome: String,
    verification_passed: Option<bool>,
}
impl VibeReport {
    fn valid(&self) -> bool {
        self.schema_version == "v1"
            && self.report_type == "merge_verify"
            && matches!(
                (
                    self.merge_status.as_str(),
                    self.intent_outcome.as_str(),
                    self.verification_passed
                ),
                ("merged", "merged_verified", Some(true))
                    | ("merged", "merged_verification_failed", Some(false))
                    | ("conflict", "structural_conflict", None)
                    | ("error", "error", None)
            )
    }
}
#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
enum EvidenceKind {
    ArtifactFingerprint,
    VibeIntent,
    VibeMergeReport,
    PhiMemory9Metadata,
    PhiGenesisCheckpoint,
}
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Excerpt {
    seq: u64,
    row_head: String,
    attribution: String,
    text: String,
}
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Packet {
    schema: &'static str,
    session_id: String,
    checkpoint: String,
    shared_objective: String,
    evidence: Vec<Excerpt>,
    authority: &'static str,
    review: &'static str,
}

struct Session {
    id: String,
    chain: Ledger,
    rows: Vec<Row>,
}
fn sha(bytes: &[u8]) -> String {
    crate::office_monday::sha(bytes)
}
fn json<T: Serialize>(x: &T) -> Res<Vec<u8>> {
    serde_json::to_vec(x).map_err(|_| "Round Table encoding failed.".into())
}
fn valid_id(s: &str) -> bool {
    s.len() == 36
        && s.bytes().enumerate().all(|(i, b)| match i {
            8 | 13 | 18 | 23 => b == b'-',
            _ => b.is_ascii_digit() || (b'a'..=b'f').contains(&b),
        })
}
fn pin(s: &str) -> bool {
    crate::model_registry::valid_pin(s)
}
fn bounded_text(s: &str, n: usize) -> bool {
    !s.trim().is_empty() && s.len() <= n && !s.contains('\0')
}
fn io(_: std::io::Error) -> String {
    "Round Table local storage unavailable or redirected.".into()
}
fn named(n: usize) -> String {
    format!("{n:04}.round")
}
fn now() -> Res<u64> {
    Ok(SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_err(|_| "Host clock unavailable.")?
        .as_secs()
        .max(1))
}
fn dirs(p: &Path) -> Res<()> {
    match fs::create_dir(p) {
        Ok(()) => {
            #[cfg(unix)]
            fs::File::open(
                p.parent()
                    .ok_or("Round Table directory parent unavailable.")?,
            )
            .and_then(|f| f.sync_all())
            .map_err(io)?;
        }
        Err(e) if e.kind() == std::io::ErrorKind::AlreadyExists => {}
        Err(e) => return Err(io(e)),
    }
    if !safe_meta(p).map_err(io)?.is_dir() {
        return Err("Round Table requires a regular local directory.".into());
    }
    Ok(())
}
fn bus(root: &Path) -> PathBuf {
    root.join("round-table-v1")
}
fn checked_dir(root: &Path, id: &str) -> Res<PathBuf> {
    if !valid_id(id) {
        return Err("Invalid Round Table session ID.".into());
    }
    if !safe_meta(&bus(root)).map_err(io)?.is_dir() {
        return Err("Invalid Round Table directory.".into());
    }
    let d = bus(root).join(id);
    if !safe_meta(&d).map_err(io)?.is_dir() {
        return Err("Invalid Round Table session directory.".into());
    }
    Ok(d)
}
fn read_row(p: &Path) -> Res<Row> {
    let raw = read_bounded(p, MAX_RECORD)?;
    let row: Row = serde_json::from_slice(&raw).map_err(|_| "Invalid Round Table row schema.")?;
    if json(&row)? != raw {
        return Err("Noncanonical Round Table storage row.".into());
    }
    Ok(row)
}
impl Session {
    fn initial(id: &str) -> Self {
        Self {
            id: id.into(),
            chain: Ledger::new(),
            rows: vec![],
        }
    }
    fn info(&self) -> (&str, &str) {
        if let Some(Row {
            event: Event::Created { title, objective },
            ..
        }) = self.rows.first()
        {
            (title, objective)
        } else {
            ("", "")
        }
    }
    fn head(&self) -> String {
        self.chain.root_hex()
    }
    fn get(&self, n: u64) -> Option<&Row> {
        usize::try_from(n.checked_sub(1)?)
            .ok()
            .and_then(|i| self.rows.get(i))
    }
    fn pending(&self) -> Option<u64> {
        self.rows
            .iter()
            .rev()
            .find_map(|r| match r.event {
                Event::Reserved { .. } => Some(Some(r.seq)),
                Event::Finished { .. } | Event::Interrupted { .. } => Some(None),
                _ => None,
            })
            .flatten()
    }
    fn remaining(&self) -> usize {
        MAX_TURNS
            - self
                .rows
                .iter()
                .filter(|r| matches!(r.event, Event::Reserved { .. }))
                .count()
    }
    fn unresolved(&self) -> Vec<u64> {
        self.rows
            .iter()
            .filter_map(|r| {
                if !matches!(r.event, Event::Disagreement { .. }) {
                    return None;
                }
                self.rows
                    .iter()
                    .rev()
                    .find_map(|x| match &x.event {
                        Event::Review { decision, refs, .. }
                            if refs.binary_search(&r.seq).is_ok() =>
                        {
                            Some(decision == "defer")
                        }
                        _ => None,
                    })
                    .unwrap_or(true)
                    .then_some(r.seq)
            })
            .collect()
    }
    fn refs(&self, refs: &[u64], min: usize, max: usize) -> bool {
        refs.len() >= min
            && refs.len() <= max
            && refs.windows(2).all(|w| w[0] < w[1])
            && refs.iter().all(|n| {
                self.get(*n).is_some_and(|r| {
                    !matches!(
                        r.event,
                        Event::Reserved { .. } | Event::PacketPrepared { .. }
                    )
                })
            })
    }
    fn excerpts(&self, refs: &[u64]) -> Res<Vec<Excerpt>> {
        if !self.refs(refs, 0, 4) {
            return Err("Select at most four distinct, available evidence references.".into());
        }
        refs.iter().map(|&n|{
            let r=self.get(n).ok_or("Invalid evidence row.")?;
            let (attribution,content)=match &r.event{
                Event::Note{text,..}|Event::Disagreement{text,..}=>("human local entry".into(),text.clone()),
                Event::Finished{contribution:Some(c),..}=>{
                    let copy=if c.text.len()>1000 {
                        let end=c.text.char_indices().map(|(i,_)|i).take_while(|i|*i<=1000).last().unwrap_or(0);
                        format!("{} [reference excerpt truncated]",&c.text[..end])
                    }else{c.text.clone()};
                    (format!("{} (advisory)",c.origin),copy)
                }
                Event::Imported{reply,..}=>(format!("operator-supplied, unauthenticated attribution: {}",reply.author),reply.text.clone()),
                _=>return Err("Only a discussion note, disagreement or retained contribution may enter a packet.".into())
            };
            Ok(Excerpt{seq:n,row_head:r.head.clone(),attribution,text:content})
        }).collect()
    }
    fn prepare_request(
        &self,
        role: &str,
        model: &str,
        input: &str,
        refs: &[u64],
    ) -> Res<(String, String)> {
        let lane = round_runtime::classify(role)?;
        let evidence = self.excerpts(refs)?;
        if role.starts_with("foundry:") {
            if !model.is_empty() || !bounded_text(input, 8192) {
                return Err(
                    "Foundry accepts only its exact candidate JSON and no model override.".into(),
                );
            }
            round_runtime::validate_specialist(role, input)?;
        } else if !bounded_text(model, 150) || !bounded_text(input, 1500) {
            return Err("Select a local model and bound the request to 1,500 bytes.".into());
        }
        let payload = serde_json::json!({"sharedObjective":self.info().1,"operatorPrompt":if lane==Lane::Foundry {""}else{input},
            "selectedEvidence":evidence,"policy":POLICY,"authority":NO_AUTH});
        let payload = String::from_utf8(json(&payload)?)
            .map_err(|_| "Local evidence packet encoding failed.")?;
        if lane != Lane::Foundry
            && (payload.len() > 8000 || payload.chars().count() > 4750 && lane == Lane::Monday)
        {
            return Err("Selected context exceeds the local prompt budget. Select fewer or shorter references.".into());
        }
        let digest = sha(&json(&(
            POLICY, &self.id, role, model, input, refs, &payload,
        ))?);
        Ok((payload, digest))
    }
    fn reply_valid(&self, reply: &Reply) -> bool {
        reply.schema==REPLY && reply.session_id==self.id && reply.authority==NO_AUTH
            && bounded_text(&reply.author,100) && bounded_text(&reply.text,4000) && reply.evidence.len()<=8
            && reply.evidence.iter().all(|e|bounded_text(&e.label,120)&&pin(&e.sha256) &&
                e.vibe.as_ref().is_none_or(|v| matches!(e.kind,EvidenceKind::VibeMergeReport)&&v.valid()))
            && self.rows.iter().any(|r|matches!(&r.event,Event::PacketPrepared{sha256,..} if sha256==&reply.request_sha256))
            && !self.rows.iter().any(|r|matches!(&r.event,Event::Imported{reply:prior,..} if prior.request_sha256==reply.request_sha256))
    }
    fn validate(&self, event: &Event) -> Res<()> {
        let result = match event {
            Event::Created { title, objective } => {
                self.rows.is_empty() && bounded_text(title, 100) && bounded_text(objective, 1200)
            }
            Event::Note { text, refs } => bounded_text(text, 1800) && self.refs(refs, 0, 8),
            Event::Disagreement { text, refs } => bounded_text(text, 1800) && self.refs(refs, 2, 8),
            Event::Review {
                text,
                refs,
                decision,
            } => {
                bounded_text(text, 1800)
                    && self.refs(refs, 1, 8)
                    && matches!(decision.as_str(), "accept" | "decline" | "defer")
                    && refs
                        .iter()
                        .all(|n| match &self.get(*n).expect("validated").event {
                            Event::Disagreement {
                                refs: underlying, ..
                            } => underlying.iter().all(|p| refs.binary_search(p).is_ok()),
                            _ => true,
                        })
            }
            Event::Plan { text, refs } => self.assemble(refs).map(|x| x == *text).unwrap_or(false),
            Event::Checkpoint {
                text,
                replay_head,
                remaining,
            } => {
                bounded_text(text, 1800)
                    && *replay_head == self.head()
                    && *remaining == self.remaining()
            }
            Event::Reserved {
                job_id,
                role,
                model,
                input,
                refs,
                request_sha256,
            } => {
                valid_id(job_id)
                    && self.pending().is_none()
                    && self.remaining() > 0
                    && self.rows.len() + 2 <= MAX_ROWS
                    && !self.rows.iter().any(|r| {
                        matches!(&r.event,Event::Reserved{job_id:j,request_sha256:sha,..}
                    if j==job_id||sha==request_sha256)
                    })
                    && self
                        .prepare_request(role, model, input, refs)
                        .is_ok_and(|(_, digest)| digest == *request_sha256)
            }
            Event::Finished {
                turn,
                receipt,
                contribution,
            } => {
                let pending = self.pending() == Some(*turn);
                let bound = matches!(self.get(*turn).map(|r|&r.event),Some(Event::Reserved{job_id,role,model,input,..})
                    if receipt.job_id==*job_id && round_runtime::classify(role).ok()==Some(receipt.lane) &&
                    contribution.as_ref().is_none_or(|c| match receipt.lane {
                        Lane::Monday=>c.origin=="paired_monday_local"&&c.model.as_deref()==Some(model)&&c.artifact.is_none(),
                        Lane::Ollama=>c.origin=="local_ollama_prompted_role"&&c.model.as_deref()==Some(model)&&c.fingerprint.as_ref().is_some_and(|v|pin(v))&&c.artifact.is_none(),
                        Lane::Foundry=>c.origin=="pinned_foundry_worker"&&c.fingerprint.as_ref().is_some_and(|v|pin(v))&&
                            c.artifact.as_ref().is_some_and(|a|{
                                a["schema"]=="phimada.monday.specialist-receipt.v1" &&
                                a["authority"]=="none" && a["dispatch_authority"]==false && a["merge_authority"]==false &&
                                a["specialist"].as_str()==role.strip_prefix("foundry:") &&
                                a["proposal"]["artifact_sha256"].as_str()==c.fingerprint.as_deref() &&
                                a["proposal"]["model_version"].as_str()==c.model.as_deref() &&
                                round_runtime::validate_specialist(role,input).is_ok_and(|candidate|a["candidate_id"]==candidate.id())
                            }),
                    })
                );
                pending
                    && bound
                    && receipt.schema == "phimada.admission.receipt.v1"
                    && ((receipt.outcome == Outcome::Succeeded) == contribution.is_some())
                    && contribution.as_ref().is_none_or(|c| {
                        c.text.len() <= 12_000 && json(c).is_ok_and(|v| v.len() <= 24_000)
                    })
            }
            Event::Interrupted { turn, text: reason } => {
                self.pending() == Some(*turn) && reason == INTERRUPTED
            }
            Event::PacketPrepared { sha256, refs } => {
                self.packet(refs).is_ok_and(|p| sha(&p) == *sha256)
            }
            Event::Imported { sha256, reply } => pin(sha256) && self.reply_valid(reply),
        };
        if result {
            Ok(())
        } else {
            Err("Round Table refused an invalid, duplicate, out-of-scope or stale event.".into())
        }
    }
    fn append(&mut self, event: Event, at: u64) -> Res<Row> {
        if at == 0
            || self.rows.len() >= MAX_ROWS
            || self.rows.is_empty() && !matches!(event, Event::Created { .. })
        {
            return Err("Round Table row capacity or genesis constraint.".into());
        }
        if self.pending().is_some()
            && self.rows.len() + 1 >= MAX_ROWS
            && !matches!(event, Event::Finished { .. } | Event::Interrupted { .. })
        {
            return Err("Last remaining row is reserved for settlement.".into());
        }
        self.validate(&event)?;
        let seq = self.rows.len() as u64 + 1;
        let prior = self.head();
        let payload = sha(&json(&(POLICY, &self.id, at, &event, NO_AUTH))?);
        self.chain.append(ChainEvent {
            observer: "phimadaprime-round-table".into(),
            source: self.id.clone(),
            tick: seq,
            kind: Kind::Observation,
            statement: payload,
            purpose: POLICY.into(),
            consent: true,
        })?;
        let row = Row {
            seq,
            at,
            prior,
            head: self.head(),
            event,
            authority: NO_AUTH.into(),
            policy: POLICY.into(),
        };
        if json(&row)?.len() > MAX_RECORD {
            return Err("Round Table record exceeded capacity.".into());
        }
        self.rows.push(row.clone());
        Ok(row)
    }
    fn replay(&mut self, row: Row) -> Res<()> {
        if json(&self.append(row.event.clone(), row.at)?)? != json(&row)? {
            return Err("Round Table custody chain mismatch.".into());
        }
        Ok(())
    }
    fn packet(&self, refs: &[u64]) -> Res<Vec<u8>> {
        let p=Packet{schema:REQUEST,session_id:self.id.clone(),checkpoint:self.head(),
            shared_objective:self.info().1.into(),evidence:self.excerpts(refs)?,authority:NO_AUTH,
            review:"Operator-selected excerpts only. Return an advisory reply bound to the exact packet SHA-256. No authority, repo actions, or memory access."};
        let out = json(&p)?;
        if out.len() > MAX_PACKET {
            return Err("Portable packet exceeds its byte limit.".into());
        }
        Ok(out)
    }
    fn assemble(&self, refs: &[u64]) -> Res<String> {
        if !self.refs(refs, 1, 8) {
            return Err("Choose distinct contribution references.".into());
        }
        let mut out = format!(
            "Proposed plan, not authorized\nObjective: {}\n",
            self.info().1
        );
        for n in refs {
            let r = self.get(*n).ok_or("Unknown plan evidence.")?;
            let label=match &r.event{
                Event::Finished{contribution:Some(c),..}=>match c.origin.as_str(){
                    "paired_monday_local"=>"Review Monday's critique and decide which objections to carry forward.",
                    "local_ollama_prompted_role"=>"Test the stated assumptions, opposing evidence and remaining uncertainties.",
                    "pinned_foundry_worker"=>"Inspect the specialist artifact and original validator result; do not deploy from this plan.",
                    _=>return Err("Unknown plan contributor.".into())
                },
                Event::Imported{..}=>"Review the imported proposal as unauthenticated advice.",
                _=>return Err("A plan can link only retained or explicitly imported contributions.".into())
            };
            let source = match &r.event {
                Event::Finished {
                    contribution: Some(c),
                    ..
                } => c.text.as_str(),
                Event::Imported { reply, .. } => reply.text.as_str(),
                _ => unreachable!(),
            };
            let excerpt: String = source
                .split_whitespace()
                .collect::<Vec<_>>()
                .join(" ")
                .chars()
                .take(240)
                .collect();
            out.push_str(&format!(
                "\n#{n} {label}\n  Advisory excerpt (max 240 characters): {excerpt}"
            ));
        }
        out.push_str(&format!("\n\nOpen disagreements at assembly: {:?}. A human must review the plan; no external effects.",self.unresolved()));
        Ok(out)
    }
    fn view(self) -> Res<View> {
        let people = round_runtime::people()?;
        let (title, objective) = self.info();
        Ok(View {
            id: self.id.clone(),
            title: title.into(),
            objective: objective.into(),
            head: self.head(),
            remaining: self.remaining(),
            pending: self.pending(),
            open_disagreements: self.unresolved(),
            people,
            rows: self.rows,
        })
    }
}
const INTERRUPTED:&str="Unsettled turn after interruption; output and provider stop unconfirmed. This turn will not be replayed.";
fn load(root: &Path, id: &str) -> Res<Session> {
    let dir = checked_dir(root, id)?;
    let mut slots = Vec::new();
    for (i, e) in fs::read_dir(&dir).map_err(io)?.enumerate() {
        if i >= MAX_ROWS + 24 {
            return Err("Round Table directory limit.".into());
        }
        let e = e.map_err(io)?;
        let name = e
            .file_name()
            .into_string()
            .map_err(|_| "Invalid Round Table slot.")?;
        if name.starts_with(".pending-") && name.ends_with(".tmp") {
            continue;
        }
        let n = name
            .strip_suffix(".round")
            .and_then(|s| s.parse::<usize>().ok())
            .ok_or("Unknown Round Table slot.")?;
        if n == 0 || n > MAX_ROWS || name != named(n) {
            return Err("Invalid Round Table slot.".into());
        }
        slots.push((n, e.path()));
    }
    slots.sort_by_key(|x| x.0);
    if slots.is_empty() {
        return Err("Round Table genesis was not committed.".into());
    }
    let mut s = Session::initial(id);
    for (i, (n, p)) in slots.into_iter().enumerate() {
        if n != i + 1 {
            return Err("Round Table record gap: replay stopped.".into());
        }
        s.replay(read_row(&p)?)?;
    }
    Ok(s)
}
fn save(root: &Path, s: &mut Session, event: Event) -> Res<()> {
    let dir = checked_dir(root, &s.id)?;
    let row = s.append(event, now()?)?;
    publish_new(&dir.join(named(row.seq as usize)), &json(&row)?)
}
fn exact(s: &Session, head: &str) -> Res<()> {
    if s.head() != head {
        Err("Round Table head changed. Reload and review before trying again.".into())
    } else {
        Ok(())
    }
}
pub fn list(root: &Path) -> Res<Vec<Summary>> {
    let dir = bus(root);
    match safe_meta(&dir) {
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(vec![]),
        Ok(m) if m.is_dir() => {}
        _ => return Err("Round Table directory unavailable.".into()),
    }
    let mut rows = Vec::new();
    for (i, e) in fs::read_dir(&dir).map_err(io)?.enumerate() {
        if i >= MAX_SESSIONS {
            return Err("Round Table session capacity reached.".into());
        }
        let e = e.map_err(io)?;
        let id = e
            .file_name()
            .into_string()
            .map_err(|_| "Invalid Round Table session.")?;
        let p = checked_dir(root, &id)?.join(named(1));
        if !p.exists() {
            continue;
        } // creation interrupted before genesis; never treated as a session
        let first = read_row(&p)?;
        let mut s = Session::initial(&id);
        s.replay(first)?;
        rows.push(Summary {
            id,
            title: s.info().0.into(),
            head: s.head(),
        });
    }
    rows.sort_by(|a, b| a.title.cmp(&b.title).then(a.id.cmp(&b.id)));
    Ok(rows)
}
pub fn open(root: &Path, id: &str) -> Res<View> {
    load(root, id)?.view()
}
pub fn create(root: &Path, id: &str, title: String, objective: String) -> Res<View> {
    if !valid_id(id) || !bounded_text(&title, 100) || !bounded_text(&objective, 1200) {
        return Err("Invalid session identity, title or objective.".into());
    }
    dirs(&bus(root))?;
    // Serialize allocation across desktop processes, outside the session namespace.
    let guard = fs::OpenOptions::new()
        .create(true)
        .truncate(false)
        .read(true)
        .write(true)
        .open(root.join("round-allocation.lock"))
        .map_err(io)?;
    guard
        .try_lock()
        .map_err(|_| "Session creation already in progress.")?;
    if fs::read_dir(bus(root))
        .map_err(io)?
        .take(MAX_SESSIONS)
        .count()
        >= MAX_SESSIONS
    {
        return Err("Round Table session capacity reached.".into());
    }
    let dir = bus(root).join(id);
    fs::create_dir(&dir).map_err(io)?;
    #[cfg(unix)]
    fs::File::open(bus(root))
        .and_then(|f| f.sync_all())
        .map_err(io)?;
    let mut s = Session::initial(id);
    save(root, &mut s, Event::Created { title, objective })?;
    s.view()
}
pub fn apply(root: &Path, id: &str, head: &str, action: Action) -> Res<View> {
    let mut s = load(root, id)?;
    exact(&s, head)?;
    let event = match action {
        Action::Note { text, refs } => Event::Note { text, refs },
        Action::Disagreement { text, refs } => Event::Disagreement { text, refs },
        Action::Review {
            text,
            refs,
            decision,
        } => Event::Review {
            text,
            refs,
            decision,
        },
        Action::Plan { refs } => Event::Plan {
            text: s.assemble(&refs)?,
            refs,
        },
        Action::Checkpoint { text } => Event::Checkpoint {
            text,
            replay_head: s.head(),
            remaining: s.remaining(),
        },
        Action::Interrupt { .. } => {
            return Err("Use checked restart settlement, not a general event.".into())
        }
    };
    save(root, &mut s, event)?;
    s.view()
}
pub fn running(root: &Path, id: &str, turn: u64) -> Res<String> {
    let s = load(root, id)?;
    if s.pending() != Some(turn) {
        return Err("No matching unsettled turn.".into());
    }
    match &s.get(turn).ok_or("Missing unsettled turn.")?.event {
        Event::Reserved { job_id, .. } => Ok(job_id.clone()),
        _ => Err("Missing unsettled reservation.".into()),
    }
}
pub fn interrupt(root: &Path, id: &str, head: &str, turn: u64) -> Res<View> {
    let mut s = load(root, id)?;
    exact(&s, head)?;
    save(
        root,
        &mut s,
        Event::Interrupted {
            turn,
            text: INTERRUPTED.into(),
        },
    )?;
    s.view()
}
pub struct Request {
    pub turn: u64,
    pub packet: String,
}
pub fn reserve(
    root: &Path,
    id: &str,
    head: &str,
    job_id: String,
    role: String,
    model: String,
    input: String,
    refs: Vec<u64>,
) -> Res<Request> {
    let mut s = load(root, id)?;
    exact(&s, head)?;
    let (packet, request_sha256) = s.prepare_request(&role, &model, &input, &refs)?;
    save(
        root,
        &mut s,
        Event::Reserved {
            job_id,
            role,
            model,
            input,
            refs,
            request_sha256,
        },
    )?;
    Ok(Request {
        turn: s.rows.len() as u64,
        packet,
    })
}
pub fn finish(
    root: &Path,
    id: &str,
    turn: u64,
    receipt: Receipt,
    contribution: Option<Contribution>,
) -> Res<View> {
    let mut s = load(root, id)?;
    save(
        root,
        &mut s,
        Event::Finished {
            turn,
            receipt,
            contribution,
        },
    )?;
    s.view()
}
pub fn export(root: &Path, id: &str, head: &str, refs: Vec<u64>, dest: &Path) -> Res<Handoff> {
    let mut s = load(root, id)?;
    exact(&s, head)?;
    let raw = s.packet(&refs)?;
    let sha256 = sha(&raw);
    save(
        root,
        &mut s,
        Event::PacketPrepared {
            sha256: sha256.clone(),
            refs,
        },
    )?;
    publish_new(dest,&raw).map_err(|_|"Packet preparation recorded, but file publication failed. Reload before preparing another.".to_string())?;
    Ok(Handoff { sha256 })
}
pub fn import(root: &Path, id: &str, head: &str, digest: &str, source: &Path) -> Res<View> {
    let mut s = load(root, id)?;
    exact(&s, head)?;
    let raw = read_bounded(source, MAX_PACKET)?;
    if !pin(digest) || sha(&raw) != digest {
        return Err("Reply digest does not match the separately supplied SHA-256.".into());
    }
    let reply: Reply =
        serde_json::from_slice(&raw).map_err(|_| "Invalid portable reply schema.")?;
    save(
        root,
        &mut s,
        Event::Imported {
            sha256: digest.into(),
            reply,
        },
    )?;
    s.view()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::office_admission::{OfficeAdmission, WorkerEffect};
    const ID: &str = "00000000-0000-0000-0000-000000000100";
    const J1: &str = "00000000-0000-0000-0000-000000000101";
    const J2: &str = "00000000-0000-0000-0000-000000000102";
    const J3: &str = "00000000-0000-0000-0000-000000000103";
    struct Scratch(PathBuf);
    impl Scratch {
        fn new() -> Self {
            let n = std::time::SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_nanos();
            let p = std::env::temp_dir().join(format!("phimada-round-{}-{n}", std::process::id()));
            fs::create_dir(&p).unwrap();
            Self(p)
        }
    }
    impl Drop for Scratch {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }
    fn start(root: &Path) -> View {
        create(
            root,
            ID,
            "Seed project".into(),
            "Build a local ambient learning instrument.".into(),
        )
        .unwrap()
    }
    fn note(root: &Path, view: &View, t: &str) -> View {
        apply(
            root,
            ID,
            &view.head,
            Action::Note {
                text: t.into(),
                refs: vec![],
            },
        )
        .unwrap()
    }
    #[test]
    fn round_cancellation_persists_without_admitting_output() {
        let r = Scratch::new();
        let v = start(&r.0);
        let lane = OfficeAdmission::default();
        let job = lane.begin(&r.0, Lane::Monday, J1).unwrap();
        let turn = reserve(
            &r.0,
            ID,
            &v.head,
            J1.into(),
            "monday".into(),
            "test:local".into(),
            "Critique this.".into(),
            vec![],
        )
        .unwrap();
        lane.cancel(&r.0, J1).unwrap();
        let rec = job.finish(Outcome::Succeeded).unwrap();
        assert_eq!(rec.outcome, Outcome::CanceledProviderUnconfirmed);
        assert_eq!(rec.worker_effect, WorkerEffect::ProviderUnconfirmed);
        let rejected = Contribution {
            origin: "paired_monday_local".into(),
            model: Some("test:local".into()),
            fingerprint: None,
            completion: None,
            artifact: None,
            text: "Do not admit this.".into(),
        };
        assert!(finish(&r.0, ID, turn.turn, rec.clone(), Some(rejected)).is_err());
        let restored = finish(&r.0, ID, turn.turn, rec, None).unwrap();
        assert!(restored.pending.is_none());
        assert!(!serde_json::to_string(&restored)
            .unwrap()
            .contains("Do not admit"));
    }
    #[test]
    #[ignore = "called by independent cold-process fixture"]
    fn round_cold_child() {
        let r = std::env::var_os("PHIMADA_ROUND_COLD_TEST").expect("test fixture");
        let v = open(Path::new(&r), ID).unwrap();
        assert_eq!(v.head, std::env::var("PHIMADA_ROUND_COLD_HEAD").unwrap());
        assert_eq!(v.pending, Some(4));
        assert_eq!(v.remaining, 11);
        assert!(matches!(v.rows[2].event, Event::Checkpoint { .. }));
    }
    #[test]
    fn round_cold_replay_and_explicit_interruption_never_readmit_same_input() {
        let r = Scratch::new();
        let v = note(
            &r.0,
            &start(&r.0),
            "An ordinary note preserved across process loss.",
        );
        let checkpoint = apply(
            &r.0,
            ID,
            &v.head,
            Action::Checkpoint {
                text: "Ready for critique".into(),
            },
        )
        .unwrap();
        let turn = reserve(
            &r.0,
            ID,
            &checkpoint.head,
            J1.into(),
            "monday".into(),
            "test:local".into(),
            "Critique just this.".into(),
            vec![2],
        )
        .unwrap();
        let pending = open(&r.0, ID).unwrap();
        let output = std::process::Command::new(std::env::current_exe().unwrap())
            .args([
                "--ignored",
                "--exact",
                "round_table::tests::round_cold_child",
            ])
            .env("PHIMADA_ROUND_COLD_TEST", &r.0)
            .env("PHIMADA_ROUND_COLD_HEAD", &pending.head)
            .output()
            .unwrap();
        assert!(
            output.status.success() && String::from_utf8_lossy(&output.stdout).contains("1 passed")
        );
        assert!(reserve(
            &r.0,
            ID,
            &pending.head,
            J2.into(),
            "monday".into(),
            "test:local".into(),
            "Another ask.".into(),
            vec![2]
        )
        .is_err());
        assert!(apply(
            &r.0,
            ID,
            &pending.head,
            Action::Interrupt { turn: turn.turn }
        )
        .is_err());
        let stopped = interrupt(&r.0, ID, &pending.head, turn.turn).unwrap();
        assert!(stopped.pending.is_none());
        assert_eq!(running(&r.0, ID, turn.turn).is_err(), true);
        for (job, input) in [(J1, "Other"), (J2, "Critique just this.")] {
            assert!(reserve(
                &r.0,
                ID,
                &stopped.head,
                job.into(),
                "monday".into(),
                "test:local".into(),
                input.into(),
                vec![2]
            )
            .is_err());
        }
        assert_eq!(open(&r.0, ID).unwrap().rows.len(), 5);
    }
    #[test]
    fn round_disagreement_cannot_be_settled_without_references() {
        let r = Scratch::new();
        let v = note(&r.0, &start(&r.0), "Use persistent storage.");
        let v = note(&r.0, &v, "Avoid persistent storage.");
        let v = apply(
            &r.0,
            ID,
            &v.head,
            Action::Disagreement {
                text: "Alternative user stories.".into(),
                refs: vec![2, 3],
            },
        )
        .unwrap();
        assert_eq!(v.open_disagreements, vec![4]);
        assert!(apply(
            &r.0,
            ID,
            &v.head,
            Action::Review {
                text: "Select one.".into(),
                decision: "accept".into(),
                refs: vec![4]
            }
        )
        .is_err());
        let v = apply(
            &r.0,
            ID,
            &v.head,
            Action::Review {
                text: "Prefer local storage for this prototype.".into(),
                decision: "accept".into(),
                refs: vec![2, 3, 4],
            },
        )
        .unwrap();
        assert!(v.open_disagreements.is_empty());
        assert_eq!(v.rows[3].authority, NO_AUTH);
        let v = apply(
            &r.0,
            ID,
            &v.head,
            Action::Review {
                text: "Reopen pending evidence.".into(),
                decision: "defer".into(),
                refs: vec![2, 3, 4],
            },
        )
        .unwrap();
        assert_eq!(v.open_disagreements, vec![4]);
    }
    #[test]
    fn round_portable_packet_selection_scope_tamper_and_no_duplicate_reply() {
        let r = Scratch::new();
        let v = note(&r.0, &start(&r.0), "Approved excerpt.");
        let v = note(&r.0, &v, "Private, do not include.");
        let path = r.0.join("request.roundreq");
        let request = export(&r.0, ID, &v.head, vec![2], &path).unwrap();
        let raw = fs::read(&path).unwrap();
        let packet = String::from_utf8(raw.clone()).unwrap();
        assert!(packet.contains("Approved excerpt.") && !packet.contains("Private"));
        assert_eq!(request.sha256, sha(&raw));
        let v = open(&r.0, ID).unwrap();
        let reply = r.0.join("reply.roundreply");
        let mut payload = serde_json::json!({"schema":REPLY,"sessionId":ID,"requestSha256":request.sha256,
            "author":"Relay (self-claimed)","text":"Review the proof, not presumed agreement.",
            "evidence":[{"kind":"vibe_merge_report","label":"advisory hash","sha256":"a".repeat(64)}],"authority":"WRITE"});
        let data = json(&payload).unwrap();
        fs::write(&reply, &data).unwrap();
        assert!(import(&r.0, ID, &v.head, &sha(&data), &reply).is_err());
        payload["authority"] = serde_json::json!(NO_AUTH);
        payload["evidence"][0]["vibe"] = serde_json::json!({"schema_version":"v1","report_type":"merge_verify",
            "merge_status":"conflict","intent_outcome":"structural_conflict","verification_passed":true});
        let bad = json(&payload).unwrap();
        fs::write(&reply, &bad).unwrap();
        assert!(import(&r.0, ID, &v.head, &sha(&bad), &reply).is_err());
        payload["evidence"][0]["vibe"]["verification_passed"] = serde_json::Value::Null;
        let data = json(&payload).unwrap();
        fs::write(&reply, &data).unwrap();
        assert!(import(&r.0, ID, &v.head, &"b".repeat(64), &reply).is_err());
        let v = import(&r.0, ID, &v.head, &sha(&data), &reply).unwrap();
        assert!(import(&r.0, ID, &v.head, &sha(&data), &reply).is_err());
        let v = apply(&r.0, ID, &v.head, Action::Plan { refs: vec![5] }).unwrap();
        assert!(
            matches!(&v.rows[5].event,Event::Plan{text,..} if text.contains("unauthenticated"))
        );
        assert_eq!(v.rows[4].authority, NO_AUTH);
    }
    #[test]
    fn round_tamper_gap_path_confinement_and_stale_winner() {
        let r = Scratch::new();
        let v = start(&r.0);
        let n = note(&r.0, &v, "First.");
        assert!(apply(
            &r.0,
            ID,
            &v.head,
            Action::Checkpoint {
                text: "Old head".into()
            }
        )
        .is_err());
        assert!(open(&r.0, "../../outside").is_err());
        assert!(reserve(
            &r.0,
            ID,
            &n.head,
            J3.into(),
            "shell".into(),
            "".into(),
            "Do not run".into(),
            vec![]
        )
        .is_err());
        let p = checked_dir(&r.0, ID).unwrap().join(named(1));
        let mut row = read_row(&p).unwrap();
        row.authority = "permission that cannot exist".into();
        fs::write(&p, json(&row).unwrap()).unwrap();
        assert!(open(&r.0, ID).is_err());
        fs::remove_file(&p).unwrap();
        assert!(open(&r.0, ID).is_err());
    }
    #[test]
    fn round_turn_budget_and_packet_lock_do_not_fake_sends() {
        let r = Scratch::new();
        let mut v = start(&r.0);
        for i in 1..=MAX_TURNS {
            let id = format!("00000000-0000-0000-0000-{i:012}");
            let t = reserve(
                &r.0,
                ID,
                &v.head,
                id,
                "monday".into(),
                "test:local".into(),
                format!("Question {i}"),
                vec![],
            )
            .unwrap();
            let open = open(&r.0, ID).unwrap();
            v = interrupt(&r.0, ID, &open.head, t.turn).unwrap();
        }
        assert_eq!(v.remaining, 0);
        assert!(reserve(
            &r.0,
            ID,
            &v.head,
            J3.into(),
            "monday".into(),
            "test:local".into(),
            "Another ask.".into(),
            vec![]
        )
        .is_err());
        let p = r.0.join("no-overwrite.roundreq");
        fs::write(&p, b"original").unwrap();
        assert!(export(&r.0, ID, &v.head, vec![], &p).is_err());
        assert_eq!(fs::read(&p).unwrap(), b"original");
        assert!(matches!(
            open(&r.0, ID).unwrap().rows.last().unwrap().event,
            Event::PacketPrepared { .. }
        ));
    }
}

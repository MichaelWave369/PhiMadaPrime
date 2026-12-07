//! Shared Foundry/Ollama single-flight guard with bounded, local recovery records.
//! Job IDs identify requests, not authorization. No prompts or outputs enter the journal.

use serde::{de::DeserializeOwned, Deserialize, Serialize};
use std::{
    fs::{self, File, OpenOptions},
    io::{self, Read, Write},
    path::{Path, PathBuf},
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc, Mutex, MutexGuard,
    },
    time::{SystemTime, UNIX_EPOCH},
};

const ACTIVE: &str = "active.json";
const LAST: &str = "last-receipt.json";
const LOCK: &str = "admission.lock";
const SCHEMA: &str = "phimada.admission.receipt.v1";
const MAX_RECORD: u64 = 16 * 1024;

#[derive(Clone, Copy, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Lane {
    Foundry,
    Ollama,
    Monday,
}

#[derive(Clone, Copy, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Outcome {
    Succeeded,
    Failed,
    TimedOut,
    TimedOutChildStopped,
    CanceledBeforeStart,
    CanceledChildStopped,
    CanceledWorkerDrained,
    CanceledWorkerUnconfirmed,
    CanceledProviderUnconfirmed,
    Interrupted,
}

#[derive(Clone, Copy, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum WorkerEffect {
    NoStopClaim,
    NotStarted,
    ChildStopped,
    ChildExitObserved,
    WorkerUnconfirmed,
    ProviderUnconfirmed,
    UnknownAfterInterruption,
}

impl Outcome {
    fn worker_effect(self, lane: Lane) -> WorkerEffect {
        use Outcome::*;
        match self {
            CanceledBeforeStart => WorkerEffect::NotStarted,
            CanceledChildStopped | TimedOutChildStopped => WorkerEffect::ChildStopped,
            CanceledWorkerDrained => WorkerEffect::ChildExitObserved,
            CanceledWorkerUnconfirmed => WorkerEffect::WorkerUnconfirmed,
            Interrupted => WorkerEffect::UnknownAfterInterruption,
            CanceledProviderUnconfirmed => WorkerEffect::ProviderUnconfirmed,
            TimedOut | Failed if matches!(lane,Lane::Ollama|Lane::Monday) => WorkerEffect::ProviderUnconfirmed,
            TimedOut => WorkerEffect::WorkerUnconfirmed,
            Succeeded | Failed => WorkerEffect::NoStopClaim,
        }
    }

    fn matches_lane(self, lane: Lane) -> bool {
        match self {
            Self::CanceledChildStopped | Self::TimedOutChildStopped | Self::CanceledWorkerDrained
            | Self::CanceledWorkerUnconfirmed => lane == Lane::Foundry,
            Self::CanceledProviderUnconfirmed => matches!(lane,Lane::Ollama|Lane::Monday),
            _ => true,
        }
    }

    fn is_cancellation(self) -> bool {
        matches!(
            self,
            Self::CanceledBeforeStart | Self::CanceledChildStopped | Self::CanceledWorkerDrained
            | Self::CanceledWorkerUnconfirmed | Self::CanceledProviderUnconfirmed
        )
    }
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct ActiveStatus {
    pub job_id: String,
    pub lane: Lane,
    pub started_unix_ms: u64,
    pub cancel_requested: bool,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct Receipt {
    pub schema: String,
    pub job_id: String,
    pub lane: Lane,
    pub started_unix_ms: u64,
    pub recorded_unix_ms: u64,
    pub cancel_requested: bool,
    pub outcome: Outcome,
    pub worker_effect: WorkerEffect,
}

#[derive(Debug, Serialize)]
pub struct AdmissionStatus {
    pub schema: &'static str,
    pub active: Option<ActiveStatus>,
    pub last_receipt: Option<Receipt>,
}

#[derive(Default)]
struct State {
    active: Option<Running>,
}

struct Running {
    dir: PathBuf,
    status: ActiveStatus,
    cancel: Arc<AtomicBool>,
    // Kept alive across the request. OS releases ownership after process exit.
    _process_guard: File,
}

#[derive(Clone, Default)]
pub struct OfficeAdmission(Arc<Mutex<State>>);

pub struct ActiveJob {
    owner: OfficeAdmission,
    id: String,
    cancel: Arc<AtomicBool>,
    settled: bool,
}

impl OfficeAdmission {
    fn lock(&self) -> Result<MutexGuard<'_, State>, String> {
        self.0.lock().map_err(|_| "Native admission guard unavailable.".into())
    }

    pub fn begin(&self, dir: &Path, lane: Lane, job_id: &str) -> Result<ActiveJob, String> {
        if !valid_id(job_id) {
            return Err("Expected a lowercase UUID request ID.".into());
        }
        let mut state = self.lock()?;
        if state.active.is_some() {
            return Err("Another native inference request already holds the slot.".into());
        }
        let process_guard = process_guard(dir)?;
        let last = reconcile(dir)?;
        if last.is_some_and(|previous| previous.job_id == job_id) {
            return Err("Request ID was already recorded; start a new explicit request.".into());
        }

        let status = ActiveStatus {
            job_id: job_id.into(),
            lane,
            started_unix_ms: now_ms()?,
            cancel_requested: false,
        };
        write_record(dir, ACTIVE, &status)?;
        let cancel = Arc::new(AtomicBool::new(false));
        state.active = Some(Running {
            dir: dir.to_path_buf(),
            status,
            cancel: Arc::clone(&cancel),
            _process_guard: process_guard,
        });
        Ok(ActiveJob {
            owner: self.clone(),
            id: job_id.into(),
            cancel,
            settled: false,
        })
    }

    pub fn status(&self, dir: &Path) -> Result<AdmissionStatus, String> {
        let state = self.lock()?;
        if let Some(running) = state.active.as_ref() {
            require_journal(running, dir)?;
            return Ok(projection(Some(running.status.clone()), read_last(dir)?));
        }
        let _process_guard = process_guard(dir)?;
        Ok(projection(None, reconcile(dir)?))
    }

    pub fn cancel(&self, dir: &Path, job_id: &str) -> Result<AdmissionStatus, String> {
        if !valid_id(job_id) {
            return Err("Invalid request ID.".into());
        }
        let mut state = self.lock()?;
        let running = state.active.as_mut().ok_or("No active request to cancel.")?;
        require_journal(running, dir)?;
        if running.status.job_id != job_id {
            return Err("Cancellation does not match the active request.".into());
        }
        if !running.status.cancel_requested {
            let mut updated = running.status.clone();
            updated.cancel_requested = true;
            write_record(dir, ACTIVE, &updated)?;
            running.status = updated;
            running.cancel.store(true, Ordering::Release);
        }
        Ok(projection(Some(running.status.clone()), read_last(dir)?))
    }

    fn complete(&self, id: &str, outcome: Outcome) -> Result<Receipt, String> {
        let mut state = self.lock()?;
        let running = state.active.as_ref().ok_or("Native inference is not active.")?;
        if running.status.job_id != id {
            return Err("Completion does not match the active request.".into());
        }
        // This lock serializes cancellation and the successful receipt commit.
        // If the cancel request won, a later response cannot be accepted.
        let outcome = match (outcome, running.status.cancel_requested, running.status.lane) {
            (Outcome::Succeeded, true, Lane::Foundry) => Outcome::CanceledWorkerDrained,
            (Outcome::Succeeded, true, Lane::Ollama|Lane::Monday) => Outcome::CanceledProviderUnconfirmed,
            (outcome, _, _) => outcome,
        };
        if !outcome.matches_lane(running.status.lane)
            || (outcome.is_cancellation() && !running.status.cancel_requested)
        {
            return Err("Outcome does not match the active lane or cancellation state.".into());
        }
        // Clear the in-memory lane even if disk persistence fails. The unchanged
        // marker will reconcile as unknown interruption, never as success.
        let running = state.active.take().expect("checked above");
        let receipt = record(&running.dir, &running.status, outcome)?;
        // If removal is interrupted, reconcile recognizes this exact receipt instead
        // of overwriting it. Keep the file on removal error to fail safely on restart.
        clear_active(&running.dir)?;
        Ok(receipt)
    }
}

impl ActiveJob {
    pub fn id(&self) -> &str {
        &self.id
    }

    pub fn cancel_requested(&self) -> bool {
        self.cancel.load(Ordering::Acquire)
    }

    pub fn finish(mut self, outcome: Outcome) -> Result<Receipt, String> {
        let result = self.owner.complete(&self.id, outcome);
        self.settled = result.is_ok();
        result
    }
}

impl Drop for ActiveJob {
    fn drop(&mut self) {
        if !self.settled {
            let _ = self.owner.complete(&self.id, Outcome::Interrupted);
        }
    }
}

fn require_journal(running: &Running, dir: &Path) -> Result<(), String> {
    if running.dir != dir {
        return Err("Native admission journal mismatch.".into());
    }
    Ok(())
}

fn projection(active: Option<ActiveStatus>, last_receipt: Option<Receipt>) -> AdmissionStatus {
    AdmissionStatus { schema: "phimada.admission.status.v1", active, last_receipt }
}

fn valid_id(id: &str) -> bool {
    id.len() == 36 && id.bytes().enumerate().all(|(i, b)| match i {
        8 | 13 | 18 | 23 => b == b'-',
        _ => b.is_ascii_digit() || (b'a'..=b'f').contains(&b),
    })
}

fn now_ms() -> Result<u64, String> {
    let millis = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_err(|_| "Invalid system clock for admission receipt.")?
        .as_millis();
    u64::try_from(millis).map_err(|_| "Admission timestamp out of range.".into())
}

fn regular_file(path: &Path) -> Result<bool, String> {
    match fs::symlink_metadata(path) {
        Ok(meta) if meta.is_file() && !meta.file_type().is_symlink() => Ok(true),
        Ok(_) => Err("Admission journal has an unexpected file type.".into()),
        Err(err) if err.kind() == io::ErrorKind::NotFound => Ok(false),
        Err(_) => Err("Cannot inspect native admission journal.".into()),
    }
}

fn process_guard(dir: &Path) -> Result<File, String> {
    fs::create_dir_all(dir).map_err(|_| "Cannot initialize native admission journal.")?;
    let path = dir.join(LOCK);
    regular_file(&path)?;
    let file = OpenOptions::new()
        .read(true)
        .write(true)
        .create(true)
        .truncate(false)
        .open(path)
        .map_err(|_| "Cannot open native admission lock.")?;
    file.try_lock().map_err(|_| {
        "Native admission lock is unavailable; another Office instance may hold it.".to_owned()
    })?;
    Ok(file)
}

fn read_record<T: DeserializeOwned>(dir: &Path, name: &str) -> Result<Option<T>, String> {
    let path = dir.join(name);
    if !regular_file(&path)? {
        return Ok(None);
    }
    let mut bytes = Vec::new();
    File::open(path)
        .map_err(|_| "Cannot open native admission record.")?
        .take(MAX_RECORD + 1)
        .read_to_end(&mut bytes)
        .map_err(|_| "Cannot read native admission record.")?;
    if bytes.len() as u64 > MAX_RECORD {
        return Err("Native admission record exceeds its bound.".into());
    }
    serde_json::from_slice(&bytes)
        .map(Some)
        .map_err(|_| "Native admission record is damaged; no work admitted.".into())
}

fn read_last(dir: &Path) -> Result<Option<Receipt>, String> {
    let value: Option<Receipt> = read_record(dir, LAST)?;
    if value.as_ref().is_some_and(|receipt| {
        receipt.schema != SCHEMA
            || !valid_id(&receipt.job_id)
            || receipt.worker_effect != receipt.outcome.worker_effect(receipt.lane)
            || !receipt.outcome.matches_lane(receipt.lane)
            || (receipt.outcome.is_cancellation() && !receipt.cancel_requested)
    }) {
        return Err("Native admission receipt identity is invalid.".into());
    }
    Ok(value)
}

fn write_record<T: Serialize>(dir: &Path, name: &str, value: &T) -> Result<(), String> {
    let mut bytes = serde_json::to_vec(value).map_err(|_| "Cannot encode native admission record.")?;
    bytes.push(b'\n');
    if bytes.len() as u64 > MAX_RECORD {
        return Err("Native admission record exceeds its bound.".into());
    }
    let path = dir.join(name);
    regular_file(&path)?;
    let temporary = dir.join(format!("{name}.partial"));
    if regular_file(&temporary)? {
        // Only a fixed, same-directory staging file may be replaced. The process
        // lock is held by the only admitted request or by cold reconciliation.
        fs::remove_file(&temporary).map_err(|_| "Cannot recover admission staging record.")?;
    }
    let mut file = OpenOptions::new()
        .create_new(true)
        .write(true)
        .open(&temporary)
        .map_err(|_| "Cannot stage native admission record.")?;
    file.write_all(&bytes).map_err(|_| "Cannot write native admission record.")?;
    file.sync_all().map_err(|_| "Cannot flush native admission record.")?;
    drop(file);
    fs::rename(&temporary, path).map_err(|_| "Cannot commit native admission record.")?;
    Ok(())
}

fn clear_active(dir: &Path) -> Result<(), String> {
    fs::remove_file(dir.join(ACTIVE)).map_err(|_| "Could not clear the committed active marker.".into())
}

fn record(dir: &Path, status: &ActiveStatus, outcome: Outcome) -> Result<Receipt, String> {
    let receipt = Receipt {
        schema: SCHEMA.into(),
        job_id: status.job_id.clone(),
        lane: status.lane,
        started_unix_ms: status.started_unix_ms,
        recorded_unix_ms: now_ms()?,
        cancel_requested: status.cancel_requested,
        outcome,
        worker_effect: outcome.worker_effect(status.lane),
    };
    write_record(dir, LAST, &receipt)?;
    Ok(receipt)
}

fn reconcile(dir: &Path) -> Result<Option<Receipt>, String> {
    let old = read_last(dir)?;
    let marker: Option<ActiveStatus> = read_record(dir, ACTIVE)?;
    let Some(marker) = marker else {
        return Ok(old);
    };
    if !valid_id(&marker.job_id) {
        return Err("Invalid interrupted admission marker.".into());
    }
    let result = if let Some(ref old_receipt) = old {
        if old_receipt.job_id == marker.job_id {
            if old_receipt.lane != marker.lane
                || old_receipt.started_unix_ms != marker.started_unix_ms
                || old_receipt.cancel_requested != marker.cancel_requested
            {
                return Err("Interrupted admission marker and receipt disagree.".into());
            }
            old
        } else {
            Some(record(dir, &marker, Outcome::Interrupted)?)
        }
    } else {
        Some(record(dir, &marker, Outcome::Interrupted)?)
    };
    clear_active(dir)?;
    Ok(result)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::AtomicU64;

    const A: &str = "a0000000-0000-4000-8000-000000000000";
    const B: &str = "b0000000-0000-4000-8000-000000000000";
    static TEMP_SEQUENCE: AtomicU64 = AtomicU64::new(0);

    struct Temp(PathBuf);
    impl Temp {
        fn new() -> Self {
            let root = std::env::temp_dir().join(format!(
                "phimada-office-admission-{}-{}-{}",
                std::process::id(),
                now_ms().unwrap(),
                TEMP_SEQUENCE.fetch_add(1, Ordering::Relaxed)
            ));
            fs::create_dir(&root).unwrap();
            Self(root)
        }
    }
    impl Drop for Temp {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }

    #[test]
    fn single_slot_across_lanes_and_independent_guards() {
        let t = Temp::new();
        let a = OfficeAdmission::default();
        let other = OfficeAdmission::default();
        assert!(a.begin(&t.0, Lane::Foundry, "not-an-id").is_err());
        let job = a.begin(&t.0, Lane::Foundry, A).unwrap();
        assert_eq!(job.id(), A);
        assert!(a.begin(&t.0, Lane::Ollama, B).is_err());
        assert!(other.begin(&t.0, Lane::Ollama, B).is_err());
        assert!(a.cancel(&t.0, B).is_err());
        assert!(!job.cancel_requested());
        job.finish(Outcome::Succeeded).unwrap();
        assert!(other.begin(&t.0, Lane::Foundry, A).is_err());
        let receipt = other.begin(&t.0, Lane::Ollama, B).unwrap().finish(Outcome::TimedOut).unwrap();
        assert_eq!(receipt.worker_effect, WorkerEffect::ProviderUnconfirmed);
    }

    #[test]
    fn cancellation_must_target_the_exact_job_and_effect() {
        let t = Temp::new();
        let a = OfficeAdmission::default();
        let child = a.begin(&t.0, Lane::Foundry, A).unwrap();
        assert!(!child.cancel_requested());
        assert!(a.cancel(&t.0, A).unwrap().active.unwrap().cancel_requested);
        assert!(child.cancel_requested());
        let receipt = child.finish(Outcome::CanceledChildStopped).unwrap();
        assert_eq!(receipt.worker_effect, WorkerEffect::ChildStopped);
        assert!(a.cancel(&t.0, A).is_err());

        let provider = a.begin(&t.0, Lane::Ollama, B).unwrap();
        a.cancel(&t.0, B).unwrap();
        let receipt = provider.finish(Outcome::CanceledProviderUnconfirmed).unwrap();
        assert_eq!(receipt.worker_effect, WorkerEffect::ProviderUnconfirmed);
        assert!(receipt.cancel_requested);
    }

    #[test]
    fn successful_response_is_suppressed_when_cancel_won_the_commit_race() {
        let t = Temp::new();
        let a = OfficeAdmission::default();
        for (lane, id, expected, effect) in [
            (Lane::Foundry, A, Outcome::CanceledWorkerDrained, WorkerEffect::ChildExitObserved),
            (Lane::Ollama, B, Outcome::CanceledProviderUnconfirmed, WorkerEffect::ProviderUnconfirmed),
        ] {
            let job = a.begin(&t.0, lane, id).unwrap();
            a.cancel(&t.0, id).unwrap();
            let receipt = job.finish(Outcome::Succeeded).unwrap();
            assert_eq!(receipt.outcome, expected);
            assert_eq!(receipt.worker_effect, effect);
            assert!(receipt.cancel_requested);
        }
    }

    #[test]
    fn interruption_is_recovered_without_claiming_process_state() {
        let t = Temp::new();
        let a = OfficeAdmission::default();
        // Synthesize a marker remaining after process exit. No actual worker launch.
        let abandoned = ActiveStatus {
            job_id: A.into(), lane: Lane::Ollama, started_unix_ms: 20, cancel_requested: true,
        };
        write_record(&t.0, ACTIVE, &abandoned).unwrap();
        let restored = a.status(&t.0).unwrap().last_receipt.unwrap();
        assert_eq!(restored.outcome, Outcome::Interrupted);
        assert_eq!(restored.worker_effect, WorkerEffect::UnknownAfterInterruption);
        assert!(restored.cancel_requested);
        assert_eq!(restored.started_unix_ms, 20);
        assert!(!t.0.join(ACTIVE).exists());
        let again = OfficeAdmission::default().status(&t.0).unwrap().last_receipt.unwrap();
        assert_eq!(again.recorded_unix_ms, restored.recorded_unix_ms);
        assert!(a.begin(&t.0, Lane::Ollama, A).is_err());
        let unused = a.begin(&t.0, Lane::Foundry, B).unwrap();
        drop(unused);
        assert_eq!(a.status(&t.0).unwrap().last_receipt.unwrap().outcome, Outcome::Interrupted);
    }

    #[test]
    fn settled_receipt_survives_a_leftover_marker() {
        let t = Temp::new();
        let marker = ActiveStatus {
            job_id: A.into(), lane: Lane::Foundry, started_unix_ms: 20, cancel_requested: false,
        };
        write_record(&t.0, ACTIVE, &marker).unwrap();
        let expected = record(&t.0, &marker, Outcome::Succeeded).unwrap();
        let observed = OfficeAdmission::default().status(&t.0).unwrap().last_receipt.unwrap();
        assert_eq!(observed.outcome, Outcome::Succeeded);
        assert_eq!(observed.recorded_unix_ms, expected.recorded_unix_ms);
        assert!(!t.0.join(ACTIVE).exists());
    }

    #[test]
    fn damaged_marker_fails_closed_and_is_not_replaced() {
        let t = Temp::new();
        let path = t.0.join(ACTIVE);
        fs::write(&path, b"incomplete marker").unwrap();
        let a = OfficeAdmission::default();
        assert!(a.status(&t.0).is_err());
        assert!(a.begin(&t.0, Lane::Foundry, A).is_err());
        assert_eq!(fs::read(path).unwrap(), b"incomplete marker");
    }
}

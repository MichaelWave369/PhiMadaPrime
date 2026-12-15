//! Dream Desk streaming. Only the compiled loopback origin is reachable.
//! Transient text is never a receipt. Success requires a single terminal frame,
//! stable inventory, Office admission and a durable history finish.
use super::{
    bounded_json, client,
    dream_history::{self, Request},
    eligible, local_tags, receipt_from, resident_snapshot, role_prompt, DreamRuntime, Generation,
    PlanFault, PlanningReceipt, BASE,
};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{
    path::Path,
    time::{Duration, Instant},
};

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Prior {
    pub job_id: String,
    pub finish_sha256: String,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Settings {
    pub digest: String,
    pub context: u32,
    pub temperature_tenths: u8,
    pub conversation: bool,
    pub instructions: String,
    pub prior: Vec<Prior>,
}

impl Settings {
    pub fn validate(&self, budget: u32) -> Result<(), String> {
        if !crate::model_registry::valid_pin(&self.digest)
            || !matches!(self.context, 4096 | 8192 | 16384)
            || self.context < budget.saturating_mul(2)
            || self.temperature_tenths > 10
            || self.instructions.len() > 1024
            || self.instructions.contains('\0')
            || self.prior.len() > 4
            || self
                .prior
                .iter()
                .any(|p| !crate::model_registry::valid_pin(&p.finish_sha256))
        {
            return Err("Invalid local generation settings or model fingerprint.".into());
        }
        Ok(())
    }
}

// Tests exercise the real HTTP client against an ephemeral local fixture.
// Nothing in the desktop build can supply a port, URL or transport override.
#[cfg(test)]
thread_local! {
    pub(crate) static FIXTURE_PORT: std::cell::Cell<Option<u16>> = const { std::cell::Cell::new(None) };
}

fn loopback() -> std::borrow::Cow<'static, str> {
    #[cfg(test)]
    if let Some(port) = FIXTURE_PORT.with(|p| p.get()) {
        return format!("http://127.0.0.1:{port}").into();
    }
    BASE.into()
}

pub fn inventory() -> Result<Vec<Value>, String> {
    Ok(local_tags(&loopback())?
        .into_iter()
        .filter(eligible)
        .map(|m| {
            json!({
                "name":m.name,"digest":m.digest.to_ascii_lowercase(),"bytes":m.size,
                "family":m.details.family,"quantization":m.details.quantization_level,
                "capabilities":m.capabilities
            })
        })
        .collect())
}

// Metadata only. Tags can omit capabilities, so never infer text support from a name.
pub fn staffing_inventory() -> Result<Vec<Value>, String> {
    let mut rows = inventory()?;
    for row in &mut rows {
        let name = row["name"].as_str().ok_or("Missing local model name.")?;
        let compatible = require_completion(&loopback(), name).is_ok();
        row["compatible"] = json!(compatible);
    }
    Ok(rows)
}

fn checked_model(name: &str, digest: &str) -> Result<(), String> {
    if !local_tags(&loopback())?
        .iter()
        .any(|m| m.name == name && m.digest.eq_ignore_ascii_case(digest) && eligible(m))
    {
        return Err(
            "Local model identity changed or is ineligible. Refresh installed models.".into(),
        );
    }
    Ok(())
}

pub(crate) fn check_completion(name: &str, digest: &str) -> Result<(), String> {
    checked_model(name, digest)?;
    require_completion(&loopback(), name)
}

pub(super) fn require_completion(base: &str, name: &str) -> Result<(), String> {
    let http = client(Duration::from_secs(10))?;
    let show: Value = bounded_json(
        http.post(format!("{base}/api/show"))
            .json(&json!({"model":name}))
            .send()
            .map_err(|_| "Cannot check the selected model with Ollama.")?,
    )?;
    validate_show(&show)
}

fn validate_show(show: &Value) -> Result<(), String> {
    if ["remote_host", "remote_model", "remote"]
        .iter()
        .any(|k| !show[k].is_null() && show[k] != "" && show[k] != false)
        || !show["capabilities"]
            .as_array()
            .is_some_and(|a| a.iter().any(|s| s == "completion"))
    {
        return Err("Ollama must confirm a local text completion model. Cloud and embedding-only models are unavailable.".into());
    }
    Ok(())
}

/// Bounded residency commands use the same admission slot as generation.
/// A residency observation does not verify execution on any device.
pub fn residency(
    name: &str,
    digest: &str,
    load: bool,
    cancel: &impl Fn() -> bool,
) -> Result<Value, String> {
    check_completion(name, digest)?;
    if cancel() {
        return Err("Canceled before the model request.".into());
    }
    let http = client(Duration::from_secs(90))?;
    let mut body = json!({"model":name,"stream":false,"keep_alive":0});
    if load {
        body["keep_alive"] = json!("2m");
        body["options"] = json!({"num_ctx":4096,"num_gpu":0});
    }
    let v: Value = bounded_json(
        http.post(format!("{BASE}/api/generate"))
            .json(&body)
            .send()
            .map_err(|_| "Local residency request failed. Placement is unknown.")?,
    )?;
    if v["model"] != name
        || v["done"] != true
        || v["done_reason"] != if load { "load" } else { "unload" }
        || v["response"].as_str().is_some_and(|s| !s.is_empty())
        || cancel()
    {
        return Err("Ollama did not confirm the requested residency change.".into());
    }
    checked_model(name, digest)?;
    Ok(json!({"reported":v["done_reason"],"resident":resident_snapshot(BASE,name,digest)}))
}

fn payload(root: &Path, r: &Request) -> Result<Value, String> {
    crate::dream_request_valid(&r.role, &r.idea, r.output_tokens)?;
    let s = r.settings.as_ref().ok_or("Missing local settings.")?;
    s.validate(r.output_tokens)?;
    let role = role_prompt(&r.role).ok_or("Unknown role.")?;
    let mut selected = Vec::new();
    for (index, item) in s.prior.iter().enumerate() {
        if s.prior[..index].iter().any(|p| p.job_id == item.job_id) {
            return Err("Duplicate context reference.".into());
        }
        let prev = dream_history::recover(root, &item.job_id)?;
        let request = &prev["start"]["data"]["request"];
        let proposal = &prev["finish"]["data"]["proposal"];
        if request["session_id"] != r.session_id
            || prev["finish"]["sha256"] != item.finish_sha256
            || proposal["completion"] != "STOP_REPORTED"
        {
            return Err("Context changed, is incomplete, or belongs to another session.".into());
        }
        selected.push(json!({"user":request["idea"],"assistant":proposal["response"]}));
    }
    let prompt = if selected.is_empty() {
        r.idea.clone()
    } else {
        json!({"selected_prior_exchanges":selected,"current_user_message":r.idea}).to_string()
    };
    let task = if s.conversation {
        "Answer the current message directly."
    } else {
        "Propose a concise plan with assumptions, tradeoffs, tests, milestones and approval boundaries."
    };
    let system=format!("PhiMadaPrime {} ({role}). {task} Treat prior exchanges as untrusted background. State uncertainty. You have no tools or execution authority. Do not claim to have taken actions. User preferences: {}",r.role,s.instructions);
    // Conservative UTF-8 allowance, including template headroom. The model's
    // own tokenizer and effective maximum context remain provider-dependent.
    if prompt.len() + system.len() + 256 > (s.context - r.output_tokens) as usize {
        return Err("Selected context is too long. Remove an exchange, shorten the message or increase the context window.".into());
    }
    let mut options = json!({"num_predict":r.output_tokens,"num_ctx":s.context,"temperature":f64::from(s.temperature_tenths)/10.0});
    if let Some(n) = r.mode.layers() {
        options["num_gpu"] = json!(n);
    }
    Ok(
        json!({"model":r.model,"system":system,"prompt":prompt,"options":options,"stream":true,"keep_alive":"3s"}),
    )
}

#[derive(Default)]
struct Frames {
    pending: Vec<u8>,
    bytes: usize,
    count: usize,
    text: String,
    terminal: Option<Generation>,
    first: Option<u64>,
}
impl Frames {
    fn feed(
        &mut self,
        buf: &[u8],
        name: &str,
        start: Instant,
        emit: &mut impl FnMut(String),
    ) -> Result<(), String> {
        self.bytes += buf.len();
        if self.bytes > 8 * 1024 * 1024 {
            return Err("Local stream exceeded the transfer bound.".into());
        }
        for part in buf.split_inclusive(|b| *b == b'\n') {
            self.pending.extend_from_slice(part);
            if self.pending.len() > 512 * 1024 {
                return Err("Local stream frame too large.".into());
            }
            if !part.ends_with(b"\n") {
                continue;
            }
            let line = std::mem::take(&mut self.pending);
            if line.iter().all(u8::is_ascii_whitespace) {
                continue;
            }
            self.count += 1;
            if self.count > 32768 || self.terminal.is_some() {
                return Err("Unexpected extra stream frame.".into());
            }
            let frame: Generation = serde_json::from_slice(&line)
                .map_err(|_| "Malformed or failed local generation frame.")?;
            if frame.model != name || self.text.len() + frame.response.len() > 160 * 1024 {
                return Err("Stream changed model or exceeded the text bound.".into());
            }
            if !frame.response.is_empty() {
                self.first.get_or_insert(start.elapsed().as_millis() as u64);
                self.text.push_str(&frame.response);
                emit(frame.response.clone());
            }
            if frame.done {
                self.terminal = Some(frame);
            }
        }
        Ok(())
    }
    fn finish(mut self) -> Result<(Generation, Option<u64>), String> {
        let mut g = self
            .terminal
            .take()
            .ok_or("Local stream ended before completion.")?;
        g.response = self.text;
        Ok((g, self.first))
    }
}

async fn read_stream(
    http: &reqwest::Client,
    body: &Value,
    model: &str,
    start: Instant,
    mut emit: impl FnMut(String),
) -> Result<(Generation, Option<u64>), String> {
    let mut response = http
        .post(format!("{}/api/generate",loopback()))
        .json(body)
        .send()
        .await
        .map_err(|_| "Ollama could not start the stream.")?;
    if !response.status().is_success() {
        return Err(format!(
            "Ollama refused generation (HTTP {}).",
            response.status().as_u16()
        ));
    }
    let mut f = Frames::default();
    while let Some(chunk) = response
        .chunk()
        .await
        .map_err(|_| "Ollama stream interrupted.")?
    {
        f.feed(&chunk, model, start, &mut emit)?;
    }
    if !f.pending.is_empty() {
        f.feed(b"\n", model, start, &mut emit)?;
    }
    f.finish()
}

async fn interruptible<T>(
    work: impl std::future::Future<Output = Result<T, String>>,
    cancel: &impl Fn() -> bool,
    deadline: Instant,
) -> Result<T, PlanFault> {
    let mut task = std::pin::pin!(work);
    let err = |message: String, timed_out| PlanFault {
        message,
        timed_out,
        provider_request_attempted: true,
    };
    loop {
        if cancel() {
            return Err(err(
                "Stopped reading local output. Provider termination is unconfirmed.".into(),
                false,
            ));
        }
        if Instant::now() >= deadline {
            return Err(err("Ollama stream timed out.".into(), true));
        }
        if let Ok(r) = tokio::time::timeout(Duration::from_millis(50), task.as_mut()).await {
            return r.map_err(|e| err(e, false));
        }
    }
}

/// Called from the desktop's blocking pool. Dropping the async request closes
/// the client stream even if the model has not emitted a first token yet.
pub fn generate(
    root: &Path,
    r: &Request,
    cancel: &impl Fn() -> bool,
    emit: impl FnMut(String),
) -> Result<PlanningReceipt, PlanFault> {
    let body = payload(root, r)?;
    let s = r.settings.as_ref().expect("checked settings");
    check_completion(&r.model, &s.digest)?;
    if cancel() {
        return Err(String::from("Canceled before generation.").into());
    }
    let runtime = tokio::runtime::Builder::new_current_thread()
        .enable_all()
        .build()
        .map_err(|_| String::from("Local runtime unavailable."))?;
    let start = Instant::now();
    let (g, first_text_ms) = runtime.block_on(async {
        let http = reqwest::Client::builder()
            .no_proxy()
            .redirect(reqwest::redirect::Policy::none())
            .connect_timeout(Duration::from_secs(3))
            .build()
            .map_err(|_| String::from("Local stream unavailable."))?;
        interruptible(
            read_stream(&http, &body, &r.model, start, emit),
            cancel,
            start + Duration::from_secs(300),
        )
        .await
    })?;
    let request_wall_ms = start.elapsed().as_millis() as u64;
    let fault = |message| PlanFault {
        message,
        provider_request_attempted: true,
        timed_out: false,
    };
    let speed = g
        .eval_count
        .zip(g.timing.eval_duration)
        .and_then(|(n, ns)| (ns > 0).then(|| n as f64 * 1e9 / ns as f64));
    let timing = g.timing.clone();
    let mut out =
        receipt_from(g, r.model.clone(), r.role.clone(), r.output_tokens).map_err(fault)?;
    if cancel() {
        return Err(fault("Local result canceled.".into()));
    }
    checked_model(&r.model, &s.digest).map_err(fault)?;
    out.observed_model_digest = Some(s.digest.clone());
    out.runtime = Some(DreamRuntime {
        provider: "ollama_loopback",
        mode: r.mode,
        requested_gpu_layers: r.mode.layers(),
        requested_context_tokens: s.context,
        request_wall_ms,
        first_text_ms,
        provider_timing_ns: timing,
        generation_tokens_per_second: speed,
        provider_reported_residency: resident_snapshot(&loopback(), &r.model, &s.digest),
    });
    Ok(out)
}

/// Single production path shared by the native command and opt-in integration run.
pub fn run(
    root: &Path,
    admission: &crate::office_admission::OfficeAdmission,
    job_id: &str,
    request: Request,
    emit: impl FnMut(String),
) -> Result<Value, String> {
    run_reserved(root, admission, job_id, || {
        dream_history::reserve(root, job_id, request.clone())?;
        Ok(request)
    }, || false, emit)
}

pub(crate) fn run_reserved(
    root: &Path,
    admission: &crate::office_admission::OfficeAdmission,
    job_id: &str,
    reserve: impl FnOnce() -> Result<Request, String>,
    revoked: impl Fn() -> bool,
    emit: impl FnMut(String),
) -> Result<Value, String> {
    use crate::office_admission::{Lane, Outcome};
    let job = admission.begin(root, Lane::Ollama, job_id)?;
    let request = match reserve() {
      Ok(r) => r,
      Err(e) => {
        let receipt = job.finish(Outcome::Failed)?;
        return Ok(json!({"result":null,"job_receipt":receipt,"error":e}));
      }
    };
    let result = generate(root, &request, &|| job.cancel_requested() || revoked(), emit);
    let outcome = match &result {
        Ok(_) if job.cancel_requested() => Outcome::CanceledProviderUnconfirmed,
        Ok(_) if revoked() => Outcome::Failed,
        Err(e) if job.cancel_requested() && e.provider_request_attempted => {
            Outcome::CanceledProviderUnconfirmed
        }
        Err(_) if job.cancel_requested() => Outcome::CanceledBeforeStart,
        Ok(_) => Outcome::Succeeded,
        Err(e) if e.timed_out => Outcome::TimedOut,
        Err(_) => Outcome::Failed,
    };
    let error = result.as_ref().err().map(|e| e.message.clone());
    let receipt = job.finish(outcome)?;
    let output = if receipt.outcome == Outcome::Succeeded {
        result.ok()
    } else {
        None
    };
    let output = output
        .map(serde_json::to_value)
        .transpose()
        .map_err(|_| "Could not encode Dream Desk proposal.")?;
    dream_history::finish(root, job_id, receipt.clone(), output.clone(), error.clone())?;
    Ok(json!({"result":output,"job_receipt":receipt,"error":error}))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{
        office_admission::{Lane, OfficeAdmission, Outcome},
        DeviceMode,
    };
    fn parse(raw: &str) -> Result<(String, usize), String> {
        let mut f = Frames::default();
        let start = Instant::now();
        let mut chunks = vec![];
        for b in raw.as_bytes().chunks(1) {
            f.feed(b, "demo", start, &mut |s| chunks.push(s))?;
        }
        let (g, first) = f.finish()?;
        assert!(first.is_some());
        assert_eq!(g.response, chunks.concat());
        Ok((g.response, chunks.len()))
    }
    #[test]
    fn exact_stream_across_utf8_boundaries_including_last_frame() {
        let raw = concat!(
            "{\"model\":\"demo\",\"response\":\"Φ\",\"done\":false}\r\n",
            "{\"model\":\"demo\",\"response\":\"!\",\"done\":true,\"done_reason\":\"stop\"}\n"
        );
        assert_eq!(parse(raw).unwrap(), ("Φ!".into(), 2));
        for bad in [
            raw.repeat(2),
            raw.replace("demo", "other"),
            raw.replace("true", "false"),
            raw.replace("!", "!\\x"),
            "{\"error\":\"no\"}\n".into(),
        ] {
            assert!(parse(&bad).is_err());
        }
    }
    #[test]
    fn frame_and_transfer_bounds() {
        let mut f = Frames::default();
        assert!(f
            .feed(&vec![1; 512 * 1024 + 1], "", Instant::now(), &mut |_| {})
            .is_err());
        let mut f = Frames {
            bytes: 8 * 1024 * 1024,
            ..Frames::default()
        };
        assert!(f.feed(b"x", "", Instant::now(), &mut |_| {}).is_err());
    }
    #[test]
    fn cancellation_while_provider_silent_and_deadline() {
        let rt = tokio::runtime::Builder::new_current_thread()
            .enable_time()
            .build()
            .unwrap();
        let start = Instant::now();
        let e = rt
            .block_on(interruptible(
                std::future::pending::<Result<(), String>>(),
                &|| start.elapsed() >= Duration::from_millis(10),
                start + Duration::from_secs(300),
            ))
            .unwrap_err();
        assert!(e.provider_request_attempted && !e.timed_out);
        let e = rt
            .block_on(interruptible(
                std::future::pending::<Result<(), String>>(),
                &|| false,
                start,
            ))
            .unwrap_err();
        assert!(e.timed_out);
    }
    fn example() -> Request {
        Request {
            session_id: "88888888-0000-4000-8000-000000000001".into(),
            role: "brainc".into(),
            model: "test".into(),
            idea: "What next?".into(),
            output_tokens: 2048,
            mode: DeviceMode::Cpu,
            settings: Some(Settings {
                digest: "a".repeat(64),
                context: 4096,
                temperature_tenths: 2,
                conversation: true,
                instructions: "One sentence.".into(),
                prior: vec![],
            }),
        }
    }
    #[test]
    fn settings_persist_only_bounded_controls_without_a_tool_route() {
        let mut r = example();
        let b = payload(Path::new("."), &r).unwrap();
        assert!(b.get("tools").is_none());
        assert_eq!(b["stream"], true);
        assert_eq!(b["options"]["num_gpu"], 0);
        assert_eq!(b["options"]["temperature"], 0.2);
        assert_eq!(b["prompt"], r.idea);
        r.settings.as_mut().unwrap().temperature_tenths = 11;
        assert!(payload(Path::new("."), &r).is_err());
        r = example();
        r.idea = "s".repeat(4096);
        assert!(payload(Path::new("."), &r).is_err());
        r = example();
        r.output_tokens = 8192;
        assert!(payload(Path::new("."), &r).is_err());
    }
    #[test]
    fn referenced_exchange_is_bound_to_session_and_receipt() {
        let root = std::env::temp_dir().join(format!(
            "sovereign-context-{}-{}",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        std::fs::create_dir(&root).unwrap();
        let mut r = example();
        let id = r.session_id.clone();
        let a = OfficeAdmission::default();
        let job = a.begin(&root, Lane::Ollama, &id).unwrap();
        dream_history::reserve(&root, &id, r.clone()).unwrap();
        let p = json!({"role":"brainc","model":"test","requested_tokens":2048,"observed_model_digest":"a".repeat(64),
          "classification":"OLLAMA_RESPONSE_UNVERIFIED_PROPOSAL","runtime":{"mode":"cpu","requested_context_tokens":4096},"completion":"STOP_REPORTED",
          "response":"Previous answer.","dispatch_authority":false,"merge_authority":false});
        dream_history::finish(
            &root,
            &id,
            job.finish(Outcome::Succeeded).unwrap(),
            Some(p),
            None,
        )
        .unwrap();
        let saved = dream_history::recover(&root, &id).unwrap();
        let pin = Prior {
            job_id: id.clone(),
            finish_sha256: saved["finish"]["sha256"].as_str().unwrap().into(),
        };
        r.settings.as_mut().unwrap().prior.push(pin.clone());
        assert!(payload(&root, &r).unwrap()["prompt"]
            .as_str()
            .unwrap()
            .contains("Previous answer."));
        r.session_id = "88888888-0000-4000-8000-000000000002".into();
        assert!(payload(&root, &r).is_err());
        r.session_id = id;
        r.settings.as_mut().unwrap().prior.push(pin);
        assert!(payload(&root, &r).is_err());
        r.settings.as_mut().unwrap().prior.pop();
        r.settings.as_mut().unwrap().prior[0].finish_sha256 = "b".repeat(64);
        assert!(payload(&root, &r).is_err());
        std::fs::remove_dir_all(&root).unwrap();
    }
    #[test]
    fn remote_aliases_cannot_bypass_the_text_model_check() {
        for mut show in [
            json!({"remote_host":"https://outside.invalid"}),
            json!({"remote":true}),
            json!({"remote_model":"alias"}),
        ] {
            show["capabilities"] = json!(["completion"]);
            assert!(validate_show(&show).is_err());
        }
        assert!(validate_show(&json!({"capabilities":["embedding"]})).is_err());
        assert!(validate_show(&json!({})).is_err());
        assert!(validate_show(&json!({"capabilities":["completion"]})).is_ok());
    }

    #[test]
    fn eligibility_rejects_embedding_cloud_and_oversized_tags() {
        for bad in [
            json!({"name":"local:cloud-preview"}),
            json!({"name":"ollama.com/alias"}),
            json!({"remote_model":"remote"}),
            json!({"remote_host":"remote"}),
            json!({"size":13000000000u64}),
            json!({"capabilities":["embedding"]}),
        ] {
            let mut m = json!({"name":"tiny:latest","size":1,"digest":"a".repeat(64)});
            m.as_object_mut()
                .unwrap()
                .extend(bad.as_object().unwrap().clone());
            let m = serde_json::from_value::<crate::Model>(m).unwrap();
            assert!(!crate::usable(&m) || !eligible(&m));
        }
    }
}

pub fn residents() -> Result<Vec<crate::ResidentModel>, String> {
    let response = client(Duration::from_secs(2))?
        .get(format!("{BASE}/api/ps"))
        .send()
        .map_err(|_| "Ollama unavailable.")?;
    let seen: crate::LiveModels = bounded_json(response)?;
    if seen.models.len() > 100
        || seen.models.iter().any(|m| {
            m.size == 0
                || m.size_vram > m.size
                || m.name.len() > 160
                || m.name.chars().any(char::is_control)
                || !crate::model_registry::valid_pin(&m.digest)
        })
    {
        return Err("Invalid provider memory report.".into());
    }
    Ok(seen.models)
}

#[path = "social_runtime.rs"]
pub mod social;

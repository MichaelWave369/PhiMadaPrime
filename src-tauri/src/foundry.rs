//! Fixed, bounded, local Foundry sidecar. No shell or caller-supplied paths.
use crate::model_registry::{valid_pin, validate_response, verify_worker};
use serde_json::Value;
use std::{io::{Read, Write}, path::Path, process::{Command, Stdio}, sync::mpsc, thread, time::{Duration, Instant}};

#[derive(Debug)]
pub enum FoundryFault { Refused(String), WorkerExited(String), Timeout, WorkerUnknown, CanceledBeforeStart }

impl FoundryFault {
    pub fn message(&self) -> String {
        match self {
            Self::Refused(s)|Self::WorkerExited(s)=>s.clone(),
            Self::Timeout=>"Foundry deadline exceeded; worker or descendant termination is not confirmed.".into(),
            Self::WorkerUnknown=>"Foundry worker observation failed; termination attempted.".into(),
            Self::CanceledBeforeStart=>"Canceled before starting the Foundry worker.".into(),
        }
    }
}

pub fn run(worker:&Path, request:String) -> Result<Value,String> {
    run_control(worker,request,&|| false).map_err(|e|e.message())
}

pub fn run_control(worker:&Path, request:String, cancel:&impl Fn()->bool) -> Result<Value,FoundryFault> {
    use FoundryFault::*;
    let refuse = |msg:&str| Refused(msg.into());
    if request.len() > 16_384 { return Err(refuse("Foundry request exceeds limit.")); }
    let parsed: Value = serde_json::from_str(&request).map_err(|_| refuse("Invalid request JSON."))?;
    let operation = parsed.get("operation").and_then(Value::as_str);
    if !matches!(operation, Some("catalog" | "infer")) { return Err(refuse("Unsupported Foundry operation.")); }
    let worker_pin = option_env!("PHIMA_FOUNDRY_WORKER_SHA256");
    let engine_pin = option_env!("PHIMA_FOUNDRY_NATIVE_SHA256");
    if !engine_pin.is_some_and(valid_pin) { return Err(refuse("Missing build-pinned Foundry evaluator identity.")); }
    verify_worker(worker, worker_pin).map_err(Refused)?;
    if cancel() { return Err(CanceledBeforeStart); }
    let mut command = Command::new(worker);
    command.env_remove("PHIMADA_PHIVITAL_TOKEN").env_remove("PHIMADA_MONDAY_PAIR_TOKEN");
    command.stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::null());
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        command.creation_flags(0x08000000);
    }
    let mut child = command.spawn().map_err(|_| refuse("Could not start bundled Foundry worker."))?;
    let mut stdin = child.stdin.take().expect("piped stdin");
    let stdout = child.stdout.take().expect("piped stdout");
    let (input_tx,input_rx) = mpsc::sync_channel(1);
    thread::spawn(move || {
        let result = stdin.write_all(request.as_bytes());
        drop(stdin);
        let _=input_tx.send(result);
    });
    let (output_tx,output_rx) = mpsc::sync_channel(1);
    thread::spawn(move || {
        let mut bytes = Vec::new();
        let result = stdout.take(1_000_001).read_to_end(&mut bytes).map(|_| bytes);
        let _=output_tx.send(result);
    });
    let deadline = Instant::now()+Duration::from_secs(45);
    // Once started, drain the fixed worker on user cancellation. Observing this process
    // exit is not a claim that its subprocesses were actively stopped or rolled back.
    let status = loop {
        match child.try_wait() {
            Ok(Some(status))=>break status,
            Ok(None) if Instant::now()<deadline=>thread::sleep(Duration::from_millis(25)),
            other=>{
                let _=child.kill();
                let until=Instant::now()+Duration::from_millis(250);
                while Instant::now()<until {
                    if child.try_wait().is_ok_and(|v|v.is_some()) {break;}
                    thread::sleep(Duration::from_millis(10));
                }
                return Err(if other.is_err() {WorkerUnknown} else {Timeout});
            }
        }
    };
    let worker_error = |message:&str| WorkerExited(message.into());
    let remaining = || deadline.saturating_duration_since(Instant::now());
    let delivered=input_rx.recv_timeout(remaining()).map_err(|_|Timeout)?;
    delivered.map_err(|_|worker_error("Foundry input failed."))?;
    let output=output_rx.recv_timeout(remaining()).map_err(|_|Timeout)?
        .map_err(|_|worker_error("Foundry output failed."))?;
    if Instant::now()>deadline {return Err(Timeout);}
    if !status.success() || output.len() > 1_000_000 {
        return Err(worker_error("Foundry refused the request or checkpoint."));
    }
    let result: Value = serde_json::from_slice(&output).map_err(|_|worker_error("Invalid Foundry response."))?;
    validate_response(&parsed, result, engine_pin, worker_pin).map_err(WorkerExited)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    #[ignore = "requires the fingerprinted Windows packaged worker; run explicitly in Windows CI"]
    fn packaged_registry_round_trip() {
        let worker = Path::new(env!("CARGO_MANIFEST_DIR")).join("foundry-worker.exe");
        let stopped = run_control(&worker, json!({"operation":"catalog"}).to_string(), &||true);
        assert!(matches!(stopped,Err(FoundryFault::CanceledBeforeStart)));
        let catalog = run(&worker, json!({"operation":"catalog"}).to_string()).unwrap();
        assert_eq!(catalog["registry"]["inference_status"], "not_run_by_catalog");
        for model in catalog["models"].as_array().unwrap() {
            let receipt = run(&worker, json!({
                "operation":"infer", "specialist":model["id"], "brief":model["example"]
            }).to_string()).unwrap();
            assert_eq!(receipt["proposal"]["checkpoint_sha256"], model["manifest"]["checkpoint_sha256"]);
            assert_eq!(receipt["runtime_evidence"]["native_sha256"], catalog["registry"]["native_sha256"]);
            assert_eq!(receipt["runtime_evidence"]["worker_sha256"], catalog["registry"]["worker_sha256"]);
            assert_eq!(receipt["dispatch_authority"], false);
        }
        assert!(run(&worker, json!({"operation":"execute"}).to_string()).is_err());
    }
}

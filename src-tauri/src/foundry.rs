//! Fixed, bounded, local Foundry sidecar. No shell or caller-supplied paths.
use crate::model_registry::{valid_pin, validate_response, verify_worker};
use serde_json::Value;
use std::{io::{Read, Write}, path::Path, process::{Command, Stdio}, thread, time::{Duration, Instant}};

pub fn run(worker: &Path, request: String) -> Result<Value, String> {
    if request.len() > 16_384 { return Err("Foundry request exceeds limit.".into()); }
    let parsed: Value = serde_json::from_str(&request).map_err(|_| "Invalid request JSON.")?;
    let operation = parsed.get("operation").and_then(Value::as_str);
    if !matches!(operation, Some("catalog" | "infer")) { return Err("Unsupported Foundry operation.".into()); }
    let worker_pin = option_env!("PHIMA_FOUNDRY_WORKER_SHA256");
    let engine_pin = option_env!("PHIMA_FOUNDRY_NATIVE_SHA256");
    if !engine_pin.is_some_and(valid_pin) { return Err("Missing build-pinned Foundry evaluator identity.".into()); }
    verify_worker(worker, worker_pin)?;
    let mut command = Command::new(worker);
    command.stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::null());
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        command.creation_flags(0x08000000);
    }
    let mut child = command.spawn().map_err(|_| "Could not start bundled Foundry worker.")?;
    let mut stdin = child.stdin.take().expect("piped stdin");
    let stdout = child.stdout.take().expect("piped stdout");
    let writer = thread::spawn(move || stdin.write_all(request.as_bytes()));
    let reader = thread::spawn(move || {
        let mut bytes = Vec::new();
        stdout.take(1_000_001).read_to_end(&mut bytes).map(|_| bytes)
    });
    let start = Instant::now();
    let status = loop {
        match child.try_wait() {
            Ok(Some(status)) => break status,
            Ok(None) if start.elapsed() < Duration::from_secs(45) => thread::sleep(Duration::from_millis(25)),
            _ => {
                let _ = child.kill();
                let _ = child.wait();
                return Err("Foundry worker timed out or failed.".into());
            }
        }
    };
    writer.join().map_err(|_| "Foundry input failed.")?.map_err(|_| "Foundry input failed.")?;
    let output = reader.join().map_err(|_| "Foundry output failed.")?.map_err(|_| "Foundry output failed.")?;
    if !status.success() || output.len() > 1_000_000 {
        return Err("Foundry rejected the request or checkpoint. Check the structured brief.".into());
    }
    let result: Value = serde_json::from_slice(&output).map_err(|_| "Invalid Foundry response.")?;
    validate_response(&parsed, result, engine_pin, worker_pin)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    #[ignore = "requires the fingerprinted Windows packaged worker; run explicitly in Windows CI"]
    fn packaged_registry_round_trip() {
        let worker = Path::new(env!("CARGO_MANIFEST_DIR")).join("foundry-worker.exe");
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

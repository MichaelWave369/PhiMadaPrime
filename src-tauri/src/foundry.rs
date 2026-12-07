//! Fixed, bounded, local Foundry sidecar. No shell or caller-supplied paths.
use serde_json::Value;
use std::{io::{Read, Write}, path::Path, process::{Command, Stdio}, thread, time::{Duration, Instant}};

pub fn run(worker: &Path, request: String) -> Result<Value, String> {
    if request.len() > 16_384 { return Err("Foundry request exceeds limit.".into()); }
    let parsed: Value = serde_json::from_str(&request).map_err(|_| "Invalid request JSON.")?;
    let operation = parsed.get("operation").and_then(Value::as_str);
    if !matches!(operation, Some("catalog" | "infer")) { return Err("Unsupported Foundry operation.".into()); }
    if !worker.is_file() { return Err("Bundled Foundry worker missing. Use the matching installer or portable folder.".into()); }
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
    if result.get("authority").and_then(Value::as_str) != Some("none")
        || result.get("source_sha").and_then(Value::as_str) != Some("cd5c5f5c406e5788b8ad9fa34ab20aeaab4353bd") {
        return Err("Unexpected Foundry response identity or authority.".into());
    }
    if operation == Some("infer") && (result.get("dispatch_authority") != Some(&Value::Bool(false))
        || result.get("merge_authority") != Some(&Value::Bool(false))
        || result.get("structurally_valid") != Some(&Value::Bool(true))
        || result.pointer("/proposal/authority").and_then(Value::as_str) != Some("none")
        || result.pointer("/proposal/specialist") != parsed.get("specialist")) {
        return Err("Unexpected Foundry proposal.".into());
    }
    Ok(result)
}

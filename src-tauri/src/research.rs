//! Two trials on the bundled example only. Plans cannot select paths or provide training data.
use crate::{
    foundry::{self, FoundryFault},
    model_registry::valid_pin,
    office_admission::{Lane, OfficeAdmission, Outcome},
    office_monday::sha,
    working_office::WorkingOffice,
};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{path::Path, time::Instant};

#[derive(Serialize, Deserialize, Debug, Clone)]
#[serde(deny_unknown_fields)]
pub struct Plan {
    pub desk: u8,
    pub specialist: String,
    pub checkpoint: String,
    pub engine: String,
    pub worker: String,
}
impl Plan {
    pub fn validate(&self) -> Result<(), String> {
        let pins: Value =
            serde_json::from_str(include_str!("foundry-expected-manifests.json")).unwrap();
        if !(1..=12).contains(&self.desk)
            || !valid_pin(&self.checkpoint)
            || !valid_pin(&self.engine)
            || !valid_pin(&self.worker)
            || pins
                .get(&self.specialist)
                .and_then(|p| p["checkpoint_sha256"].as_str())
                != Some(&self.checkpoint)
        {
            return Err("Unknown specialist, desk or fingerprint.".into());
        }
        Ok(())
    }
}

fn hash(value: &Value) -> String {
    sha(&serde_json::to_vec(value).expect("JSON value"))
}
fn pair(
    plan: &Plan,
    stop: &impl Fn() -> bool,
    mut call: impl FnMut(Value) -> Result<Value, FoundryFault>,
) -> Result<Value, FoundryFault> {
    use FoundryFault::*;
    if stop() {
        return Err(CanceledBeforeStart);
    }
    let catalog = call(json!({"operation":"catalog"}))?;
    let model = catalog["models"]
        .as_array()
        .and_then(|rows| rows.iter().find(|m| m["id"] == plan.specialist))
        .ok_or_else(|| Refused("Missing specialist.".into()))?;
    if catalog["registry"]["native_sha256"] != plan.engine
        || catalog["registry"]["worker_sha256"] != plan.worker
        || model["manifest"]["checkpoint_sha256"] != plan.checkpoint
        || !model["example"].is_object()
    {
        return Err(Refused(
            "Identity changed. Review the catalog again.".into(),
        ));
    }
    let request =
        json!({"operation":"infer","specialist":plan.specialist,"brief":model["example"]});
    let mut trials = Vec::new();
    for _ in 0..2 {
        if stop() {
            return Err(WorkerExited("Stopped before next trial.".into()));
        }
        let start = Instant::now();
        let result = call(request.clone())?;
        let micros = start.elapsed().as_micros() as u64;
        // run_control has already verified schema, structural validity, pin and authority.
        if result["runtime_evidence"]["worker_sha256"] != plan.worker
            || result["native_sha256"] != plan.engine
            || result["proposal"]["checkpoint_sha256"] != plan.checkpoint
            || result["proposal"]["specialist"] != plan.specialist
            || !result["proposal"]["artifact"].is_object()
            || result["authority"] != "none"
            || result["dispatch_authority"] != false
            || result["merge_authority"] != false
        {
            return Err(WorkerExited("Trial identity or authority mismatch.".into()));
        }
        trials.push(
            json!({"elapsed_us":micros,"artifact_sha256":hash(&result["proposal"]["artifact"]),
            "metrics":result["metrics"]}),
        );
    }
    Ok(
        json!({"schema":"phimada.research.pair.v1","plan":plan,"example_sha256":hash(&model["example"]),
        "trials":trials,"matched":trials[0]["artifact_sha256"]==trials[1]["artifact_sha256"],
        "authority":"none","backend":"rust-cpu"}),
    )
}

pub fn run(
    root: &Path,
    worker: &Path,
    office: &WorkingOffice,
    epoch: u64,
    admission: &OfficeAdmission,
    id: &str,
    plan: Plan,
) -> Result<Value, String> {
    plan.validate()?;
    let enabled = || office.working_epoch().ok() == Some(epoch);
    if !enabled() {
        return Err("Working Office changed. Review again.".into());
    }
    let job = admission.begin(root, Lane::Foundry, id)?;
    let stop = || job.cancel_requested() || !enabled();
    let result = pair(&plan, &stop, |request| {
        foundry::run_control(worker, request.to_string(), &stop)
    });
    use FoundryFault::*;
    let outcome = match &result {
        Err(Timeout | WorkerUnknown) if job.cancel_requested() => {
            Outcome::CanceledWorkerUnconfirmed
        }
        Err(CanceledBeforeStart) if job.cancel_requested() => Outcome::CanceledBeforeStart,
        _ if job.cancel_requested() => Outcome::CanceledWorkerDrained,
        Err(Timeout) => Outcome::TimedOut,
        Ok(_) if enabled() => Outcome::Succeeded,
        _ => Outcome::Failed,
    };
    let receipt = job.finish(outcome)?;
    let error = result.as_ref().err().map(|e| e.message());
    let output = if receipt.outcome == Outcome::Succeeded && enabled() {
        result.ok()
    } else {
        None
    };
    Ok(json!({"job_receipt":receipt,"result":output,"error":error}))
}

#[cfg(test)]
mod tests {
    use super::*;
    fn plan() -> Plan {
        let pins: Value =
            serde_json::from_str(include_str!("foundry-expected-manifests.json")).unwrap();
        Plan {
            desk: 1,
            specialist: "scientist".into(),
            checkpoint: pins["scientist"]["checkpoint_sha256"]
                .as_str()
                .unwrap()
                .into(),
            engine: "a".repeat(64),
            worker: "b".repeat(64),
        }
    }
    fn fixture(p: &Plan, req: Value, x: u8) -> Value {
        if req["operation"] == "catalog" {
            return json!({"registry":{"native_sha256":p.engine,"worker_sha256":p.worker},
            "models":[{"id":p.specialist,"manifest":{"checkpoint_sha256":p.checkpoint},"example":{"n":1}}]});
        }
        assert_eq!(
            req,
            json!({"operation":"infer","specialist":"scientist","brief":{"n":1}})
        );
        json!({"authority":"none","native_sha256":p.engine,"runtime_evidence":{"worker_sha256":p.worker},
            "dispatch_authority":false,"merge_authority":false,
            "proposal":{"specialist":p.specialist,"checkpoint_sha256":p.checkpoint,"artifact":{"x":x}}})
    }
    #[test]
    fn limits() {
        let mut p = plan();
        p.validate().unwrap();
        let mut raw = json!(p);
        raw["brief"] = json!("untrusted");
        assert!(serde_json::from_value::<Plan>(raw).is_err());
        p.desk = 13;
        assert!(p.validate().is_err());
        p.desk = 1;
        p.checkpoint = "f".repeat(64);
        assert!(p.validate().is_err());
    }
    #[test]
    fn compare_and_stop() {
        let p = plan();
        let calls = std::cell::Cell::new(0);
        let out = pair(&p, &|| false, |r| {
            calls.set(calls.get() + 1);
            Ok(fixture(&p, r, calls.get()))
        })
        .unwrap();
        assert_eq!(calls.get(), 3);
        assert_eq!(out["matched"], false);
        calls.set(0);
        assert!(pair(&p, &|| calls.get() >= 2, |r| {
            calls.set(calls.get() + 1);
            Ok(fixture(&p, r, 1))
        })
        .is_err());
        assert_eq!(calls.get(), 2);
        assert!(pair(&p, &|| false, |r| {
            let mut v = fixture(&p, r, 1);
            v["merge_authority"] = json!(true);
            Ok(v)
        })
        .is_err());
    }
    #[test]
    #[ignore = "requires the build-pinned packaged worker"]
    fn packaged_registry_round_trip_research() {
        let worker = Path::new(env!("CARGO_MANIFEST_DIR")).join("foundry-worker.exe");
        let mut p = plan();
        p.engine = option_env!("PHIMA_FOUNDRY_NATIVE_SHA256").unwrap().into();
        p.worker = option_env!("PHIMA_FOUNDRY_WORKER_SHA256").unwrap().into();
        let out = pair(&p, &|| false, |req| {
            foundry::run_control(&worker, req.to_string(), &|| false)
        })
        .unwrap();
        assert_eq!(out["matched"], true);
    }
}

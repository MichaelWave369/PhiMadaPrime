//! Private native registry for the original Foundry. Not a dispatch or approval surface.
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::{fs::File, io::{Read, Write}, path::Path};

pub const SOURCE: &str = "cd5c5f5c406e5788b8ad9fa34ab20aeaab4353bd";
const ARCHIVE: &str = "1cd1084941b8d01743b0f3e592ba634e0e6cd1110bbba8f8b958af17f65a1cf9";
const MANIFESTS: &str = include_str!("foundry-expected-manifests.json");
const VALIDATION_ERROR: &str = "Foundry registry identity, scope, or authority mismatch.";

pub fn verify_worker(path: &Path, expected: Option<&str>) -> Result<(), String> {
    let expected = expected.filter(|pin| valid_pin(pin)).ok_or("Missing build-pinned Foundry worker identity.")?;
    let file = File::open(path).map_err(|_| "Bundled Foundry worker missing. Use the matching installer or portable folder.")?;
    let limit: u64 = 128 * 1024 * 1024;
    let mut digest = Sha256::new();
    // Stream bytes rather than loading the sidecar into memory.
    let size = std::io::copy(&mut file.take(limit + 1), &mut HashWriter(&mut digest))
        .map_err(|_| "Could not fingerprint bundled Foundry worker.")?;
    if size == 0 || size > limit || hex(&digest.finalize()) != expected {
        return Err("Bundled Foundry worker fingerprint mismatch.".into());
    }
    Ok(())
}

struct HashWriter<'a>(&'a mut Sha256);
impl Write for HashWriter<'_> {
    fn write(&mut self, buf: &[u8]) -> std::io::Result<usize> {
        self.0.update(buf);
        Ok(buf.len())
    }
    fn flush(&mut self) -> std::io::Result<()> { Ok(()) }
}

fn hex(bytes: &[u8]) -> String {
    const HEX: &[u8; 16] = b"0123456789abcdef";
    bytes.iter().flat_map(|&b| [HEX[usize::from(b >> 4)] as char, HEX[usize::from(b & 15)] as char]).collect()
}

pub(crate) fn valid_pin(pin: &str) -> bool {
    pin.len() == 64 && pin.bytes().all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b))
}

pub fn validate_response(
    request: &Value, mut result: Value, engine_pin: Option<&str>, worker_pin: Option<&str>,
) -> Result<Value, String> {
    let (engine_pin, worker_pin) = engine_pin.zip(worker_pin)
        .filter(|(engine, worker)| valid_pin(engine) && valid_pin(worker))
        .ok_or("Missing build-pinned Foundry runtime identity.")?;
    if result["authority"] != "none" || result["source_sha"] != SOURCE ||
        result["backend"] != "rust-cpu" || result["native_sha256"] != engine_pin {
        return Err(VALIDATION_ERROR.into());
    }
    let expected: Value = serde_json::from_str(MANIFESTS).expect("pinned registry is valid JSON");
    let expected = expected.as_object().expect("pinned registry is an object");
    match request["operation"].as_str() {
        Some("catalog") => {
            let models = result["models"].as_array().ok_or(VALIDATION_ERROR)?;
            if models.len() != expected.len() {
                return Err(VALIDATION_ERROR.into());
            }
            let mut seen = std::collections::BTreeSet::new();
            for model in models {
                let id = model["id"].as_str().ok_or(VALIDATION_ERROR)?;
                if !seen.insert(id) || expected.get(id) != model.get("manifest")
                    || !model["example"].is_object() || !model["reference_evaluation"].is_object() {
                    return Err(VALIDATION_ERROR.into());
                }
            }
            // Keep the portable registry separate from demonstration examples and archived scores.
            result["registry"] = json!({
                "schema": "phimada.foundry.registry.v1", "source_sha": SOURCE,
                "reference_archive_sha256": ARCHIVE, "worker_sha256": worker_pin,
                "native_sha256": engine_pin, "backend": "rust-cpu",
                "checkpoint_status": "verified_by_bundled_worker",
                "evaluation_status": "archived_not_reexecuted",
                "inference_status": "not_run_by_catalog",
                "authority": "none", "models": expected
            });
        }
        Some("infer") => {
            let id = request["specialist"].as_str().ok_or(VALIDATION_ERROR)?;
            let manifest = expected.get(id).ok_or(VALIDATION_ERROR)?;
            if result["schema"] != "phimada.foundry.review.v1"
                || result["structurally_valid"] != true
                || result["dispatch_authority"] != false || result["merge_authority"] != false
                || result["proposal"]["specialist"] != id
                || result["proposal"]["state"] != "PROPOSED"
                || result["proposal"]["authority"] != "none"
                || result["proposal"]["schema"] != "phibot.foundry.proposal.v1"
                || result["proposal"]["model_version"] != manifest["version"]
                || result["proposal"]["checkpoint_sha256"] != manifest["checkpoint_sha256"]
                || result["proposal"]["artifact"]["schema"] != manifest["artifact_schema"]
            {
                return Err(VALIDATION_ERROR.into());
            }
            result["runtime_evidence"] = json!({
                "schema": "phimada.foundry.runtime.v1",
                "worker_sha256": worker_pin, "native_sha256": engine_pin,
                "reference_archive_sha256": ARCHIVE
            });
        }
        _ => return Err(VALIDATION_ERROR.into()),
    }
    Ok(result)
}

#[cfg(test)]
mod tests {
    use super::*;
    const ENGINE: &str = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
    const WORKER: &str = "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb";

    fn sample() -> Value {
        let expected: Value = serde_json::from_str(MANIFESTS).unwrap();
        json!({"authority":"none","source_sha":SOURCE,"backend":"rust-cpu","native_sha256":ENGINE,
            "models": expected.as_object().unwrap().iter().map(|(id, manifest)| json!({
                "id": id, "manifest": manifest, "example": {}, "reference_evaluation": {}
            })).collect::<Vec<_>>()})
    }

    #[test]
    fn repository_catalog_is_deterministic_and_not_execution() {
        let r = json!({"operation":"catalog"});
        let a = validate_response(&r, sample(), Some(ENGINE), Some(WORKER)).unwrap();
        assert_eq!(a, validate_response(&r, sample(), Some(ENGINE), Some(WORKER)).unwrap());
        assert_eq!(a["registry"]["inference_status"], "not_run_by_catalog");
        assert_eq!(a["registry"]["models"].as_object().unwrap().len(), 9);
        assert_eq!(a["registry"]["authority"], "none");
        assert_eq!(a["registry"]["worker_sha256"], WORKER);
    }

    #[test]
    fn registry_refuses_missing_pins_duplicate_ids_source_and_metadata_mutations() {
        let r = json!({"operation":"catalog"});
        assert!(validate_response(&r, sample(), None, Some(WORKER)).is_err());
        for (path, mutation) in [
            ("/models/1", sample()["models"][0].clone()),
            ("/models/0/manifest/parameters", json!(1)),
            ("/models/0/manifest/dataset_sha256", json!(WORKER)),
            ("/models/0/manifest/checkpoint_sha256", json!(WORKER)),
            ("/source_sha", json!("unknown")),
            ("/native_sha256", json!(WORKER)),
            ("/backend", json!("numpy-cpu")),
            ("/authority", json!("merge")),
        ] {
            let mut changed = sample();
            *changed.pointer_mut(path).unwrap() = mutation;
            assert!(validate_response(&r, changed, Some(ENGINE), Some(WORKER)).is_err(), "{path}");
        }
    }

    #[test]
    fn receipt_is_bound_to_the_selected_checkpoint_without_authority() {
        let r = json!({"operation":"infer","specialist":"designer"});
        let expected = sample()["models"].as_array().unwrap().iter()
            .find(|m| m["id"] == "designer").unwrap()["manifest"].clone();
        let reply = json!({
            "schema":"phimada.foundry.review.v1","source_sha":SOURCE,"backend":"rust-cpu",
            "native_sha256":ENGINE,"authority":"none","structurally_valid":true,
            "dispatch_authority":false,"merge_authority":false,
            "proposal":{"schema":"phibot.foundry.proposal.v1","model_version":expected["version"],
                "state":"PROPOSED","authority":"none","specialist":"designer",
                "checkpoint_sha256":expected["checkpoint_sha256"], "artifact":{"schema":expected["artifact_schema"]}}
        });
        let result = validate_response(&r, reply.clone(), Some(ENGINE), Some(WORKER)).unwrap();
        assert_eq!(result["runtime_evidence"]["worker_sha256"], WORKER);
        for (path,value) in [("/dispatch_authority",json!(true)),("/proposal/state",json!("VERIFIED")),
            ("/proposal/checkpoint_sha256",json!(WORKER)),("/proposal/specialist",json!("architect")),
            ("/proposal/artifact/schema",json!("unknown"))] {
            let mut changed = reply.clone();
            *changed.pointer_mut(path).unwrap() = value;
            assert!(validate_response(&r, changed, Some(ENGINE), Some(WORKER)).is_err(), "{path}");
        }
    }

    #[test]
    fn worker_fingerprint_is_rechecked_after_change() {
        let dir = std::env::temp_dir().join(format!("phimada-foundry-test-{}", std::process::id()));
        std::fs::create_dir(&dir).unwrap();
        let binary = dir.join("worker");
        let pin = hex(&Sha256::digest(b"test-only"));
        assert!(verify_worker(&binary, Some(&pin)).is_err());
        std::fs::write(&binary, b"test-only").unwrap();
        assert!(verify_worker(&binary, Some(&pin)).is_ok());
        assert!(verify_worker(&binary, None).is_err());
        std::fs::write(&binary, b"test-tampered").unwrap();
        assert!(verify_worker(&binary, Some(&pin)).is_err());
        std::fs::remove_file(binary).unwrap();
        std::fs::remove_dir(dir).unwrap();
    }
}

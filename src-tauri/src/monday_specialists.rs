//! Monday output is untrusted data. This module neither launches workers nor grants authority.
use serde::{
    de::{self, MapAccess, SeqAccess, Visitor},
    Deserialize, Deserializer, Serialize,
};
use serde_json::{json, Map, Value};
use sha2::{Digest, Sha256};
use std::{collections::BTreeMap, fmt};

const MANIFESTS: &str = include_str!("foundry-expected-manifests.json");
const CANDIDATE_LIMIT: usize = 8192;
const DISCOVERY_CLASS: &str = "PINNED_MANIFEST_NOT_RUNTIME_PROOF";
const CANDIDATE_CLASS: &str = "UNTRUSTED_PROPOSAL_REQUIRES_HUMAN_REVIEW";

#[derive(Debug, Serialize)]
pub struct Specialist {
    pub specialist: String,
    pub intent_schema: String,
    pub artifact_schema: String,
    pub checkpoint_sha256: String,
    pub model_version: String,
    pub brief_fields: Vec<String>,
    pub source_sha: &'static str,
    pub classification: &'static str,
    pub authority: &'static str,
}

#[derive(Deserialize)]
struct Manifest {
    specialist: String,
    #[serde(default)]
    intent_schema: Option<String>,
    artifact_schema: String,
    checkpoint_sha256: String,
    version: String,
    authority: String,
}

fn brief_keys(specialist: &str) -> Option<&'static str> {
    // Shape preflight only. The original adapter owns all value/range/domain rules.
    Some(match specialist {
        "animator" => "schema start end duration_ms easing bend squash",
        "architect" => "schema width_m depth_m demand daylight entry",
        "composer" => "schema root tempo mode energy contour swing",
        "designer" => "schema objective width height margin gap contrast hue warmth balance seed",
        "developer" => "schema examples",
        "engineer" => "schema cutoff_hz max_resistance_ohm impedance_preference",
        "orchestrator" => "schema workers tasks",
        "scientist" => "schema frequency_hz decay_seconds noise_sd minimum_effect max_points",
        "sculptor" => "schema height radius belly taper fluting",
        _ => return None,
    })
}

pub fn discover() -> Result<Vec<Specialist>, String> {
    let manifests: BTreeMap<String, Manifest> =
        serde_json::from_str(MANIFESTS).map_err(|_| "Invalid pinned Foundry manifests.")?;
    if manifests.len() != 9 {
        return Err("The pinned Foundry discovery set is incomplete.".into());
    }
    manifests
        .into_iter()
        .map(|(id, manifest)| {
            if brief_keys(&id).is_none()
                || manifest.specialist != id
                || manifest.authority != "none"
                || !crate::model_registry::valid_pin(&manifest.checkpoint_sha256)
            {
                return Err("Invalid pinned specialist identity.".into());
            }
            let intent_schema = match (id.as_str(), manifest.intent_schema) {
                // The audited Designer manifest predates the explicit intent_schema field.
                ("designer", None) => "phidesign.brief.v1".into(),
                (_, Some(schema)) => schema,
                _ => return Err("Missing pinned Foundry intent schema.".into()),
            };
            let fields=brief_keys(&id).ok_or("Missing original specialist shape.")?
                .split_whitespace().map(str::to_owned).collect();
            Ok(Specialist {
                specialist: id,
                intent_schema,
                artifact_schema: manifest.artifact_schema,
                checkpoint_sha256: manifest.checkpoint_sha256,
                model_version: manifest.version,
                brief_fields:fields,
                source_sha: crate::model_registry::SOURCE,
                classification: DISCOVERY_CLASS,
                authority: "none",
            })
        })
        .collect()
}

#[derive(Debug, Serialize)]
pub struct Candidate {
    id: String,
    specialist: String,
    brief: Value,
    intent_schema: String,
    artifact_schema: String,
    checkpoint_sha256: String,
    model_version: String,
    classification: &'static str,
    authority: &'static str,
}

impl Candidate {
    pub fn id(&self) -> &str {
        &self.id
    }

    pub fn specialist(&self) -> &str {
        &self.specialist
    }

    pub fn brief(&self) -> &Value {
        &self.brief
    }

    /// This is not an authenticator. Call only from the explicit human approval
    /// route, after taking the pending, server-owned Candidate out of app state.
    /// Failed approval also consumes this value. IDs are integrity bindings only.
    pub fn approve(self, expected_id: &str) -> Result<ApprovedCandidate, String> {
        if self.id != expected_id {
            return Err("Specialist approval does not match the pending proposal bytes.".into());
        }
        Ok(ApprovedCandidate(self))
    }
}

#[derive(Debug)]
pub struct ApprovedCandidate(Candidate);

#[derive(Debug, Serialize)]
pub struct SpecialistReceipt {
    pub schema: &'static str,
    pub candidate_id: String,
    pub specialist: String,
    pub proposal: Value,
    pub runtime_evidence: Value,
    pub classification: &'static str,
    pub authority: &'static str,
    pub dispatch_authority: bool,
    pub merge_authority: bool,
}

impl ApprovedCandidate {
    pub fn foundry_request(&self) -> String {
        json!({
            "operation": "infer",
            "specialist": &self.0.specialist,
            "brief": &self.0.brief,
        })
        .to_string()
    }

    /// Accept only the existing trusted Rust bridge's successful return value;
    /// it must never be a command argument or an LLM-generated receipt.
    pub fn validate_receipt(self, response: Value) -> Result<SpecialistReceipt, String> {
        let c = self.0;
        let proposal = &response["proposal"];
        let runtime = &response["runtime_evidence"];
        let engine = response["native_sha256"].as_str().unwrap_or("");
        let pin_at = |v: &Value| v.as_str().is_some_and(crate::model_registry::valid_pin);
        if response["schema"] != "phimada.foundry.review.v1"
            || response["authority"] != "none"
            || response["source_sha"] != crate::model_registry::SOURCE
            || response["backend"] != "rust-cpu"
            || response["structurally_valid"] != true
            || response["dispatch_authority"] != false
            || response["merge_authority"] != false
            || response["brief"] != c.brief
            || proposal["schema"] != "phibot.foundry.proposal.v1"
            || proposal["state"] != "PROPOSED"
            || proposal["authority"] != "none"
            || proposal["specialist"] != c.specialist
            || proposal["model_version"] != c.model_version
            || proposal["checkpoint_sha256"] != c.checkpoint_sha256
            || proposal["artifact"]["schema"] != c.artifact_schema
            || !pin_at(&proposal["input_sha256"])
            || !pin_at(&proposal["artifact_sha256"])
            || runtime["schema"] != "phimada.foundry.runtime.v1"
            || runtime["native_sha256"] != engine
            || !pin_at(&runtime["native_sha256"])
            || !pin_at(&runtime["worker_sha256"])
            || !pin_at(&runtime["reference_archive_sha256"])
        {
            return Err("Foundry receipt is not bound to the approved specialist proposal.".into());
        }
        // No generated files/exports, provider text, or arbitrary extra sidecar
        // fields cross into the Monday workspace. Artifact is data, not a tool.
        Ok(SpecialistReceipt {
            schema: "phimada.monday.specialist-receipt.v1",
            candidate_id: c.id,
            specialist: c.specialist,
            proposal: json!({
                "schema": proposal["schema"], "state": proposal["state"],
                "specialist": proposal["specialist"], "model_version": proposal["model_version"],
                "checkpoint_sha256": proposal["checkpoint_sha256"],
                "input_sha256": proposal["input_sha256"], "artifact_sha256": proposal["artifact_sha256"],
                "artifact": proposal["artifact"], "authority": "none"
            }),
            runtime_evidence: json!({
                "schema": runtime["schema"], "native_sha256": runtime["native_sha256"],
                "worker_sha256": runtime["worker_sha256"],
                "reference_archive_sha256": runtime["reference_archive_sha256"],
                "source_sha": crate::model_registry::SOURCE
            }),
            classification: "PROPOSAL_ONLY_DOMAIN_CHECKED_BY_FOUNDRY",
            authority: "none",
            dispatch_authority: false,
            merge_authority: false,
        })
    }
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Envelope {
    specialist: String,
    brief: UniqueJson,
}

pub fn parse_candidate(raw: &str) -> Result<Candidate, String> {
    if raw.is_empty() || raw.len() > CANDIDATE_LIMIT {
        return Err("Specialist proposal must contain 1–8192 UTF-8 bytes.".into());
    }
    if !raw.trim_start_matches([' ', '\t', '\r', '\n']).starts_with('{') {
        return Err("Expected one JSON object with specialist and brief.".into());
    }
    let input: Envelope = serde_json::from_str(raw)
        .map_err(|_| "Expected exactly one duplicate-free JSON object with specialist and brief.")?;
    let spec = discover()?
        .into_iter()
        .find(|spec| spec.specialist == input.specialist)
        .ok_or("Unknown Foundry specialist.")?;
    let brief = input.brief.0;
    let fields = brief_keys(&input.specialist).ok_or("Unknown specialist shape.")?;
    if !exact_fields(&brief, fields)
        || brief["schema"] != spec.intent_schema
        || !brief.as_object().is_some_and(|object| {
            object.iter().all(|(key, value)| {
                if key == "schema" {
                    true // exact pinned schema already checked, including its dots
                } else if input.specialist == "orchestrator" && key == "tasks" {
                    value.as_array().is_some_and(|tasks| tasks.len() <= 64 && tasks.iter().all(|task| {
                        exact_fields(task, "id duration depends_on") && task.as_object().is_some_and(|task| {
                            task.values().all(|field| inert(field, 0))
                        })
                    }))
                } else {
                    inert(value, 0)
                }
            })
        })
    {
        return Err("Specialist brief is not an inert, supported Foundry shape.".into());
    }
    let id = Sha256::digest(raw.as_bytes())
        .iter()
        .map(|b| format!("{b:02x}"))
        .collect();
    Ok(Candidate {
        id,
        specialist: input.specialist,
        brief,
        intent_schema: spec.intent_schema,
        artifact_schema: spec.artifact_schema,
        checkpoint_sha256: spec.checkpoint_sha256,
        model_version: spec.model_version,
        classification: CANDIDATE_CLASS,
        authority: "none",
    })
}

fn exact_fields(value: &Value, fields: &str) -> bool {
    value.as_object().is_some_and(|object| {
        object.len() == fields.split_whitespace().count()
            && fields.split_whitespace().all(|key| object.contains_key(key))
    })
}

fn inert(value: &Value, depth: usize) -> bool {
    if depth > 8 {
        return false;
    }
    fn atom(s: &str) -> bool {
        !s.is_empty()
            && s.len() <= 64
            && s.as_bytes().first().is_some_and(u8::is_ascii_alphanumeric)
            && s.bytes().all(|b| b.is_ascii_alphanumeric() || b"_-".contains(&b))
    }
    match value {
        Value::String(s) => atom(s),
        Value::Object(_) => false,
        Value::Array(a) => a.len() <= 64 && a.iter().all(|value| inert(value, depth + 1)),
        // Every original specialist brief consumes numeric or structural values.
        Value::Number(_) => true,
        Value::Bool(_) | Value::Null => false,
    }
}

/// serde_json::Value otherwise silently accepts duplicate object keys. Keep the
/// first duplicate a hard failure, even deep in a specialist Brief.
struct UniqueJson(Value);
impl<'de> Deserialize<'de> for UniqueJson {
    fn deserialize<D: Deserializer<'de>>(d: D) -> Result<Self, D::Error> {
        struct UniqueVisitor;
        impl<'de> Visitor<'de> for UniqueVisitor {
            type Value = UniqueJson;
            fn expecting(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
                f.write_str("duplicate-free JSON")
            }
            fn visit_bool<E: de::Error>(self, v: bool) -> Result<Self::Value, E> {
                Ok(UniqueJson(v.into()))
            }
            fn visit_unit<E: de::Error>(self) -> Result<Self::Value, E> {
                Ok(UniqueJson(Value::Null))
            }
            fn visit_i64<E: de::Error>(self, v: i64) -> Result<Self::Value, E> {
                Ok(UniqueJson(v.into()))
            }
            fn visit_u64<E: de::Error>(self, v: u64) -> Result<Self::Value, E> {
                Ok(UniqueJson(v.into()))
            }
            fn visit_f64<E: de::Error>(self, v: f64) -> Result<Self::Value, E> {
                serde_json::Number::from_f64(v)
                    .map(|n| UniqueJson(Value::Number(n)))
                    .ok_or_else(|| E::custom("non-finite JSON number"))
            }
            fn visit_str<E: de::Error>(self, v: &str) -> Result<Self::Value, E> {
                Ok(UniqueJson(v.into()))
            }
            fn visit_map<M: MapAccess<'de>>(self, mut m: M) -> Result<Self::Value, M::Error> {
                let mut out = Map::new();
                while let Some((key, value)) = m.next_entry::<String, UniqueJson>()? {
                    if out.insert(key, value.0).is_some() {
                        return Err(de::Error::custom("duplicate JSON object key"));
                    }
                }
                Ok(UniqueJson(Value::Object(out)))
            }
            fn visit_seq<S: SeqAccess<'de>>(self, mut s: S) -> Result<Self::Value, S::Error> {
                let mut out = Vec::new();
                while let Some(value) = s.next_element::<UniqueJson>()? {
                    out.push(value.0);
                }
                Ok(UniqueJson(Value::Array(out)))
            }
        }
        d.deserialize_any(UniqueVisitor)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const VALID: &str = r#"{"specialist":"engineer","brief":{"schema":"phiengineer.requirements.v1","cutoff_hz":240,"max_resistance_ohm":18000,"impedance_preference":0.55}}"#;

    #[test]
    fn discovery_is_pinned_but_does_not_claim_worker_presence() {
        let items = discover().unwrap();
        assert_eq!(items.len(), 9);
        for s in items {
            assert!(crate::model_registry::valid_pin(&s.checkpoint_sha256));
            assert_eq!(s.classification, DISCOVERY_CLASS);
            assert_eq!(s.authority, "none");
        }
    }

    #[test]
    fn raw_bytes_bind_to_review_and_produce_one_fixed_request() {
        let first = parse_candidate(VALID).unwrap();
        let other = parse_candidate(&format!(" {VALID}\n")).unwrap();
        assert_ne!(first.id(), other.id());
        assert!(other.approve(first.id()).is_err());
        let id = first.id().to_owned();
        let approved = first.approve(&id).unwrap();
        let req: Value = serde_json::from_str(&approved.foundry_request()).unwrap();
        assert_eq!(req["operation"], "infer");
        assert_eq!(req["specialist"], "engineer");
        assert_eq!(req["brief"]["cutoff_hz"], 240);
        assert_eq!(req.as_object().unwrap().len(), 3);
    }

    #[test]
    fn rejects_prose_unknown_fields_duplicates_substitutions_and_active_references() {
        let cases = [
            format!("```json\n{VALID}\n```"),
            format!("{VALID}{VALID}"),
            format!("[{VALID}]"),
            r#"["engineer",{"schema":"phiengineer.requirements.v1","cutoff_hz":240,"max_resistance_ohm":18000,"impedance_preference":0.55}]"#.into(),
            VALID.replace("\"engineer\"", "\"../../engineer\""),
            VALID.replace("\"cutoff_hz\":240", "\"cutoff_hz\":240,\"cutoff_hz\":241"),
            VALID.replace("\"cutoff_hz\":240", "\"cutoff_hz\":240,\"command\":\"run\""),
            VALID.replace("\"cutoff_hz\":240", "\"cutoff_hz\":\"https://anywhere.invalid\""),
            VALID.replace("\"cutoff_hz\":240", "\"cutoff_hz\":\"A:/windows\""),
            VALID.replace("\"cutoff_hz\":240", "\"cutoff_hz\":{\"call\":\"shell\"}"),
            VALID.replace("phiengineer.requirements.v1", "phidesign.brief.v1"),
            VALID.replacen("\"specialist\"", "\"dispatch_authority\":true,\"specialist\"", 1),
            VALID.replacen("\"specialist\"", "\"specialist\":\"engineer\",\"specialist\"", 1),
            format!("{}{VALID}", " ".repeat(CANDIDATE_LIMIT)),
            r#"{"specialist":"orchestrator","brief":{"schema":"phiorchestrator.objective.v1","workers":2,"tasks":[{"id":"A","duration":1,"depends_on":[],"grant":"dispatch"}]}}"#.into(),
        ];
        for input in cases {
            assert!(parse_candidate(&input).is_err(), "{input}");
        }
    }

    fn fixture() -> Value {
        let c = parse_candidate(VALID).unwrap();
        let pin = "1".repeat(64);
        json!({
            "schema":"phimada.foundry.review.v1","authority":"none",
            "source_sha":crate::model_registry::SOURCE,"backend":"rust-cpu","structurally_valid":true,
            "native_sha256":pin,"dispatch_authority":false,"merge_authority":false,"brief":c.brief,
            "proposal":{
                "schema":"phibot.foundry.proposal.v1","state":"PROPOSED","authority":"none",
                "model_version":c.model_version,"checkpoint_sha256":c.checkpoint_sha256,
                "specialist":c.specialist,"input_sha256":pin,"artifact_sha256":pin,
                "artifact":{"schema":c.artifact_schema}},
            "runtime_evidence":{"schema":"phimada.foundry.runtime.v1","native_sha256":pin,
                "worker_sha256":pin,"reference_archive_sha256":pin},
            "export":{"base64":"NOT_RETURNED"}
        })
    }

    #[test]
    fn receipts_refuse_mutations_and_preserve_no_authority() {
        let approve = || {
            let c = parse_candidate(VALID).unwrap();
            let id = c.id().to_owned();
            c.approve(&id).unwrap()
        };
        let report = approve().validate_receipt(fixture()).unwrap();
        assert!(!report.dispatch_authority && !report.merge_authority);
        assert!(!serde_json::to_string(&report).unwrap().contains("NOT_RETURNED"));
        for (path, replacement) in [
            ("/dispatch_authority", json!(true)),
            ("/brief/cutoff_hz", json!(241)),
            ("/proposal/specialist", json!("developer")),
            ("/proposal/checkpoint_sha256", json!("wrong")),
            ("/proposal/artifact/schema", json!("unknown")),
            ("/runtime_evidence/native_sha256", json!("wrong")),
        ] {
            let mut bad = fixture();
            *bad.pointer_mut(path).unwrap() = replacement;
            assert!(approve().validate_receipt(bad).is_err(), "{path}");
        }
    }

    #[test]
    #[ignore = "requires a build-pinned packaged Foundry worker"]
    fn packaged_specialist_requires_review_and_returns_no_authority() {
        let worker = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("foundry-worker.exe");
        let catalog = crate::foundry::run(&worker, r#"{"operation":"catalog"}"#.into()).unwrap();
        for entry in catalog["models"].as_array().unwrap() {
            let raw = json!({"specialist":entry["id"], "brief":entry["example"]}).to_string();
            let candidate = parse_candidate(&raw).unwrap();
            let id = candidate.id().to_owned();
            let approved = candidate.approve(&id).unwrap();
            let result = crate::foundry::run(&worker, approved.foundry_request()).unwrap();
            let receipt = approved.validate_receipt(result).unwrap();
            assert_eq!(receipt.candidate_id, id);
            assert_eq!(receipt.specialist, entry["id"].as_str().unwrap());
            assert_eq!(receipt.authority, "none");
            assert!(!receipt.dispatch_authority && !receipt.merge_authority);
        }
    }
}

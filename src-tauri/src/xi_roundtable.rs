//! Read-only embedded synthetic ledger. No file path, network, or mutation API.
use serde_json::Value;
use sha2::{Digest, Sha256};

const FIXTURE: &str = include_str!("xi-roundtable-fixture.json");
const PIN: &str = "f8c66ffc26db518cc0e498bcd33146e33bdd3e18f07989ff16ea1fa3782b8fd3";

fn verify(bytes: &[u8]) -> Result<Value, String> {
    let refusal = || "Xi-Room synthetic fixture refused.".to_string();
    if bytes.len() > 65536 || Sha256::digest(bytes).iter().map(|b| format!("{b:02x}")).collect::<String>() != PIN {
        return Err(refusal());
    }
    let value: Value = serde_json::from_slice(bytes).map_err(|_| refusal())?;
    if value["schema"] != "PhiXi.GrandRoundtable.Synthetic.v1"
        || value["classification"] != "SYNTHETIC_ONLY"
        || ["posting_authority", "inference_authority", "memory_promotion_authority"]
            .iter().any(|key| value[*key].as_bool() != Some(false))
    {
        return Err(refusal());
    }
    Ok(value)
}

pub fn snapshot() -> Result<Value, String> {
    verify(FIXTURE.as_bytes())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn pinned_fixture_and_cold_reopen() {
        let a = snapshot().unwrap();
        assert_eq!(a, snapshot().unwrap());
        assert_eq!(a["messages"].as_array().unwrap().len(), 2);
        assert_eq!(a["carry_versions"].as_array().unwrap().len(), 1);
        assert_eq!(a["observations"][0]["provenance"], "SYNTHETIC_UNTRUSTED_EXTERNAL_DATA");
    }
    #[test]
    fn rejects_mutation_and_malformed_bytes() {
        let mut bytes = FIXTURE.as_bytes().to_vec();
        bytes[0] = b'[';
        assert!(verify(&bytes).is_err());
        assert!(verify(b"{}").is_err());
        assert!(verify(&vec![0; 65537]).is_err());
    }
}

//! First Theorem 0: fixed finite checks. No tools, I/O, or promotion.
use serde::Serialize;
use sha2::{Digest, Sha256};

const BASE: u32 = 12;
const MISSION: &str = "first-theorem-ft0";
const STATEMENT: &str = "FT0.v1: radix 12; core e(d,p,r)=144*d+12*p+r in [0,1728); layered e(l,d,p,r)=1728*l+144*d+12*p+r in [0,20736); each digit in [0,12); encode and decode are mutual inverses in both domains.";
const HASH_DOMAIN: &[u8] = b"phimadaprime.episteme.ft0.mapping.v1\n";

#[derive(Debug, Serialize)]
pub struct Case {
    width: usize,
    states: u32,
    encode_decode_checks: u32,
    decode_encode_checks: u32,
}

#[derive(Debug, Serialize)]
pub struct Receipt {
    schema: &'static str,
    mission_id: &'static str,
    status: &'static str,
    statement: &'static str,
    statement_sha256: String,
    mapping_sha256: String,
    cases: [Case; 2],
    authority: &'static str,
    formal_proof: &'static str,
    dependencies: &'static str,
}

fn encode(digits: &[u32]) -> Option<u32> {
    if !matches!(digits.len(), 3 | 4) || digits.iter().any(|&d| d >= BASE) {
        return None;
    }
    Some(digits.iter().fold(0, |n, d| n * BASE + d))
}

fn decode(id: u32, width: usize) -> Option<[u32; 4]> {
    if !matches!(width, 3 | 4) || id >= BASE.pow(width as u32) {
        return None;
    }
    let mut out = [0; 4];
    let mut n = id;
    for d in out[..width].iter_mut().rev() {
        *d = n % BASE;
        n /= BASE;
    }
    Some(out)
}

fn check(width: usize, digest: &mut Sha256) -> Result<Case, String> {
    let states = BASE.pow(width as u32);
    let mut inverse = 0;
    let mut forward = 0;
    // Enumerate canonical ID space and hash the observed decoded mapping.
    for id in 0..states {
        let digits = decode(id, width).ok_or("missing bounded ID")?;
        let values = &digits[..width];
        if encode(values) != Some(id) {
            return Err("decode/encode mismatch".into());
        }
        let row = values.iter().map(u32::to_string).collect::<Vec<_>>().join(",");
        digest.update(format!("{width}|{id}|{row}\n").as_bytes());
        inverse += 1;
    }
    // Independently iterate the tuple space (including the entire product).
    for l in 0..if width == 4 { BASE } else { 1 } {
        for d in 0..BASE {
            for p in 0..BASE {
                for r in 0..BASE {
                    let tuple = [l, d, p, r];
                    let values = &tuple[4-width..];
                    let id = encode(values).ok_or("missing tuple")?;
                    let out = decode(id, width).ok_or("invalid encoded ID")?;
                    if &out[..width] != values {
                        return Err("encode/decode mismatch".into());
                    }
                    forward += 1;
                }
            }
        }
    }
    if forward != states || inverse != states {
        return Err("incomplete finite coverage".into());
    }
    Ok(Case { width, states, encode_decode_checks: forward, decode_encode_checks: inverse })
}

fn hex(bytes: &[u8]) -> String {
    bytes.iter().map(|b| format!("{b:02x}")).collect()
}

pub fn first_theorem() -> Result<Receipt, String> {
    let mut evidence = Sha256::new();
    evidence.update(HASH_DOMAIN);
    let cases = [check(3, &mut evidence)?, check(4, &mut evidence)?];
    Ok(Receipt {
        schema: "phimadaprime.episteme.finite-receipt.v1",
        mission_id: MISSION,
        status: "FINITE_CHECKED",
        statement: STATEMENT,
        statement_sha256: hex(&Sha256::digest(STATEMENT.as_bytes())),
        mapping_sha256: hex(&evidence.finalize()),
        cases,
        authority: "none",
        formal_proof: "NOT_RUN",
        dependencies: "builtin integer arithmetic; no external sources",
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn episteme_ft0_boundaries_and_wrong_widths() {
        assert_eq!(encode(&[11,11,11]), Some(1727));
        assert_eq!(encode(&[11,11,11,11]), Some(20735));
        assert_eq!(decode(1727,3), Some([11,11,11,0]));
        assert!(decode(1728,3).is_none());
        assert!(decode(20736,4).is_none());
        assert!(decode(u32::MAX,4).is_none());
        assert!(decode(0,0).is_none());
        assert!(decode(0,5).is_none());
        assert!(encode(&[0,12,0]).is_none());
        assert!(encode(&[0,0]).is_none());
    }

    #[test]
    fn episteme_ft0_receipt_matches_fixed_golden_and_repeats() {
        let a=serde_json::to_value(first_theorem().unwrap()).unwrap();
        let b=serde_json::to_value(first_theorem().unwrap()).unwrap();
        assert_eq!(a,b);
        let expected: serde_json::Value = serde_json::from_str(include_str!("../../integrations/episteme/ft0-golden.json")).unwrap();
        assert_eq!(a,expected);
    }
}


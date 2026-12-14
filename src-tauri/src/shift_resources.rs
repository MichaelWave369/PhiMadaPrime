//! Conservative serial shift admission. Disk bytes are a proxy, not peak usage.
use serde::{Deserialize, Serialize};
const GIB: u64 = 1 << 30;

#[derive(Clone, Copy, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Budget {
    pub model_bytes: u64,
    pub ram_gib: u16,
    pub vram_gib: u16,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Sample {
    available: u64,
    total: u64,
    gpu: Option<(u64, u64)>,
    required: u64,
    pub hold: Option<&'static str>,
}

pub fn assess(
    b: Budget,
    ram: Option<(u64, u64)>,
    gpu: Option<(u64, u64)>,
) -> Result<Sample, String> {
    if !(2..=256).contains(&b.ram_gib) || b.vram_gib > 128 || b.model_bytes == 0 {
        return Err("Invalid shift resource budget.".into());
    }
    let valid = |&(free, total): &(u64, u64)| total > 0 && free <= total;
    let (available, total) = ram
        .filter(valid)
        .ok_or("Windows physical memory unavailable.")?;
    let gpu = gpu.filter(valid);
    let required = b
        .model_bytes
        .checked_add((u64::from(b.ram_gib) + 2) * GIB)
        .ok_or("Model size overflow.")?;
    let hold = if available < required {
        Some("Insufficient available RAM for this estimate.")
    } else if b.vram_gib > 0 {
        match gpu {
            None => Some("NVIDIA memory unavailable. Cannot verify the requested minimum."),
            Some((free, _)) if free < u64::from(b.vram_gib) * GIB => {
                Some("Available VRAM is below your minimum.")
            }
            _ => None,
        }
    } else {
        None
    };
    Ok(Sample {
        available,
        total,
        gpu,
        required,
        hold,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    const B: Budget = Budget {
        model_bytes: 6 * GIB,
        ram_gib: 4,
        vram_gib: 2,
    };
    const RAM: Option<(u64, u64)> = Some((12 * GIB, 32 * GIB));
    const GPU: Option<(u64, u64)> = Some((2 * GIB, 12 * GIB));
    #[test]
    fn boundary_and_pressure() {
        assert!(assess(B, RAM, GPU).unwrap().hold.is_none());
        assert!(assess(B, Some((12 * GIB - 1, 32 * GIB)), GPU)
            .unwrap()
            .hold
            .is_some());
        assert!(assess(B, RAM, Some((2 * GIB - 1, 12 * GIB)))
            .unwrap()
            .hold
            .is_some());
    }
    #[test]
    fn missing_or_invalid_telemetry() {
        assert!(assess(B, None, GPU).is_err());
        assert!(assess(B, Some((9, 8)), GPU).is_err());
        assert!(assess(B, RAM, None).unwrap().hold.is_some());
        assert!(assess(B, RAM, Some((9, 8))).unwrap().hold.is_some());
        assert!(assess(Budget { vram_gib: 0, ..B }, RAM, None)
            .unwrap()
            .hold
            .is_none());
    }
    #[test]
    fn malformed_budgets() {
        for b in [
            Budget { ram_gib: 1, ..B },
            Budget {
                model_bytes: 0,
                ..B
            },
            Budget {
                model_bytes: u64::MAX,
                ..B
            },
            Budget { vram_gib: 129, ..B },
        ] {
            assert!(assess(b, RAM, GPU).is_err());
        }
    }
}

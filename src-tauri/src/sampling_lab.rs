//! Fixed CPU regression experiment. Only synthetic PhiBot features and targets.
//! No external files as inputs, model loader, runtime pointer, or activation.
use crate::{
    office_monday::sha,
    ori_memory::{publish_new, read_bounded, safe_meta},
};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{collections::BTreeSet, path::Path};

const DATA: &[u8] = include_bytes!("../../integrations/sovereign-office/sampling-v1.json");
const DATA_SHA: &str = "2090f91618e51eff11966b200ddf1b3e33252eac6e56c01fa058a24797f73acb";
// Independent integer reference in integrations/sovereign-office/sampling_reference.py.
const RESULT_SHA: &str = "fda7a838257d9194626aba06bb92aebd3cb639844d27596ed56473f7acebd32b";
const S: i64 = 10000;
const EPOCHS: i64 = 80;
const REGISTRATION: &str = "sampling-v1.dataset.json";
const MODEL: &str = "sampling-v1.checkpoint.json";
type Row = [i64; 8];
type Weights = [[i64; 6]; 3];
type ResultOf<T> = Result<T, String>;

#[derive(Deserialize)]
struct Dataset {
    train: Vec<Row>,
    holdout: Vec<Row>,
}

impl Dataset {
    fn validate(&self) -> ResultOf<()> {
        let mut seen = BTreeSet::new();
        if self.train.len() != 96
            || self.holdout.len() != 24
            || self
                .train
                .iter()
                .chain(&self.holdout)
                .any(|row| row.iter().any(|n| !(0..=S).contains(n)) || !seen.insert(&row[..5]))
        {
            return Err("Invalid sampling split or duplicate feature vector.".into());
        }
        Ok(())
    }
}

fn inputs(row: &Row) -> [i64; 6] {
    std::array::from_fn(|i| if i == 0 { S } else { row[i - 1] * 2 - S })
}

fn predict(w: &[i64; 6], x: &[i64; 6]) -> i64 {
    w.iter().zip(x).map(|(a, b)| a * b).sum::<i64>() / S
}

// Integer, full-batch gradient descent with a fixed 1/4 step.
// No holdout data enters fitting, the epoch count or the comparator.
fn fit(rows: &[Row], canceled: &impl Fn() -> bool) -> ResultOf<Weights> {
    let mut w = [[0i64; 6]; 3];
    for _ in 0..EPOCHS {
        if canceled() {
            return Err("Training canceled before checkpoint publication.".into());
        }
        let mut grad = [[0i64; 6]; 3];
        for r in rows {
            let x = inputs(r);
            for k in 0..3 {
                let error = r[5 + k] - predict(&w[k], &x);
                for j in 0..6 {
                    grad[k][j] += error * x[j];
                }
            }
        }
        for k in 0..3 {
            for j in 0..6 {
                w[k][j] += grad[k][j] / (4 * S * rows.len() as i64);
            }
        }
    }
    Ok(w)
}

// Stable field order independent of serde_json's preserve_order feature in desktop builds.
#[derive(Serialize)]
struct Record {
    authority: &'static str,
    dataset: &'static str,
    denominator: i64,
    epochs: i64,
    holdout_absolute_error: i64,
    mean_baseline_error: i64,
    scale: i64,
    schema: &'static str,
    weights: Weights,
}
fn score(data: &Dataset, weights: Weights) -> Record {
    let mut total = 0;
    let mut baseline = 0;
    for (k, w) in weights.iter().enumerate() {
        let mean = data.train.iter().map(|r| r[k + 5]).sum::<i64>() / data.train.len() as i64;
        for r in &data.holdout {
            total += (predict(w, &inputs(r)).clamp(0, S) - r[k + 5]).abs();
            baseline += (mean - r[k + 5]).abs();
        }
    }
    Record {
        authority: "none",
        dataset: DATA_SHA,
        denominator: S * 3 * data.holdout.len() as i64,
        epochs: EPOCHS,
        holdout_absolute_error: total,
        mean_baseline_error: baseline,
        scale: S,
        schema: "phimada.sampling.linear.v1",
        weights,
    }
}

fn verified(path: &Path, expected: &str) -> ResultOf<Vec<u8>> {
    let b = read_bounded(path, 16384).map_err(|_| "Research record missing or unreadable.")?;
    if sha(&b) != expected {
        return Err("Research record fingerprint mismatch. Original file retained.".into());
    }
    Ok(b)
}

pub fn execute(root: &Path, action: &str, canceled: &impl Fn() -> bool) -> ResultOf<Value> {
    if sha(DATA) != DATA_SHA {
        return Err("Bundled sampling data changed.".into());
    }
    let data: Dataset = serde_json::from_slice(DATA).map_err(|_| "Unreadable sampling data.")?;
    data.validate()?;
    let source = root.join(REGISTRATION);
    let dest = root.join(MODEL);
    if action == "register" {
        if canceled() {
            return Err("Registration canceled.".into());
        }
        publish_new(&source, DATA)
            .map_err(|_| "Registration unavailable or already present. Reopen the dataset.")?;
    }
    verified(&source, DATA_SHA)?;
    match action {
        "train" => {
            if dest
                .try_exists()
                .map_err(|_| "Cannot inspect checkpoint.")?
            {
                return Err("Existing checkpoint retained. Reopen to verify.".into());
            }
            let record = score(&data, fit(&data.train, canceled)?);
            let bytes = serde_json::to_vec(&record).map_err(|_| "Cannot encode checkpoint.")?;
            if sha(&bytes) != RESULT_SHA || canceled() {
                return Err("Checkpoint canceled or different from the independent result.".into());
            }
            publish_new(&dest, &bytes).map_err(|_| "Cannot publish a new research checkpoint.")?;
        }
        "register" | "open" => {}
        _ => return Err("Unsupported sampling operation.".into()),
    }
    let checkpoint: Option<Value> = match safe_meta(&dest) {
        Err(e) if e.kind() == std::io::ErrorKind::NotFound && action != "train" => None,
        Ok(m) if m.is_file() => Some(
            serde_json::from_slice(&verified(&dest, RESULT_SHA)?)
                .map_err(|_| "Unreadable checkpoint.")?,
        ),
        _ => return Err("Unsafe or missing checkpoint.".into()),
    };
    Ok(
        json!({"authority":"none","dataset":DATA_SHA,"train":data.train.len(),"holdout":data.holdout.len(),
        "checkpoint_sha256":checkpoint.as_ref().map(|_|RESULT_SHA),"checkpoint":checkpoint}),
    )
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    #[test]
    fn fixed_split_refuses_cross_partition_duplicates_and_bad_ranges() {
        let mut data: Dataset = serde_json::from_slice(DATA).unwrap();
        data.validate().unwrap();
        let original = data.holdout[0];
        data.holdout[0][..5].copy_from_slice(&data.train[0][..5]);
        assert!(data.validate().is_err());
        data.holdout[0] = original;
        data.holdout[1][6] = S + 1;
        assert!(data.validate().is_err());
    }

    #[test]
    fn one_time_fit_matches_independent_reference_and_refuses_overwrite_or_tamper() {
        let dir = std::env::temp_dir().join(format!(
            "sampling-v1-{}-{}",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        fs::create_dir(&dir).unwrap();
        let run = |action| execute(&dir, action, &|| false);
        assert!(run("train").is_err());
        assert!(run("register").unwrap()["checkpoint"].is_null());
        assert!(run("register").is_err());
        assert!(run("activate").is_err());
        assert!(execute(&dir, "train", &|| true).is_err());
        assert!(!dir.join(MODEL).exists());
        let result = run("train").unwrap();
        assert_eq!(result["checkpoint"]["holdout_absolute_error"], 13273);
        assert_eq!(result["checkpoint"]["mean_baseline_error"], 167366);
        assert_eq!(result["checkpoint_sha256"], RESULT_SHA);
        assert_eq!(result["authority"], "none");
        assert!(run("train").is_err());
        assert_eq!(run("open").unwrap(), result);
        fs::write(dir.join(MODEL), b"changed").unwrap();
        assert!(run("open").is_err());
        assert!(run("train").is_err());
        assert_eq!(fs::read(dir.join(MODEL)).unwrap(), b"changed");
        assert_eq!(fs::read(dir.join(REGISTRATION)).unwrap(), DATA);
        fs::remove_dir_all(dir).unwrap();
    }
}

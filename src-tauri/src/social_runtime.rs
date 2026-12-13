//! A single optional fictional line. No Dream history, tools or user-supplied prompt.
use super::*;
use crate::{
    office_admission::{Lane, OfficeAdmission, Outcome},
    working_office::WorkingOffice,
};

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Turn {
    desk: u8,
    voice: u8,
    topic: u8,
    humor: u8,
    budget: u32,
    model: String,
    digest: String,
}
const GIB: u64 = 1 << 30;

fn payload_for(t: &Turn) -> Result<Value, String> {
    if !(1..=12).contains(&t.desk)
        || !matches!(t.budget, 64 | 128 | 256)
        || !crate::model_registry::valid_pin(&t.digest)
        || t.model.is_empty()
        || t.model.len() > 160
        || t.model.chars().any(char::is_control)
    {
        return Err("Invalid speaker, model or budget.".into());
    }
    let voice = ["practical builder", "storyteller", "analyst", "dreamer"]
        .get(t.voice as usize)
        .ok_or("Unknown voice")?;
    let topic = [
        "a record skipping every eighth bar",
        "garden lights staying on until dawn",
        "two clocks disagreeing",
        "a bookshelf running out of room",
        "a solar arcade after sunset",
    ]
    .get(t.topic as usize)
    .ok_or("Unknown topic")?;
    let humor = [
        "Be sincere.",
        "Use gentle humor.",
        "Make a friendly joke about the Infinite Stinkerer.",
    ]
    .get(t.humor as usize)
    .ok_or("Unknown tone")?;
    Ok(
        json!({"model":t.model,"system":"Fictional pub dialogue only. No tools or authority. No real project details.",
        "prompt":format!("As a {voice}, give one short spoken reply about {topic}. {humor}"),
        "stream":true,"keep_alive":"3s","options":{"num_ctx":4096,"num_predict":t.budget,"temperature":0.7}}),
    )
}

fn reserve(size: u64, free: Option<u64>) -> Result<u64, String> {
    let need = size.checked_add(4 * GIB).ok_or("Invalid size")?;
    if size == 0 || size > 12 * GIB || free.is_none_or(|f| f < need) {
        return Err(
            "Need a fresh memory reading with model size plus 4 GiB available. No model started."
                .into(),
        );
    }
    Ok(need)
}

fn line(g: &Generation, t: &Turn) -> Result<Value, String> {
    if !g.done
        || g.model != t.model
        || g.done_reason.as_deref() != Some("stop")
        || g.eval_count.is_none_or(|n| n == 0 || n > t.budget as u64)
        || g.response.trim().is_empty()
        || g.response.len() > 4096
    {
        return Err("No accepted line. Check model identity, normal stop and token budget.".into());
    }
    Ok(
        json!({"text":g.response,"tokens":g.eval_count,"digest":t.digest,"model":t.model,"desk":t.desk,"authority":"none"}),
    )
}

pub fn run(
    root: &Path,
    admission: &OfficeAdmission,
    office: &WorkingOffice,
    epoch: u64,
    id: &str,
    t: Turn,
    available: impl FnOnce() -> Option<u64>,
) -> Result<Value, String> {
    let body = payload_for(&t)?;
    let active = || office.working_epoch().ok() == Some(epoch);
    if !active() {
        return Err("Office session changed.".into());
    }
    let job = admission.begin(root, Lane::Ollama, id)?;
    let cancel = || job.cancel_requested() || !active();
    let mut attempted = false;
    let mut timeout = false;
    let result = (|| -> Result<Value, String> {
        let models = local_tags(BASE)?;
        let model = models
            .iter()
            .find(|m| m.name == t.model && m.digest.eq_ignore_ascii_case(&t.digest) && eligible(m))
            .ok_or("Model missing or changed. Refresh and assign explicitly.")?;
        require_completion(BASE, &t.model)?;
        let free = available();
        let required = reserve(model.size, free)?;
        if cancel() {
            return Err("Turn canceled.".into());
        }
        let runtime = tokio::runtime::Builder::new_current_thread()
            .enable_all()
            .build()
            .map_err(|_| "Local runtime unavailable.")?;
        let start = Instant::now();
        let http = reqwest::Client::builder()
            .no_proxy()
            .redirect(reqwest::redirect::Policy::none())
            .connect_timeout(Duration::from_secs(3))
            .build()
            .map_err(|_| "Local stream unavailable.")?;
        attempted = true;
        let (g, _) = runtime
            .block_on(interruptible(
                read_stream(&http, &body, &t.model, start, |_| {}),
                &cancel,
                start + Duration::from_secs(90),
            ))
            .map_err(|e| {
                timeout = e.timed_out;
                e.message
            })?;
        checked_model(&t.model, &t.digest)?;
        let mut v = line(&g, &t)?;
        v["required_bytes"] = json!(required);
        v["available_bytes"] = json!(free);
        Ok(v)
    })();
    let outcome = if cancel() {
        if attempted {
            Outcome::CanceledProviderUnconfirmed
        } else {
            Outcome::CanceledBeforeStart
        }
    } else if timeout {
        Outcome::TimedOut
    } else if result.is_ok() {
        Outcome::Succeeded
    } else {
        Outcome::Failed
    };
    let receipt = job.finish(outcome)?;
    let error = result.as_ref().err().cloned();
    let out = if receipt.outcome == Outcome::Succeeded && active() {
        result.ok()
    } else {
        None
    };
    Ok(json!({"result":out,"job_receipt":receipt,"error":error}))
}

#[cfg(test)]
mod tests {
    use super::*;
    fn turn() -> Turn {
        Turn {
            desk: 1,
            voice: 0,
            topic: 2,
            humor: 1,
            budget: 128,
            model: "test".into(),
            digest: "a".repeat(64),
        }
    }
    #[test]
    fn limits() {
        assert_eq!(reserve(GIB, Some(5 * GIB)).unwrap(), 5 * GIB);
        assert!(reserve(GIB, None).is_err() && reserve(GIB, Some(5 * GIB - 1)).is_err());
        assert!(reserve(u64::MAX, Some(u64::MAX)).is_err());
        let mut t = turn();
        assert_eq!(payload_for(&t).unwrap()["options"]["num_predict"], 128);
        t.budget = 8192;
        assert!(payload_for(&t).is_err());
        let mut v = json!({"desk":1,"voice":0,"topic":0,"humor":0,"budget":64,"model":"test","digest":"a".repeat(64)});
        assert!(serde_json::from_value::<Turn>(v.clone()).is_ok());
        v["prompt"] = json!("private");
        assert!(serde_json::from_value::<Turn>(v).is_err());
    }
    #[test]
    fn only_normal_stops() {
        let mut g = Generation {
            model: "test".into(),
            response: "hey".into(),
            done: true,
            done_reason: Some("stop".into()),
            eval_count: Some(7),
            timing: Default::default(),
        };
        assert_eq!(line(&g, &turn()).unwrap()["authority"], "none");
        g.done_reason = Some("length".into());
        assert!(line(&g, &turn()).is_err());
    }
    #[test]
    fn mode_revokes() {
        let office = WorkingOffice::default();
        assert!(office.working_epoch().is_err());
        office.set_enabled(true).unwrap();
        let old = office.working_epoch().unwrap();
        office.set_enabled(false).unwrap();
        office.set_enabled(true).unwrap();
        assert_ne!(old, office.working_epoch().unwrap());
    }
}

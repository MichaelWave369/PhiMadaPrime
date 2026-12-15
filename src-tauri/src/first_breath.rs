//! One fresh, bounded local exercise. No inbox task or project authority.
use crate::{
    dream_history::{self, Request},
    local_runtime::{run_reserved, Settings},
    office_admission::OfficeAdmission,
    shift_resources::Budget,
    working_office::WorkingOffice,
    DeviceMode,
};
use serde::Deserialize;
use std::path::Path;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Test {
    desk: u8,
    profile: String,
    role: String,
    session: String,
    pub model: String,
    pub digest: String,
    pub budget: Budget,
}

impl Test {
    fn request(&self) -> Result<Request, String> {
        let aptitude = self.session.starts_with("fa12");
        let prefix = format!("{}{:02}", if aptitude { "fa12" } else { "fb11" }, self.desk);
        if !(1..=12).contains(&self.desk)
            || !self.session.starts_with(&prefix)
            || !crate::model_registry::valid_pin(&self.profile)
            || self.budget.ram_gib < 4
        {
            return Err("Invalid First Breath identity or reserve.".into());
        }
        let idea = if aptitude {
            let questions: [[String; 5]; 12] =
                serde_json::from_str(include_str!("../../src/aptitude.json"))
                    .map_err(|_| "Missing aptitude exercises.")?;
            format!("Aptitude v1 · Desk {} · profile {}\n{}\nAnswer in at most 180 words. Show reasoning and checks. Do not identify yourself or claim execution.",self.desk,self.profile,questions[self.desk as usize-1][0])
        } else {
            let questions: [(String, u32); 12] =
                serde_json::from_str(include_str!("../../src/first-breath.json"))
                    .map_err(|_| "Missing exercises.")?;
            format!("First Breath v1 · Desk {} · profile {}\n{}\nReply only with FB-{} followed by a single space and the integer answer.",self.desk,self.profile,questions[self.desk as usize-1].0,self.session)
        };
        Ok(Request {
            session_id: self.session.clone(),
            role: self.role.clone(),
            model: self.model.clone(),
            idea,
            output_tokens: 2048,
            mode: DeviceMode::Automatic,
            settings: Some(Settings {
                digest: self.digest.clone(),
                context: 8192,
                temperature_tenths: 0,
                conversation: true,
                instructions: String::new(),
                prior: vec![],
            }),
        })
    }
}

// An observation only. No admission, history reservation or generation.
// The approved request still goes through the independent live checks below.
pub fn preview(
    root: &Path,
    office: &WorkingOffice,
    epoch: u64,
    admission: &OfficeAdmission,
    test: Test,
    capacity: impl FnOnce(&Test) -> Result<crate::shift_resources::Sample, String>,
) -> Result<serde_json::Value, String> {
    dream_history::validate_request(&test.request()?)?;
    let check_slot = || -> Result<(), String> {
        if office.working_epoch()? != epoch {
            return Err("Working Office changed. Open a fresh preview.".into());
        }
        if admission.status(root)?.active.is_some() {
            return Err("Another job is using the local slot. Wait for it to finish.".into());
        }
        Ok(())
    };
    check_slot()?;
    let history = dream_history::list(root, None)?;
    if history.len() >= dream_history::MAX_JOBS {
        return Err("Dream Desk history full.".into());
    }
    if history.iter().any(|row| row.session_id == test.session) {
        return Err("Session already used. Inspect history.".into());
    }
    let sample = capacity(&test)?;
    if let Some(reason) = sample.hold {
        return Err(reason.into());
    }
    check_slot()?;
    crate::local_runtime::check_completion(&test.model, &test.digest)?;
    check_slot()?;
    Ok(serde_json::json!({
        "schema":"phimada.first-breath.preview.v1","session":test.session,
        "model":test.model,"digest":test.digest,"sample":sample,
        "free_slots":dream_history::MAX_JOBS-history.len(),"authority":"none"
    }))
}

pub fn probe(
    root: &Path,
    office: &WorkingOffice,
    epoch: u64,
    admission: &OfficeAdmission,
    job: &str,
    test: Test,
    capacity: impl FnOnce(&Test) -> Result<(), String>,
) -> Result<serde_json::Value, String> {
    let request = test.request()?;
    let revoked = || office.working_epoch().ok() != Some(epoch);
    run_reserved(
        root,
        admission,
        job,
        || {
            if revoked() {
                return Err("Office changed.".into());
            }
            capacity(&test)?;
            if revoked() {
                return Err("Office changed.".into());
            }
            // An alias can change after preview. Refuse incompatible models
            // before spending a history slot. Generation rechecks identity.
            crate::local_runtime::check_completion(&test.model, &test.digest)?;
            if revoked() {
                return Err("Office changed.".into());
            }
            office.while_enabled(|| {
                if dream_history::list(root, None)?
                    .iter()
                    .any(|r| r.session_id == request.session_id)
                {
                    return Err("Session already used. Inspect history.".into());
                }
                dream_history::reserve(root, job, request.clone())?;
                Ok(request)
            })
        },
        revoked,
        |_| {},
    )
}

#[cfg(test)]
mod tests {
    use super::*;
    fn sample(desk: u8) -> Test {
        Test {
            desk,
            profile: "b".repeat(64),
            role: "gaia".into(),
            session: format!("fb11{desk:02}00-aaaa-4000-8000-123456789abc"),
            model: "fixture".into(),
            digest: "c".repeat(64),
            budget: Budget {
                ram_gib: 4,
                vram_gib: 0,
                model_bytes: 1024,
            },
        }
    }
    #[test]
    fn fresh_bounded_prompts() {
        for desk in 1..=12 {
            let r = sample(desk).request().unwrap();
            assert!(r.idea.ends_with(&format!(
                "FB-{} followed by a single space and the integer answer.",
                r.session_id
            )));
            let s = r.settings.unwrap();
            assert!(s.prior.is_empty() && s.instructions.is_empty() && s.conversation);
            assert_eq!(
                (s.context, r.output_tokens, s.temperature_tenths),
                (8192, 2048, 0)
            );
        }
    }
    #[test]
    fn invalid_bindings() {
        assert!(sample(0).request().is_err());
        assert!(sample(13).request().is_err());
        let mut t = sample(1);
        t.desk = 2;
        assert!(t.request().is_err());
        t.desk = 1;
        t.budget.ram_gib = 1;
        assert!(t.request().is_err());
    }

    #[test]
    fn pressure_and_revocation_leave_no_dream_request() {
        let root = std::env::temp_dir().join(format!(
            "first-breath-{}-{}",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        std::fs::create_dir(&root).unwrap();
        let office = WorkingOffice::default();
        office.set_enabled(true).unwrap();
        let epoch = office.working_epoch().unwrap();
        let admission = OfficeAdmission::default();
        for n in 1..=2 {
            let id = sample(n).session;
            let result = probe(&root, &office, epoch, &admission, &id, sample(n), |_| {
                if n == 1 {
                    return Err("Low RAM".into());
                }
                office.set_enabled(false)?;
                Ok(())
            })
            .unwrap();
            assert_eq!(result["job_receipt"]["outcome"], "failed");
            assert!(result["result"].is_null());
            assert!(dream_history::list(&root, None).unwrap().is_empty());
        }
        std::fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn aptitude_prompts_exclude_rubrics_and_session_markers() {
        let questions: [[String; 5]; 12] =
            serde_json::from_str(include_str!("../../src/aptitude.json")).unwrap();
        for desk in 1..=12 {
            let mut t = sample(desk);
            t.session.replace_range(..4, "fa12");
            let r = t.request().unwrap();
            let q = &questions[desk as usize - 1];
            assert!(r.idea.contains(&q[0]) && !r.idea.contains(&r.session_id));
            assert!(q[1..].iter().all(|criterion| !r.idea.contains(criterion)));
            assert!(r.settings.unwrap().prior.is_empty());
        }
    }
}

#[cfg(test)]
#[path = "first_breath_http_tests.rs"]
mod http_tests;

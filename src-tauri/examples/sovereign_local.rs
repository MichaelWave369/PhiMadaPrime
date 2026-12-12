//! Opt-in integration check. Only synthetic inputs, new temporary profile,
//! two explicitly selected installed models and fixed loopback. No downloads.
use phimadaprime::{
    dream_history::{self as history, Request},
    local_runtime::{self as local, Prior, Settings},
    office_admission::{Lane, OfficeAdmission, Outcome},
    round_runtime,
    round_table::{self as bus, Action, Event},
    DeviceMode,
};
use serde_json::json;
use std::{
    env, fs,
    time::{Instant, SystemTime, UNIX_EPOCH},
};

fn id(n: usize) -> String {
    format!("f0369000-0000-4000-8000-{n:012}")
}
fn main() -> Result<(), String> {
    let names: Vec<_> = env::args().skip(1).collect();
    if names.len() != 2 {
        return Err("Specify two local completion tags for the isolated CPU test.".into());
    }
    let inventory = local::inventory()?;
    let pins: Vec<_> = names
        .iter()
        .map(|n| {
            inventory
                .iter()
                .find(|m| m["name"] == *n)
                .and_then(|m| m["digest"].as_str())
                .ok_or("Selected tag not installed.")
        })
        .collect::<Result<_, _>>()?;
    if pins[0] == pins[1] {
        return Err("Use two different model manifests.".into());
    }
    let root = env::temp_dir().join(format!(
        "phimada-live-{}-{}",
        std::process::id(),
        SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos()
    ));
    fs::create_dir(&root).map_err(|_| "Cannot create isolated test profile.")?;
    let a = OfficeAdmission::default();
    let mut samples = vec![];
    let mut prior = None;
    for i in 0..6 {
        let j = i % 2;
        let req = Request {
            session_id: id(0),
            role: "brainc".into(),
            model: names[j].clone(),
            idea: if i == 1 {
                "In one sentence, recall the color from my previous message."
            } else {
                "The notebook is blue. Reply with only the color of the notebook."
            }
            .into(),
            output_tokens: 2048,
            mode: DeviceMode::Cpu,
            settings: Some(Settings {
                digest: pins[j].into(),
                context: 4096,
                temperature_tenths: 0,
                conversation: true,
                instructions: String::new(),
                prior: if i == 1 {
                    prior.take().into_iter().collect()
                } else {
                    vec![]
                },
            }),
        };
        let mut stream = String::new();
        let mut deltas = 0;
        let response = local::run(&root, &a, &id(1 + i), req.clone(), |s| {
            stream.push_str(&s);
            deltas += 1;
        })?;
        if response["job_receipt"]["outcome"] != "succeeded" {
            return Err(format!("Generation failed: {}", response["error"]));
        }
        let result = &response["result"];
        if stream.is_empty()
            || result["response"] != stream
            || result["observed_model_digest"] != pins[j]
            || result["dispatch_authority"] != false
            || result["merge_authority"] != false
        {
            return Err("Stream verification failed.".into());
        }
        let start = Instant::now();
        let saved = history::recover(&root, &id(1 + i))?;
        let replay_us = start.elapsed().as_micros();
        if saved["finish"]["data"]["proposal"] != *result {
            return Err("Replay differs.".into());
        }
        if i == 0 {
            prior = Some(Prior {
                job_id: id(1),
                finish_sha256: saved["finish"]["sha256"].as_str().unwrap().to_owned(),
            });
            if history::reserve(&root, &id(1), req).is_ok() {
                return Err("Duplicate request was admitted.".into());
            }
        }
        samples.push(json!({"model":names[j],"digest":pins[j],"runtime":result["runtime"],"deltas":deltas,"completion":result["completion"],"raw_replayed":true,"replay_us":replay_us,"selected_context":i==1,"contains_expected_word":stream.to_ascii_lowercase().contains("blue")}));
    }
    let mut view = history::stage_review(
        &root,
        &id(1),
        "Compare paper and digital notebooks for field notes.",
    )?;
    let mut refs = vec![];
    let mut participants = vec![];
    for (i,(role,prompt)) in [
        ("ori:analyst","Give one reason for each option and one assumption. Use two sentences."),
        ("ori:scientist","Independently suggest one simple comparison and an uncertainty. Use two sentences."),
        ("ori:skeptic","Critique both suggestions, cite their event numbers and state one open question. Use three sentences.")
    ].iter().enumerate(){
        let j=i%2;
        let job=a.begin(&root,Lane::Ollama,&id(10+i))?;
        let request=bus::reserve(&root,&view.id,&view.head,id(10+i),role.to_string(),names[j].clone(),prompt.to_string(),if i==2{refs.clone()}else{vec![]})?;
        let c=round_runtime::run(role,&names[j],&request.packet,"",None,&||false).map_err(|e|e.message)?;
        if c.fingerprint.as_deref()!=Some(pins[j]) || c.text.trim().is_empty(){return Err("Unattributed contribution.".into());}
        participants.push(json!({"role":role,"model":names[j],"digest":c.fingerprint,"completion":c.completion,"bytes":c.text.len(),"refs":if i==2{refs.clone()}else{vec![]}}));
        view=bus::finish(&root,&view.id,request.turn,job.finish(Outcome::Succeeded)?,Some(c))?;
        let last=view.rows.last().unwrap();
        if !matches!(last.event,Event::Finished{..}){return Err("Missing turn.".into());}
        refs.push(last.seq);
    }
    view = bus::apply(
        &root,
        &view.id,
        &view.head,
        Action::Checkpoint {
            text: "Transport test only. Await human review.".into(),
        },
    )?;
    let reopened = bus::open(&root, &view.id)?;
    if reopened.head != view.head || reopened.pending.is_some() {
        return Err("Round Table replay failed.".into());
    }
    let cancel_request = Request {
        session_id: id(0),
        role: "brainc".into(),
        model: names[0].clone(),
        idea: "Count from one to two hundred in words.".into(),
        output_tokens: 2048,
        mode: DeviceMode::Cpu,
        settings: Some(Settings {
            digest: pins[0].into(),
            context: 4096,
            temperature_tenths: 0,
            conversation: true,
            instructions: String::new(),
            prior: vec![],
        }),
    };
    let mut stopped = None;
    let res = local::run(&root, &a, &id(40), cancel_request, |_| {
        if stopped.is_none() {
            a.cancel(&root, &id(40)).unwrap();
            stopped = Some(Instant::now());
        }
    })?;
    let cancel_ms = stopped
        .ok_or("No streaming callback before cancellation.")?
        .elapsed()
        .as_millis();
    if res["result"] != serde_json::Value::Null
        || res["job_receipt"]["outcome"] != "canceled_provider_unconfirmed"
        || !history::recover(&root, &id(40))?["finish"]["data"]["proposal"].is_null()
    {
        return Err("Canceled text was committed.".into());
    }
    println!("{}",serde_json::to_string_pretty(&json!({"schema":"phimada.sovereign.live-local.v1","host_os":env::consts::OS,"cpu_request":true,"desktop_verified":false,"wavelab_verified":false,"samples":samples,"round":participants,"replay_head":reopened.head,"authority":"none","human_review":"pending","cancel_to_receipt_ms":cancel_ms,"cancel_outcome":res["job_receipt"]["outcome"]})).unwrap());
    fs::remove_dir_all(root).map_err(|_| "Temporary fixture cleanup failed.".to_string())
}

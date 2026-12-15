//! First-day loopback contract. Temporary office, synthetic model and RAM.
//! Never contacts the operator's Ollama instance or requests a real inference.
use super::*;
use crate::{
    local_runtime::FIXTURE_PORT,
    office_admission::{Lane, Outcome},
    shift_resources::{assess, Sample},
};
use serde_json::{json, Value};
use std::{
    io::{BufRead, BufReader, Read, Write},
    net::TcpListener,
    sync::{atomic::{AtomicBool, Ordering}, Arc},
    thread,
    time::{Duration, SystemTime, UNIX_EPOCH},
};

const JOB: &str = "f1110000-cccc-4000-8000-123456789abc";
const SESSION: &str = "fb110100-aaaa-4000-8000-123456789abc";

fn exercise() -> Test {
    // Same camelCase fields as the browser payload.
    serde_json::from_value(json!({
        "desk":1, "role":"brainc", "model":"fixture:local",
        "profile":"a".repeat(64), "session":SESSION, "digest":"c".repeat(64),
        "budget":{"modelBytes":1024, "ramGib":4, "vramGib":0}
    })).unwrap()
}

fn memory(t: &Test) -> Result<Sample, String> {
    assess(t.budget, Some((16_u64 << 30, 32_u64 << 30)), None)
}

// Read the actual HTTP request, including any body split over multiple reads.
// The server accepts connections only while the scoped test is running.
fn service(listener: TcpListener, done: Arc<AtomicBool>, mode: &str) -> Vec<String> {
    let mut seen = Vec::new();
    let mut generated = false;
    while !done.load(Ordering::Acquire) {
        let mut socket = match listener.accept() {
            Ok((s,_)) => s,
            Err(e) if e.kind()==std::io::ErrorKind::WouldBlock => {
                thread::sleep(Duration::from_millis(5));
                continue;
            }
            Err(e) => panic!("{e}"),
        };
        socket.set_nonblocking(false).unwrap();
        socket.set_read_timeout(Some(Duration::from_secs(5))).unwrap();
        let mut reader = BufReader::new(&socket);
        let mut line = String::new();
        reader.read_line(&mut line).unwrap();
        let request = line.split_whitespace().take(2).collect::<Vec<_>>().join(" ");
        let mut length: usize = 0;
        loop {
            line.clear();
            assert!(reader.read_line(&mut line).unwrap() > 0);
            if line == "\r\n" { break; }
            if let Some(v) = line.to_ascii_lowercase().strip_prefix("content-length:") {
                length = v.trim().parse().unwrap();
            }
        }
        assert!(length < 16 * 1024);
        let mut data = vec![0;length];
        reader.read_exact(&mut data).unwrap();
        let body: Value = if data.is_empty() { Value::Null }
            else { serde_json::from_slice(&data).unwrap() };
        let response = match request.as_str() {
            "GET /api/tags" => {
                let tag = if generated && mode == "drift" { "d" } else { "c" };
                json!({"models":[{"name":"fixture:local","size":1024,"digest":tag.repeat(64)}]}).to_string()
            }
            "POST /api/show" => {
                assert_eq!(body, json!({"model":"fixture:local"}));
                if mode == "unsupported" { json!({"capabilities":["embedding"]}).to_string() }
                else { json!({"capabilities":["completion"]}).to_string() }
            }
            "POST /api/generate" => {
                assert!(!generated);
                generated = true;
                assert_eq!(body["model"], "fixture:local");
                assert_eq!(body["prompt"], exercise().request().unwrap().idea);
                assert_eq!(body["stream"], true);
                assert_eq!(body["options"]["num_predict"], 2048);
                assert!(body.get("tools").is_none());
                let first = json!({"model":"fixture:local","done":false,"response":format!("FB-{SESSION} ")});
                let last = json!({"model":"fixture:local","response":"10","done":true,
                    "done_reason":"stop","eval_count":2,"eval_duration":500000000});
                if mode == "truncated" { format!("{first}\n") }
                else { format!("{first}\n{last}\n") }
            }
            "GET /api/ps" => json!({"models":[]}).to_string(),
            _ => panic!("Unexpected request {request}"),
        };
        seen.push(request);
        write!(socket,"HTTP/1.1 200 OK\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",response.len(),response).unwrap();
    }
    seen
}

fn with_office(mode: &str, run: impl FnOnce(&Path,&WorkingOffice,u64,&OfficeAdmission)) -> Vec<String> {
    let root = std::env::temp_dir().join(format!("first-day-{mode}-{}-{}",std::process::id(),
        SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos()));
    std::fs::create_dir(&root).unwrap();
    let office = WorkingOffice::default();
    office.set_enabled(true).unwrap();
    let epoch = office.working_epoch().unwrap();
    let listener = TcpListener::bind("127.0.0.1:0").unwrap();
    listener.set_nonblocking(true).unwrap();
    let port = listener.local_addr().unwrap().port();
    let done = Arc::new(AtomicBool::new(false));
    struct Guard(Arc<AtomicBool>);
    impl Drop for Guard {
        fn drop(&mut self) {
            FIXTURE_PORT.with(|p| p.set(None));
            self.0.store(true, Ordering::Release);
        }
    }
    let seen = thread::scope(|scope| {
        let server = scope.spawn(|| service(listener, done.clone(), mode));
        let guard = Guard(done.clone());
        FIXTURE_PORT.with(|p| p.set(Some(port)));
        run(&root, &office, epoch, &OfficeAdmission::default());
        drop(guard);
        server.join().unwrap()
    });
    std::fs::remove_dir_all(root).unwrap();
    seen
}

#[test]
fn preview_checks_slot_capacity_revocation_and_model_without_generation() {
    let seen = with_office("unsupported", |root,office,epoch,admission| {
        let job = admission.begin(root,Lane::Foundry,JOB).unwrap();
        assert!(preview(root,office,epoch,admission,exercise(),memory).unwrap_err().contains("slot"));
        job.finish(Outcome::Succeeded).unwrap();
        let low = |t:&Test| assess(t.budget,Some((100,200)),None);
        assert!(preview(root,office,epoch,admission,exercise(),low).unwrap_err().contains("RAM"));
        assert!(preview(root,office,epoch,admission,exercise(),memory).unwrap_err().contains("completion"));
        let refused = probe(root,office,epoch,admission,SESSION,exercise(),|_| Ok(())).unwrap();
        assert_eq!(refused["job_receipt"]["outcome"],"failed");
        assert!(dream_history::list(root,None).unwrap().is_empty());
        office.set_enabled(false).unwrap();
        assert!(preview(root,office,epoch,admission,exercise(),memory).is_err());
    });
    assert_eq!(seen, ["GET /api/tags","POST /api/show","GET /api/tags","POST /api/show"]);
}

#[test]
fn preview_to_stream_to_saved_review_and_restart() {
    let seen = with_office("success", |root,office,epoch,admission| {
        let info = preview(root,office,epoch,admission,exercise(),memory).unwrap();
        assert_eq!(info["free_slots"],64);
        assert_eq!(info["session"],SESSION);
        assert_eq!(info["authority"],"none");
        assert!(dream_history::list(root,None).unwrap().is_empty());
        assert!(admission.status(root).unwrap().last_receipt.is_none());
        let reply=probe(root,office,epoch,admission,JOB,exercise(),|_| Ok(())).unwrap();
        assert_eq!(reply["job_receipt"]["outcome"],"succeeded");
        assert_eq!(reply["result"]["response"],format!("FB-{SESSION} 10"));
        assert_eq!(reply["result"]["merge_authority"],false);
        assert_eq!(reply["result"]["dispatch_authority"],false);
        assert!(OfficeAdmission::default().status(root).unwrap().active.is_none());
        let saved=dream_history::recover(root,JOB).unwrap();
        assert_eq!(saved["finish"]["data"]["proposal"],reply["result"]);
        let review=dream_history::stage_review(root,JOB,"Check this answer").unwrap();
        assert!(review.objective.contains(saved["finish"]["sha256"].as_str().unwrap()));
        assert_eq!(crate::round_table::open(root,JOB).unwrap().objective,review.objective);
        assert!(preview(root,office,epoch,admission,exercise(),memory).is_err());
        assert_eq!(dream_history::list(root,None).unwrap().len(),1);
    });
    assert_eq!(seen.iter().filter(|p| *p=="POST /api/generate").count(),1);
    assert_eq!(seen.last().unwrap(),"GET /api/ps");
}

#[test]
fn broken_stream_and_changed_identity_never_reach_review() {
    for mode in ["truncated","drift"] {
        let seen=with_office(mode, |root,office,epoch,admission| {
            let reply=probe(root,office,epoch,admission,JOB,exercise(),|_| Ok(())).unwrap();
            assert_eq!(reply["job_receipt"]["outcome"],"failed");
            assert!(reply["result"].is_null());
            let saved=dream_history::recover(root,JOB).unwrap();
            assert!(saved["finish"]["data"]["proposal"].is_null());
            assert!(dream_history::stage_review(root,JOB,"Check answer").is_err());
            assert!(admission.status(root).unwrap().active.is_none());
        });
        assert_eq!(seen.iter().filter(|p| *p=="POST /api/generate").count(),1);
    }
}

#[test]
fn staffing_checks_only_tags_and_show() {
    for mode in ["local", "unsupported"] {
        let seen = with_office(mode, |root, _, _, _| {
            let models = crate::local_runtime::staffing_inventory().unwrap();
            assert_eq!(models.len(), 1);
            assert_eq!(models[0]["compatible"], mode == "local");
            assert!(dream_history::list(root, None).unwrap().is_empty());
        });
        assert_eq!(seen, ["GET /api/tags", "POST /api/show"]);
    }
}

//! Opt in only on a disposable machine where Ollama is stopped. Binding
//! the production loopback port must succeed before any requests are issued.
use phimadaprime::{
    local_runtime::social, office_admission::OfficeAdmission, working_office::WorkingOffice,
};
use serde_json::json;
use std::{
    io::{BufRead, BufReader, Read, Write},
    net::TcpListener,
    thread,
};

#[test]
#[ignore = "uses an exclusive synthetic loopback Ollama fixture"]
fn synthetic_pub_turn() {
    let listener = TcpListener::bind("127.0.0.1:11434").expect("leave existing Ollama alone");
    let root = std::env::temp_dir().join(format!("social-fixture-{}", std::process::id()));
    std::fs::create_dir(&root).unwrap();
    let office = WorkingOffice::default();
    office.set_enabled(true).unwrap();
    let admission = OfficeAdmission::default();
    let request = || {
        serde_json::from_value(json!({"desk":1,"model":"fixture","digest":"a".repeat(64),
        "voice":0,"topic":0,"humor":1,"budget":64}))
        .unwrap()
    };
    for changed in [false, true] {
        let server = listener.try_clone().unwrap();
        let fixture = thread::spawn(move || {
            for (i, endpoint) in ["tags", "show", "generate", "tags"].iter().enumerate() {
                let (mut stream, _) = server.accept().unwrap();
                let mut r = BufReader::new(&stream);
                let mut header = String::new();
                while !header.ends_with("\r\n\r\n") {
                    assert!(r.read_line(&mut header).unwrap() > 0);
                }
                assert!(header.contains(&format!("/api/{endpoint} ")));
                let len = header
                    .to_lowercase()
                    .lines()
                    .find_map(|l| {
                        l.strip_prefix("content-length: ")
                            .and_then(|n| n.parse().ok())
                    })
                    .unwrap_or(0);
                let mut body = vec![0; len];
                r.read_exact(&mut body).unwrap();
                let out=match *endpoint{
                    "tags"=>json!({"models":[{"name":"fixture","digest":if changed&&i==3{"b".repeat(64)}else{"a".repeat(64)},"size":123}]}).to_string(),
                    "show"=>json!({"capabilities":["completion"]}).to_string(),
                    _=>{
                        let req:serde_json::Value=serde_json::from_slice(&body).unwrap();
                        assert_eq!(req["options"]["num_predict"],64);
                        format!("{}\n{}\n",json!({"model":"fixture","response":"synthetic","done":false}),
                            json!({"model":"fixture","response":"","done":true,"done_reason":"stop","eval_count":1}))
                    }
                };
                write!(stream,"HTTP/1.1 200 OK\r\nContent-Type: application/x-ndjson\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",out.len(),out).unwrap();
            }
        });
        let id = if changed {
            "12345678-1234-1234-1234-123456789012"
        } else {
            "12345678-1234-1234-1234-123456789011"
        };
        let out = social::run(
            &root,
            &admission,
            &office,
            office.working_epoch().unwrap(),
            id,
            request(),
            || Some(8 << 30),
        )
        .unwrap();
        assert_eq!(out["result"].is_null(), changed, "{out}");
        if !changed {
            assert_eq!(out["result"]["text"], "synthetic");
        }
        assert_eq!(out["job_receipt"]["job_id"], id);
        fixture.join().unwrap();
    }
    std::fs::remove_dir_all(root).unwrap();
}

//! Native planning-only boundary. No repository writes, tool calls, or shell.
use reqwest::blocking::{Client, Response};
use serde::{Deserialize, Serialize};
use serde_json::json;
use std::{io::Read, time::Duration};

const BASE: &str = "http://127.0.0.1:11434";
const MAX_BODY: u64 = 1024 * 1024;
const MAX_IDEA: usize = 8192;

#[derive(Debug, Deserialize)]
struct Tags { models: Vec<Model> }
#[derive(Debug, Deserialize)]
struct Model {
    name: String,
    size: u64,
    digest: String,
    #[serde(default)]
    remote_host: Option<String>,
    #[serde(default)]
    remote_model: Option<String>,
}
#[derive(Debug, Deserialize)]
struct Generation { model: String, response: String, done: bool }
#[derive(Debug, Serialize)]
pub struct PlanningReceipt {
    pub classification: &'static str,
    pub model: String,
    pub role: String,
    pub response: String,
    pub dispatch_authority: bool,
    pub merge_authority: bool,
}

fn role_prompt(role: &str) -> Option<&'static str> {
    match role {
        "vessie" => Some("Interface, experience, accessibility and embodiment"),
        "gaia" => Some("Systems, dependencies, environment and resources"),
        "brainc" => Some("Architecture, tradeoffs, feasibility and strategy"),
        "pocketbrain" => Some("Concise operational summaries and next steps"),
        _ => None,
    }
}

fn usable(model: &Model) -> bool {
    !model.name.is_empty() && model.name.len() <= 160 &&
    !model.name.to_ascii_lowercase().ends_with(":cloud") &&
    !model.name.to_ascii_lowercase().contains("-cloud") &&
    model.size > 0 && model.digest.len() == 64 &&
    model.digest.bytes().all(|b| b.is_ascii_hexdigit()) &&
    model.remote_host.as_deref().unwrap_or("").is_empty() &&
    model.remote_model.as_deref().unwrap_or("").is_empty()
}

fn bounded_json<T: serde::de::DeserializeOwned>(response: Response) -> Result<T, String> {
    if !response.status().is_success() { return Err("Ollama returned an unsuccessful HTTP status.".into()); }
    let mut bytes = Vec::new();
    response.take(MAX_BODY + 1).read_to_end(&mut bytes)
        .map_err(|_| "Unable to read bounded Ollama response.")?;
    if bytes.len() as u64 > MAX_BODY { return Err("Ollama response exceeded the size limit.".into()); }
    serde_json::from_slice(&bytes).map_err(|_| "Invalid Ollama response.".into())
}

fn client(timeout: Duration) -> Result<Client, String> {
    Client::builder().no_proxy().redirect(reqwest::redirect::Policy::none())
        .connect_timeout(Duration::from_secs(3)).timeout(timeout).build()
        .map_err(|_| "Unable to initialize local Ollama client.".into())
}

fn tags(client: &Client, base: &str) -> Result<Tags, String> {
    bounded_json(client.get(format!("{base}/api/tags")).send()
        .map_err(|_| "Ollama model inventory unavailable. Start Ollama and retry.")?)
}

pub fn list_models() -> Result<Vec<String>, String> {
    let mut names: Vec<_> = tags(&client(Duration::from_secs(10))?, BASE)?.models
        .into_iter().filter(usable).map(|m| m.name).collect();
    names.sort(); names.dedup(); names.truncate(100);
    Ok(names)
}

fn validate(role: &str, idea: &str) -> Result<&'static str, String> {
    let scope = role_prompt(role).ok_or("Unknown ThinkTank role.")?;
    if idea.trim().is_empty() || idea.len() > MAX_IDEA { return Err("Idea must contain 1–8192 UTF-8 bytes.".into()); }
    Ok(scope)
}

pub fn plan(role: String, model: String, idea: String) -> Result<PlanningReceipt, String> {
    plan_at(BASE, role, model, idea)
}

fn plan_at(base: &str, role: String, model: String, idea: String) -> Result<PlanningReceipt, String> {
    let scope = validate(&role, &idea)?;
    let http = client(Duration::from_secs(180))?;
    if !tags(&http, base)?.models.iter().any(|m| usable(m) && m.name == model) {
        return Err("Select an installed, non-cloud-labeled model from the current inventory.".into());
    }
    let body = json!({
        "model":model, "stream":false, "keep_alive":0,
        "system":format!("You are a planning assistant for PhiMadaPrime's {role} role ({scope}). Produce a concise feasibility analysis, assumptions, milestones, tests, and approval boundaries. You have no tools, execution or merge authority. Do not claim any repository was inspected or modified. Your output is an unverified proposal."),
        "prompt":idea,
        "options":{"num_predict":1024,"num_ctx":4096}
    });
    let result: Generation = bounded_json(http.post(format!("{base}/api/generate")).json(&body).send()
        .map_err(|_| "Ollama generation unavailable or timed out.")?)?;
    if !result.done || result.model != model || result.response.trim().is_empty() {
        return Err("Incomplete or mismatched model response.".into());
    }
    Ok(PlanningReceipt { classification:"OLLAMA_RESPONSE_UNVERIFIED_PROPOSAL", model, role,
        response:result.response, dispatch_authority:false, merge_authority:false })
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::{io::{Read, Write}, net::TcpListener, thread};
    fn tag(name: &str, size: u64) -> Model {
        Model { name:name.into(), size, digest:"a".repeat(64),remote_host:None,remote_model:None }
    }
    #[test] fn local_inventory_filter() {
        assert!(usable(&tag("qwen3:4b", 1024)));
        assert!(!usable(&tag("qwen:cloud", 1024)));
        assert!(!usable(&tag("qwen3:4b", 0)));
        let mut m = tag("qwen3:4b", 1024); m.remote_host=Some("external".into());
        assert!(!usable(&m));
    }
    #[test] fn invalid_role_and_input() {
        assert!(validate("shell","idea").is_err());
        assert!(validate("brainc"," ").is_err());
        assert!(validate("brainc",&"x".repeat(MAX_IDEA+1)).is_err());
        assert!(validate("brainc","design a component").is_ok());
    }
    #[test] fn actual_http_exchange_with_mock_server() {
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let base=format!("http://{}", listener.local_addr().unwrap());
        let worker=thread::spawn(move || {
            for (path, body) in [
                ("GET /api/tags", json!({"models":[{"name":"qwen3:4b","size":42,"digest":"a".repeat(64)}]})),
                ("POST /api/generate", json!({"model":"qwen3:4b","response":"A plan, not a job.","done":true}))
            ] {
                let (mut socket,_) = listener.accept().unwrap();
                socket.set_read_timeout(Some(Duration::from_secs(5))).unwrap();
                let mut request=Vec::new(); let mut buf=[0;4096];
                loop {
                    let n=socket.read(&mut buf).unwrap(); assert!(n>0); request.extend_from_slice(&buf[..n]);
                    if let Some(end)=request.windows(4).position(|x|x==b"\r\n\r\n") {
                        let header=String::from_utf8_lossy(&request[..end]);
                        let len=header.lines().find_map(|line| {let (k,v)=line.split_once(':')?; if k.eq_ignore_ascii_case("content-length") {v.trim().parse::<usize>().ok()} else {None}}).unwrap_or(0);
                        if request.len()>=end+4+len {break}
                    }
                }
                let request=String::from_utf8_lossy(&request);
                assert!(request.starts_with(path));
                if path.starts_with("POST") {assert!(request.contains("\"stream\":false"));assert!(!request.contains("\"tools\""));}
                let body=body.to_string();
                write!(socket,"HTTP/1.1 200 OK\r\nContent-Length: {}\r\nContent-Type: application/json\r\nConnection: close\r\n\r\n{}",body.len(),body).unwrap();
            }
        });
        let r=plan_at(&base,"brainc".into(),"qwen3:4b".into(),"First mission".into()).unwrap();
        assert_eq!(r.response,"A plan, not a job.");
        assert!(!r.dispatch_authority && !r.merge_authority);
        worker.join().unwrap();
    }
}

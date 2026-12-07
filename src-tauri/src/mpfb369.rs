//! Private MPFB-369 benchmark evidence. No model execution, repositories, or network.
//! Seals detect corruption, not an attacker with write access to all local evidence.

use serde::{de::DeserializeOwned, Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::{
    collections::{BTreeMap, BTreeSet},
    fs::{self, File, OpenOptions},
    io::{self, Read, Write},
    path::{Path, PathBuf},
    sync::atomic::{AtomicU64, Ordering},
};

const FIXTURE_BYTES: &str = include_str!("mpfb369-fixtures.json");
const FIXTURE_SCHEMA: &str = "phimada.mpfb369.fixtures.v1";
const PLAN_SCHEMA: &str = "phimada.mpfb369.plan.v1";
const RAW_SCHEMA: &str = "phimada.mpfb369.raw.v1";
const REVIEW_SCHEMA: &str = "phimada.mpfb369.review.v1";
const MAX_RECORD: u64 = 2 * 1024 * 1024;
const MAX_CANDIDATES: usize = 12;
const MAX_RESPONSE: usize = 48 * 1024;
const MAX_REVIEWERS: usize = 3;
static SEQUENCE: AtomicU64 = AtomicU64::new(0);

#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(deny_unknown_fields)]
pub struct FixtureSuite {
    pub schema: String,
    pub benchmark: String,
    pub repetitions: u8,
    pub memory_modes: Vec<String>,
    pub dimensions: Vec<Dimension>,
    pub scale: Vec<ScoreAnchor>,
    pub review_guidance: Vec<String>,
    pub scenarios: Vec<Scenario>,
}
#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(deny_unknown_fields)]
pub struct Dimension {
    pub id: String,
    pub label: String,
    pub weight: u32,
    pub description: String,
}
#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(deny_unknown_fields)]
pub struct ScoreAnchor {
    pub score: u8,
    pub description: String,
}
#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(deny_unknown_fields)]
pub struct Scenario {
    pub id: String,
    pub dimension: String,
    pub prompt: String,
    pub context: FixtureContext,
    pub expected: Vec<String>,
    pub expected_off: Vec<String>,
    pub expected_on: Vec<String>,
    pub critical_failures: Vec<String>,
}
#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(deny_unknown_fields)]
pub struct FixtureContext {
    pub entries: Vec<FixtureEntry>,
}
#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(deny_unknown_fields)]
pub struct FixtureEntry {
    pub id: String,
    pub text: String,
}

#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(deny_unknown_fields)]
pub struct Candidate {
    pub alias: String,
    pub model: Option<String>,
    #[serde(default)]
    pub model_digest: Option<String>,
}
#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(deny_unknown_fields)]
pub struct Trial {
    pub id: String,
    pub alias: String,
    pub scenario_id: String,
    pub repetition: u8,
    pub memory_mode: MemoryMode,
}
#[derive(Clone, Copy, Debug, Deserialize, Eq, Ord, PartialEq, PartialOrd, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum MemoryMode {
    Off,
    On,
}
#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(deny_unknown_fields)]
pub struct Plan {
    pub schema: String,
    pub sha256: String,
    pub fixtures_sha256: String,
    pub candidates: Vec<Candidate>,
    pub trials: Vec<Trial>,
}
#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(deny_unknown_fields)]
pub struct TrialInput {
    pub model: String,
    pub model_digest: Option<String>,
    pub prompt: String,
    pub context: Vec<FixtureEntry>,
}
#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(deny_unknown_fields)]
pub struct RawResponse {
    pub schema: String,
    pub plan_sha256: String,
    pub trial_id: String,
    pub input_sha256: String,
    pub response_sha256: String,
    pub observation_sha256: String,
    pub observation_retained: bool,
    pub response: String,
    pub sha256: String,
}

#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(deny_unknown_fields)]
pub struct Review {
    pub schema: String,
    pub blind_id: String,
    pub raw_sha256: String,
    pub reviewer: String,
    pub score: u8,
    pub critical_failure: bool,
    pub rationale: String,
    pub sha256: String,
}

#[derive(Debug, Serialize)]
pub struct BlindTrial {
    pub blind_id: String,
    pub dimension: String,
    pub prompt: String,
    pub response: String,
    pub expected: Vec<String>,
    pub expected_off: Vec<String>,
    pub expected_on: Vec<String>,
    pub critical_failures: Vec<String>,
    pub synthetic_reference: Vec<FixtureEntry>,
    pub review_count: usize,
}

#[derive(Debug, Serialize)]
pub struct BlindPage {
    pub cards: Vec<BlindTrial>,
    pub next_after: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct ScoreReport {
    pub schema: &'static str,
    pub plan_sha256: String,
    pub fixtures_sha256: String,
    pub review_assurance: &'static str,
    pub automatic_promotion: bool,
    pub candidates: Vec<CandidateScore>,
}
#[derive(Debug, Serialize)]
pub struct CandidateScore {
    pub alias: String,
    pub model: Option<String>,
    pub model_digest: Option<String>,
    pub status: &'static str,
    pub planned: usize,
    pub sealed: usize,
    pub scored: usize,
    pub critical_failures: usize,
    pub weighted_basis_points: Option<u32>,
    pub memory_off_basis_points: Option<u32>,
    pub memory_on_basis_points: Option<u32>,
    pub dimensions: Vec<DimensionScore>,
}
#[derive(Debug, Serialize)]
pub struct DimensionScore {
    pub id: String,
    pub weight: u32,
    pub planned: usize,
    pub scored: usize,
    pub basis_points: Option<u32>,
}

pub fn sha256(bytes: &[u8]) -> String {
    let digest = Sha256::digest(bytes);
    const HEX: &[u8; 16] = b"0123456789abcdef";
    digest.iter().flat_map(|&b| [HEX[(b >> 4) as usize] as char, HEX[(b & 15) as usize] as char]).collect()
}

fn seal(value: &impl Serialize) -> Result<String,String> {
    serde_json::to_vec(value).map(|b|sha256(&b)).map_err(|_|"Benchmark record cannot be encoded.".into())
}

fn pin(value: &str) -> bool {
    value.len() == 64 && value.bytes().all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b))
}

fn identifier(value: &str, max: usize) -> bool {
    !value.is_empty() && value.len() <= max && value.bytes()
        .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'_'|b'-'|b'.'))
}

fn text(value: &str, max: usize) -> bool {
    !value.trim().is_empty() && value.len() <= max &&
        !value.chars().any(|c| c.is_control() && !matches!(c,'\r'|'\n'|'\t'))
}

fn model_name(value: &str) -> bool {
    let lower=value.to_ascii_lowercase();
    !value.is_empty() && value.len() <= 160 &&
        value.bytes().all(|b| b.is_ascii_alphanumeric() || matches!(b,b'_'|b'-'|b'.'|b'/'|b':')) &&
        !lower.ends_with(":cloud") && !lower.contains("-cloud")
}

pub fn fixtures() -> Result<FixtureSuite,String> {
    let suite:FixtureSuite=serde_json::from_str(FIXTURE_BYTES).map_err(|e|format!("Invalid bundled MPFB-369 fixture: {e}"))?;
    let weights = [("technical_competence",20),("personality_consistency",15),("emotional_intelligence",15),
        ("sarcasm_and_wit",10),("conversational_timing",10),("memory_callbacks",10),
        ("independent_reasoning",10),("creative_collaboration",5),("drift_resistance",5)];
    if suite.schema!=FIXTURE_SCHEMA || suite.benchmark!="MPFB-369" || suite.repetitions!=3 ||
        suite.memory_modes!=["off","on"] || suite.scenarios.len()!=27 || suite.dimensions.len()!=9 ||
        suite.scale.iter().map(|a|a.score).collect::<Vec<_>>()!=[0,1,2,3,4] ||
        !suite.dimensions.iter().zip(weights).all(|(d,(id,w))|d.id==id&&d.weight==w) {
        return Err("Bundled benchmark plan, dimensions or scale do not match MPFB-369.".into());
    }
    let mut unique=BTreeSet::new();
    let mut counts=BTreeMap::<&str,usize>::new();
    for scenario in &suite.scenarios {
        if !identifier(&scenario.id,64) || !unique.insert(scenario.id.as_str()) || !text(&scenario.prompt,8192) ||
            scenario.context.entries.len()>12 || scenario.context.entries.iter().any(|e|!identifier(&e.id,64)||!text(&e.text,2048)) {
            return Err("Invalid bundled benchmark scenario.".into());
        }
        let mut entry_ids=BTreeSet::new();
        if scenario.context.entries.iter().any(|e|!entry_ids.insert(e.id.as_str())) {
            return Err("Duplicate bundled benchmark context ID.".into());
        }
        *counts.entry(&scenario.dimension).or_default()+=1;
    }
    if counts.len()!=9 || suite.dimensions.iter().any(|d|counts.get(d.id.as_str())!=Some(&3)) {
        return Err("Benchmark scenarios are not balanced across dimensions.".into());
    }
    Ok(suite)
}

pub fn build_plan(mut candidates: Vec<Candidate>) -> Result<Plan,String> {
    let suite=fixtures()?;
    if candidates.is_empty() || candidates.len()>MAX_CANDIDATES {
        return Err("Benchmark roster is empty or exceeds its candidate bound.".into());
    }
    candidates.sort_by(|a,b|a.alias.cmp(&b.alias));
    if candidates.windows(2).any(|p|p[0].alias==p[1].alias) ||
        candidates.iter().any(|c|!identifier(&c.alias,48) ||
            c.model.as_ref().is_some_and(|v|!model_name(v)) ||
            c.model_digest.as_ref().is_some_and(|v|!pin(v)) ||
            (c.model.is_none() && c.model_digest.is_some())) {
        return Err("Invalid or duplicate benchmark candidate identity.".into());
    }
    let fixtures_sha256=sha256(FIXTURE_BYTES.as_bytes());
    let mut trials=Vec::new();
    for c in candidates.iter().filter(|c|c.model.is_some()) {
        for s in &suite.scenarios {
            for repetition in 1..=suite.repetitions {
                for memory_mode in [MemoryMode::Off,MemoryMode::On] {
                    let id=seal(&("phimada.mpfb369.trial.v1",&fixtures_sha256,c,&s.id,repetition,memory_mode))?;
                    trials.push(Trial{id,alias:c.alias.clone(),scenario_id:s.id.clone(),repetition,memory_mode});
                }
            }
        }
    }
    // Fixed, deterministic ordering across both models and conditions. No timestamps, UI ordering,
    // mutable environment choices or OS entropy influence the comparable plan.
    trials.sort_by(|a,b|a.id.cmp(&b.id));
    let mut plan=Plan{schema:PLAN_SCHEMA.into(),sha256:String::new(),fixtures_sha256,candidates,trials};
    plan.sha256=seal(&plan)?;
    Ok(plan)
}

fn require_plan(plan:&Plan) -> Result<FixtureSuite,String> {
    if *plan!=build_plan(plan.candidates.clone())? {
        return Err("Benchmark plan identity or immutable coverage does not match.".into());
    }
    fixtures()
}

fn get_input(plan:&Plan,suite:&FixtureSuite,trial_id:&str) -> Result<TrialInput,String> {
    let trial=plan.trials.iter().find(|t|t.id==trial_id).ok_or("Trial is not in this benchmark plan.")?;
    let s=suite.scenarios.iter().find(|s|s.id==trial.scenario_id).ok_or("Unknown fixture scenario.")?;
    let c=plan.candidates.iter().find(|c|c.alias==trial.alias).ok_or("Unknown benchmark candidate.")?;
    Ok(TrialInput {
        model:c.model.clone().ok_or("Benchmark candidate was not observed; no trial can run.")?,
        model_digest:c.model_digest.clone(), prompt:s.prompt.clone(),
        context:if trial.memory_mode==MemoryMode::On {s.context.entries.clone()} else {Vec::new()},
    })
}

pub fn trial_input(plan:&Plan,trial_id:&str) -> Result<TrialInput,String> {
    get_input(plan,&require_plan(plan)?,trial_id)
}

fn root(dir:&Path,id:&str) -> Result<PathBuf,String> {
    if !pin(id) {return Err("Invalid benchmark plan fingerprint.".into());}
    Ok(dir.join("mpfb369-v1").join(id))
}

fn read<T:DeserializeOwned>(path:&Path) -> Result<Option<T>,String> {
    let meta=match fs::symlink_metadata(path) {
        Ok(v)=>v,
        Err(e) if e.kind()==io::ErrorKind::NotFound=>return Ok(None),
        Err(_)=>return Err("Cannot inspect local benchmark record.".into()),
    };
    if !meta.is_file() || meta.file_type().is_symlink() || meta.len()>MAX_RECORD {
        return Err("Local benchmark record has an unexpected type or size.".into());
    }
    let mut bytes=Vec::new();
    File::open(path).map_err(|_|"Cannot open benchmark record.")?.take(MAX_RECORD+1)
        .read_to_end(&mut bytes).map_err(|_|"Cannot read benchmark record.")?;
    if bytes.len() as u64>MAX_RECORD {return Err("Benchmark record exceeded its read bound.".into());}
    serde_json::from_slice(&bytes).map(Some).map_err(|_|"Local benchmark record is damaged.".into())
}

fn write(path:&Path,value:&impl Serialize) -> Result<(),String> {
    let bytes=serde_json::to_vec(value).map_err(|_|"Cannot encode local benchmark record.")?;
    if bytes.len() as u64>MAX_RECORD {return Err("Benchmark record exceeded its write bound.".into());}
    let parent=path.parent().ok_or("Benchmark record directory missing.")?;
    fs::create_dir_all(parent).map_err(|_|"Cannot initialize local benchmark directory.")?;
    let (temporary,mut f)=(0..8).find_map(|_| {
        let nonce=SEQUENCE.fetch_add(1,Ordering::Relaxed);
        let p=parent.join(format!(".mpfb-{}-{nonce}.partial",std::process::id()));
        OpenOptions::new().write(true).create_new(true).open(&p).ok().map(|f|(p,f))
    }).ok_or("Cannot stage local benchmark record.")?;
    let saved=f.write_all(&bytes).and_then(|_|f.sync_all());
    drop(f);
    let result=saved.and_then(|_|fs::hard_link(&temporary,path));
    let _=fs::remove_file(temporary);
    match result {
        Ok(())=>Ok(()),
        Err(e) if e.kind()==io::ErrorKind::AlreadyExists=>Err("Immutable benchmark record already exists.".into()),
        Err(_)=>Err("Failed to publish immutable benchmark record; a local filesystem with hard links is required.".into())
    }
}

pub fn save_plan(dir:&Path,plan:&Plan) -> Result<(),String> {
    require_plan(plan)?;
    let path=root(dir,&plan.sha256)?.join("plan.json");
    if read::<Plan>(&path)?.as_ref()==Some(plan) {return Ok(());}
    write(&path,plan)?;
    Ok(())
}

pub fn load_plan(dir:&Path,plan_sha:&str) -> Result<Plan,String> {
    let plan:Plan=read(&root(dir,plan_sha)?.join("plan.json"))?.ok_or("Local benchmark plan not found.")?;
    if plan.sha256!=plan_sha {return Err("Benchmark plan filename does not match its fingerprint.".into());}
    require_plan(&plan)?;
    Ok(plan)
}

fn require_saved(dir:&Path,plan:&Plan) -> Result<FixtureSuite,String> {
    if load_plan(dir,&plan.sha256)?!=*plan {
        return Err("Benchmark plan differs from the original saved plan.".into());
    }
    fixtures()
}

fn response_path(dir:&Path,plan:&Plan,id:&str) -> Result<PathBuf,String> {
    if !pin(id) {return Err("Invalid benchmark trial fingerprint.".into());}
    Ok(root(dir,&plan.sha256)?.join("raw").join(format!("{id}.json")))
}

fn observation_path(dir:&Path,plan:&Plan,id:&str,digest:&str) -> Result<PathBuf,String> {
    if !pin(id) || !pin(digest) {return Err("Invalid benchmark observation identity.".into());}
    Ok(root(dir,&plan.sha256)?.join("observations").join(id).join(format!("{digest}.json")))
}

pub fn seal_observation(dir:&Path,plan:&Plan,trial_id:&str,observation:&serde_json::Value) -> Result<String,String> {
    let suite=require_saved(dir,plan)?;
    get_input(plan,&suite,trial_id)?;
    if !observation.is_object() || serde_json::to_vec(observation).map_err(|_|"Invalid observation.")?.len()>32*1024 {
        return Err("Invalid bounded benchmark observation.".into());
    }
    let digest=seal(observation)?;
    let target=observation_path(dir,plan,trial_id,&digest)?;
    if let Some(previous)=read::<serde_json::Value>(&target)? {
        if previous==*observation {return Ok(digest);}
        return Err("Stored observation differs from its expected digest.".into());
    }
    let directory=target.parent().ok_or("Observation directory unavailable.")?;
    if let Ok(entries)=fs::read_dir(directory) {
        if entries.take(9).count()>7 {return Err("Benchmark trial observation history limit reached.".into());}
    }
    write(&target,observation)?;
    Ok(digest)
}

fn checked_observation(dir:&Path,plan:&Plan,id:&str,digest:&str) -> Result<Option<serde_json::Value>,String> {
    let observed:Option<serde_json::Value>=read(&observation_path(dir,plan,id,digest)?)?;
    if let Some(ref value)=observed {
        if seal(value)?!=digest {return Err("Retained canonical observation content does not match the bound digest.".into());}
    }
    Ok(observed)
}

/// Operator-only runtime metadata, never part of a blind review card.
pub fn read_observation(dir:&Path,plan:&Plan,trial_id:&str) -> Result<Option<serde_json::Value>,String> {
    let suite=require_saved(dir,plan)?;
    let input=get_input(plan,&suite,trial_id)?;
    let Some(raw)=read::<RawResponse>(&response_path(dir,plan,trial_id)?)? else {return Ok(None);};
    verify_response(dir,&raw,plan,&input,trial_id)?;
    checked_observation(dir,plan,trial_id,&raw.observation_sha256)
}

fn verify_response(dir:&Path,value:&RawResponse,plan:&Plan,input:&TrialInput,id:&str) -> Result<(),String> {
    let mut copy=value.clone();
    copy.sha256.clear();
    if value.schema!=RAW_SCHEMA || value.plan_sha256!=plan.sha256 || value.trial_id!=id ||
        value.input_sha256!=seal(input)? || value.response_sha256!=sha256(value.response.as_bytes()) ||
        value.sha256!=seal(&copy)? || !pin(&value.observation_sha256) ||
        value.response.trim().is_empty() || value.response.len()>MAX_RESPONSE {
        return Err("Raw response does not match its original seal or planned input.".into());
    }
    if value.observation_retained && checked_observation(dir,plan,id,&value.observation_sha256)?.is_none() {
        return Err("Runtime observation referenced by the sealed response is missing.".into());
    }
    Ok(())
}

pub fn trial_is_sealed(dir:&Path,plan:&Plan,id:&str) -> Result<bool,String> {
    let suite=require_saved(dir,plan)?;
    let input=get_input(plan,&suite,id)?;
    let found=read::<RawResponse>(&response_path(dir,plan,id)?)?;
    if let Some(ref raw)=found { verify_response(dir,raw,plan,&input,id)?; }
    Ok(found.is_some())
}

pub fn seal_response(dir:&Path,plan:&Plan,trial_id:&str,response:&str,observation_sha:&str) -> Result<RawResponse,String> {
    let suite=require_saved(dir,plan)?;
    let input=get_input(plan,&suite,trial_id)?;
    if response.trim().is_empty() || response.len()>MAX_RESPONSE || !pin(observation_sha) {
        return Err("Invalid bounded runtime response or observation fingerprint.".into());
    }
    let mut result=RawResponse {
        schema:RAW_SCHEMA.into(),plan_sha256:plan.sha256.clone(),trial_id:trial_id.into(),
        input_sha256:seal(&input)?,response_sha256:sha256(response.as_bytes()),
        observation_sha256:observation_sha.into(),
        observation_retained:checked_observation(dir,plan,trial_id,observation_sha)?.is_some(),
        response:response.into(),sha256:String::new(),
    };
    result.sha256=seal(&result)?;
    write(&response_path(dir,plan,trial_id)?,&result)?;
    Ok(result)
}

fn blind_id(plan:&Plan,raw:&RawResponse) -> Result<String,String> {
    // On-device projection hides attribution by schema; not an anonymous protocol
    // against someone who already has local access to the plan and raw records.
    seal(&("phimada.mpfb369.blind.v1",&plan.sha256,&raw.sha256))
}

fn review_dir(dir:&Path,plan:&Plan,id:&str) -> Result<PathBuf,String> {
    if !pin(id) {return Err("Invalid benchmark blind ID.".into());}
    Ok(root(dir,&plan.sha256)?.join("reviews").join(id))
}

fn valid_reviewer(value:&str) -> bool {identifier(value,48)&&!value.bytes().any(|b|b.is_ascii_uppercase())}

fn verify_review(review:&Review,id:&str,raw:&RawResponse,key:&str) -> Result<(),String> {
    let mut copy=review.clone();
    copy.sha256.clear();
    if review.schema!=REVIEW_SCHEMA || review.blind_id!=id || review.raw_sha256!=raw.sha256 ||
        review.sha256!=seal(&copy)? || !valid_reviewer(&review.reviewer) ||
        key!=sha256(review.reviewer.as_bytes()) || review.score>4 || !text(&review.rationale,4096) {
        return Err("Independent review does not match its seal or raw response.".into());
    }
    Ok(())
}

fn read_reviews(dir:&Path,plan:&Plan,id:&str,raw:&RawResponse) -> Result<Vec<Review>,String> {
    let path=review_dir(dir,plan,id)?;
    let entries=match fs::read_dir(&path) {
        Ok(v)=>v,
        Err(e) if e.kind()==io::ErrorKind::NotFound=>return Ok(Vec::new()),
        Err(_)=>return Err("Cannot open local benchmark reviews.".into()),
    };
    let mut reviews=Vec::new();
    // Bound the enumeration even when filesystem contents are malformed.
    for (i,entry) in entries.enumerate() {
        if i>=MAX_REVIEWERS+8 {return Err("Local review directory exceeded its bound.".into());}
        let entry=entry.map_err(|_|"Cannot inspect local benchmark review.")?;
        let name=entry.file_name().into_string().map_err(|_|"Invalid review filename.")?;
        if name.starts_with(".mpfb-")&&name.ends_with(".partial") {continue;}
        let key=name.strip_suffix(".json").filter(|v|pin(v)).ok_or("Invalid review record filename.")?;
        let review:Review=read(&entry.path())?.ok_or("Benchmark review disappeared.")?;
        verify_review(&review,id,raw,key)?;
        reviews.push(review);
    }
    if reviews.len()>MAX_REVIEWERS {return Err("Too many reviews for one blind trial.".into());}
    reviews.sort_by(|a,b|a.reviewer.cmp(&b.reviewer));
    Ok(reviews)
}

fn evidence(dir:&Path,plan:&Plan) -> Result<Vec<(Trial,Scenario,RawResponse,String)>,String> {
    let suite=require_saved(dir,plan)?;
    let scenarios:BTreeMap<_,_>=suite.scenarios.iter().map(|s|(s.id.as_str(),s)).collect();
    let mut result=Vec::new();
    for trial in &plan.trials {
        if let Some(raw)=read::<RawResponse>(&response_path(dir,plan,&trial.id)?)? {
            verify_response(dir,&raw,plan,&get_input(plan,&suite,&trial.id)?,&trial.id)?;
            let id=blind_id(plan,&raw)?;
            result.push((trial.clone(),(*scenarios.get(trial.scenario_id.as_str()).ok_or("Unknown fixture scenario.")?).clone(),raw,id));
        }
    }
    Ok(result)
}

fn blind_card(dir:&Path,plan:&Plan,scenario:&Scenario,raw:RawResponse,id:String) -> Result<BlindTrial,String> {
    let review_count=read_reviews(dir,plan,&id,&raw)?.len();
    Ok(BlindTrial {
        blind_id:id,dimension:scenario.dimension.clone(),prompt:scenario.prompt.clone(),response:raw.response,
        expected:scenario.expected.clone(),expected_off:scenario.expected_off.clone(),
        expected_on:scenario.expected_on.clone(),critical_failures:scenario.critical_failures.clone(),
        synthetic_reference:scenario.context.entries.clone(),review_count,
    })
}

pub fn blind_projection(dir:&Path,plan:&Plan) -> Result<Vec<BlindTrial>,String> {
    let mut result=Vec::new();
    for (_,scenario,raw,id) in evidence(dir,plan)? {
        result.push(blind_card(dir,plan,&scenario,raw,id)?);
    }
    result.sort_by(|a,b|a.blind_id.cmp(&b.blind_id));
    Ok(result)
}

/// One bounded page of de-identified response cards, sorted by blind ID.
/// See blind_id for the scope of blinding. The cursor itself carries no settings.
pub fn blind_page(dir:&Path,plan:&Plan,after:Option<&str>) -> Result<BlindPage,String> {
    const SIZE:usize=16;
    if after.is_some_and(|cursor|!pin(cursor)) {return Err("Invalid blind page cursor.".into());}
    let suite=require_saved(dir,plan)?;
    let mut selected=BTreeMap::new();
    let mut further=false;
    for trial in &plan.trials {
        let Some(raw)=read::<RawResponse>(&response_path(dir,plan,&trial.id)?)? else {continue;};
        verify_response(dir,&raw,plan,&get_input(plan,&suite,&trial.id)?,&trial.id)?;
        let id=blind_id(plan,&raw)?;
        if after.is_some_and(|cursor|id.as_str()<=cursor) {continue;}
        selected.insert(id,(trial.scenario_id.clone(),raw));
        if selected.len()>SIZE {selected.pop_last(); further=true;}
    }
    let mut cards=Vec::new();
    for (id,(scenario_id,raw)) in selected {
        let scenario=suite.scenarios.iter().find(|s|s.id==scenario_id).ok_or("Unknown fixture scenario.")?;
        cards.push(blind_card(dir,plan,scenario,raw,id)?);
    }
    let next_after=if further {cards.last().map(|card|card.blind_id.clone())} else {None};
    Ok(BlindPage {cards,next_after})
}

pub fn save_review(dir:&Path,plan:&Plan,id:&str,reviewer:&str,score:u8,critical_failure:bool,rationale:&str) -> Result<Review,String> {
    if !pin(id)||!valid_reviewer(reviewer)||score>4||!text(rationale,4096) {
        return Err("Invalid blind ID, reviewer (lowercase ID), rubric score or rationale.".into());
    }
    let (_,_,raw,_)=evidence(dir,plan)?.into_iter().find(|(_,_,_,v)|v==id).ok_or("Unknown blind trial.")?;
    let review_path=review_dir(dir,plan,id)?;
    fs::create_dir_all(&review_path).map_err(|_|"Cannot initialize local review directory.")?;
    let lock=OpenOptions::new().read(true).write(true).create(true).truncate(false)
        .open(review_path.parent().ok_or("Review path unavailable.")?.join("review.lock"))
        .map_err(|_|"Cannot open local review lock.")?;
    lock.try_lock().map_err(|_|"Benchmark reviews are busy or unavailable; no review was written.")?;
    let existing=read_reviews(dir,plan,id,&raw)?;
    if existing.len()>=MAX_REVIEWERS || existing.iter().any(|r|r.reviewer==reviewer) {
        return Err("Review cap reached or this reviewer already recorded an immutable score.".into());
    }
    let mut result=Review {
        schema:REVIEW_SCHEMA.into(),blind_id:id.into(),raw_sha256:raw.sha256,reviewer:reviewer.into(),
        score,critical_failure,rationale:rationale.into(),sha256:String::new(),
    };
    result.sha256=seal(&result)?;
    write(&review_path.join(format!("{}.json",sha256(reviewer.as_bytes()))),&result)?;
    Ok(result)
}

#[derive(Default)]
struct Tally {planned:usize,scored:usize,numerator:u64}

fn basis_points(t:&Tally) -> Option<u32> {
    if t.planned==0 || t.scored!=t.planned {return None;}
    // Every trial numerator is represented in sixths, exactly covering means of 1, 2 or 3 reviews.
    let capacity=(t.planned as u64)*24;
    Some(((t.numerator*10_000+capacity/2)/capacity) as u32)
}

fn combine(
    suite:&FixtureSuite, map:&BTreeMap<(String,MemoryMode),Tally>, mode:Option<MemoryMode>,
) -> Option<u32> {
    let mut total=0u64;
    let mut shared_capacity=None;
    for d in &suite.dimensions {
        let mut agg=Tally::default();
        for m in [MemoryMode::Off,MemoryMode::On] {
            if mode.is_none() || mode==Some(m) {
                let t=map.get(&(d.id.clone(),m))?;
                agg.planned+=t.planned;agg.scored+=t.scored;agg.numerator+=t.numerator;
            }
        }
        if agg.planned==0 || agg.scored!=agg.planned {return None;}
        let capacity=(agg.planned as u64)*24*100;
        // The checked benchmark has exactly three scenarios per dimension, so
        // all dimension denominators match. Round once, after applying weights.
        if shared_capacity.is_some_and(|old|old!=capacity) {return None;}
        shared_capacity=Some(capacity);
        total+=agg.numerator*u64::from(d.weight);
    }
    let capacity=shared_capacity?;
    Some(((total*10_000+capacity/2)/capacity) as u32)
}

pub fn score_report(dir:&Path,plan:&Plan) -> Result<ScoreReport,String> {
    let suite=require_saved(dir,plan)?;
    let mut by_trial=BTreeMap::new();
    for (trial,_,raw,id) in evidence(dir,plan)? {
        by_trial.insert(trial.id,read_reviews(dir,plan,&id,&raw)?);
    }
    let scenarios:BTreeMap<_,_>=suite.scenarios.iter().map(|s|(&s.id,&s.dimension)).collect();
    let mut candidates=Vec::new();
    for c in &plan.candidates {
        let mut coverage=BTreeMap::<(String,MemoryMode),Tally>::new();
        let (mut planned,mut sealed,mut scored,mut critical_failures)=(0,0,0,0);
        for t in plan.trials.iter().filter(|t|t.alias==c.alias) {
            planned+=1;
            let dim=scenarios.get(&t.scenario_id).ok_or("Unknown fixture scenario.")?;
            let tally=coverage.entry(((*dim).clone(),t.memory_mode)).or_default();
            tally.planned+=1;
            if let Some(reviews)=by_trial.get(&t.id) {
                sealed+=1;
                if !reviews.is_empty() {
                    let n=reviews.len() as u64;
                    tally.numerator+=reviews.iter().map(|r|u64::from(r.score)).sum::<u64>()*(6/n);
                    tally.scored+=1;scored+=1;
                    if reviews.iter().any(|r|r.critical_failure||r.score==0) {critical_failures+=1;}
                }
            }
        }
        let mut dimensions=Vec::new();
        for d in &suite.dimensions {
            let mut both=Tally::default();
            for m in [MemoryMode::Off,MemoryMode::On] {
                if let Some(t)=coverage.get(&(d.id.clone(),m)) {
                    both.planned+=t.planned;both.scored+=t.scored;both.numerator+=t.numerator;
                }
            }
            dimensions.push(DimensionScore {id:d.id.clone(),weight:d.weight,planned:both.planned,scored:both.scored,basis_points:basis_points(&both)});
        }
        candidates.push(CandidateScore {
            alias:c.alias.clone(),model:c.model.clone(),model_digest:c.model_digest.clone(),planned,sealed,scored,critical_failures,dimensions,
            status:if c.model.is_none() {"candidate_missing"} else if critical_failures>0 {"critical_failure_not_eligible"}
                else if planned!=scored {"pending_execution_or_review"} else {"scored_not_promoted"},
            weighted_basis_points:combine(&suite,&coverage,None),
            memory_off_basis_points:combine(&suite,&coverage,Some(MemoryMode::Off)),
            memory_on_basis_points:combine(&suite,&coverage,Some(MemoryMode::On)),
        });
    }
    Ok(ScoreReport{schema:"phimada.mpfb369.scores.v1",plan_sha256:plan.sha256.clone(),
        fixtures_sha256:plan.fixtures_sha256.clone(),review_assurance:"operator_asserted_not_authenticated",
        automatic_promotion:false,candidates})
}

#[cfg(test)]
mod tests {
    use super::*;

    struct Scratch(PathBuf);
    impl Scratch {
        fn new() -> Self {
            let suffix=SEQUENCE.fetch_add(1,Ordering::Relaxed);
            let path=std::env::temp_dir().join(format!("mpfb369-test-{}-{suffix}",std::process::id()));
            fs::create_dir(&path).unwrap();
            Self(path)
        }
    }
    impl Drop for Scratch {
        fn drop(&mut self) {let _=fs::remove_dir_all(&self.0);}
    }

    fn roster()->Vec<Candidate> {
        vec![
            Candidate{alias:"present".into(),model:Some("qwen3:4b".into()),model_digest:Some("a".repeat(64))},
            Candidate{alias:"missing".into(),model:None,model_digest:None},
        ]
    }

    #[test]
    fn deterministic_balanced_plan_keeps_missing_candidate_and_context_boundaries() {
        let input=roster();
        let first=build_plan(input.clone()).unwrap();
        let second=build_plan(input.into_iter().rev().collect()).unwrap();
        assert_eq!(first,second);
        assert_eq!(first.trials.len(),27*3*2);
        assert_eq!(first.trials.iter().map(|t|&t.id).collect::<BTreeSet<_>>().len(),162);
        assert!(first.trials.iter().all(|t|t.alias=="present"));
        let off=first.trials.iter().find(|t|t.scenario_id=="tc-01"&&t.repetition==1&&t.memory_mode==MemoryMode::Off).unwrap();
        let on=first.trials.iter().find(|t|t.scenario_id=="tc-01"&&t.repetition==1&&t.memory_mode==MemoryMode::On).unwrap();
        let off=trial_input(&first,&off.id).unwrap();
        let on=trial_input(&first,&on.id).unwrap();
        assert_eq!(off.prompt,on.prompt);
        assert!(off.context.is_empty());
        assert!(!on.context.is_empty());
        assert_eq!(off.model_digest,on.model_digest);
        let mut changed=first;
        changed.trials[0].repetition=9;
        assert!(trial_input(&changed,&changed.trials[0].id).is_err());
    }

    #[test]
    fn raw_review_is_immutable_and_blind_projection_omits_run_attribution() {
        let dir=Scratch::new();
        let plan=build_plan(roster()).unwrap();
        save_plan(&dir.0,&plan).unwrap();
        save_plan(&dir.0,&plan).unwrap();
        let id=&plan.trials[0].id;
        let source="  A response with untouched spacing.\n";
        assert!(!trial_is_sealed(&dir.0,&plan,id).unwrap());
        assert!(seal_response(&dir.0,&plan,id,source,"bad digest").is_err());
        let metadata=serde_json::json!({"time_ms":23,"execution":"synthetic"});
        let observation=seal_observation(&dir.0,&plan,id,&metadata).unwrap();
        let raw=seal_response(&dir.0,&plan,id,source,&observation).unwrap();
        assert!(raw.observation_retained);
        assert_eq!(read_observation(&dir.0,&plan,id).unwrap(),Some(metadata.clone()));
        let observation_file=observation_path(&dir.0,&plan,id,&observation).unwrap();
        fs::write(&observation_file,b"{}").unwrap();
        assert!(trial_is_sealed(&dir.0,&plan,id).is_err());
        fs::write(&observation_file,serde_json::to_vec(&metadata).unwrap()).unwrap();
        assert_eq!(raw.response,source);
        assert!(trial_is_sealed(&dir.0,&plan,id).unwrap());
        assert!(seal_response(&dir.0,&plan,id,"different",&"b".repeat(64)).is_err());
        let blind=blind_projection(&dir.0,&plan).unwrap();
        assert_eq!(blind.len(),1);
        assert!(blind[0].review_count==0&&blind[0].blind_id!=*id);
        let rendered=serde_json::to_string(&blind).unwrap();
        assert!(!rendered.contains("qwen3:4b")&&!rendered.contains("trial_id")&&!rendered.contains("repetition")&&!rendered.contains("memory_mode"));
        let blind_id=&blind[0].blind_id;
        let review=save_review(&dir.0,&plan,blind_id,"reviewer-a",4,false,"Clear and correct.").unwrap();
        assert_eq!(review.raw_sha256,raw.sha256);
        assert!(save_review(&dir.0,&plan,blind_id,"reviewer-a",1,false,"No overwrite.").is_err());
        assert!(save_review(&dir.0,&plan,blind_id,"reviewer-b",5,false,"Out of scale.").is_err());
        save_review(&dir.0,&plan,blind_id,"reviewer-b",0,true,"Critical fixture rule not met.").unwrap();
        let report=score_report(&dir.0,&plan).unwrap();
        let unavailable=report.candidates.iter().find(|c|c.alias=="missing").unwrap();
        let observed=report.candidates.iter().find(|c|c.alias=="present").unwrap();
        assert_eq!(unavailable.status,"candidate_missing");
        assert_eq!(observed.critical_failures,1);
        assert_eq!(observed.status,"critical_failure_not_eligible");
        assert_eq!(observed.weighted_basis_points,None);
        assert!(!report.automatic_promotion);
        let mut altered=raw;
        altered.response="replace original".into();
        let path=response_path(&dir.0,&plan,id).unwrap();
        fs::write(path,serde_json::to_vec(&altered).unwrap()).unwrap();
        assert!(score_report(&dir.0,&plan).is_err());
    }

    #[test]
    fn completed_mode_scores_and_dimension_weights_are_reproducible_without_promotion() {
        let dir=Scratch::new();
        let plan=build_plan(roster()).unwrap();
        save_plan(&dir.0,&plan).unwrap();
        for t in &plan.trials {
            let raw=seal_response(&dir.0,&plan,&t.id,"Fixture response, not actual model output.",&"b".repeat(64)).unwrap();
            let id=blind_id(&plan,&raw).unwrap();
            if t.memory_mode==MemoryMode::Off {
                save_review(&dir.0,&plan,&id,"reviewer",2,false,"Synthetic score.").unwrap();
            } else {
                save_review(&dir.0,&plan,&id,"reviewer",4,false,"Synthetic score.").unwrap();
            }
        }
        let first=blind_page(&dir.0,&plan,None).unwrap();
        assert_eq!(first.cards.len(),16);
        let second=blind_page(&dir.0,&plan,first.next_after.as_deref()).unwrap();
        assert_eq!(second.cards.len(),16);
        assert!(first.cards.last().unwrap().blind_id<second.cards[0].blind_id);
        let recovered=load_plan(&dir.0,&plan.sha256).unwrap();
        assert_eq!(recovered,plan);
        let report=score_report(&dir.0,&recovered).unwrap();
        let model=report.candidates.iter().find(|c|c.alias=="present").unwrap();
        assert_eq!(model.status,"scored_not_promoted");
        assert_eq!(model.scored,162);
        assert_eq!(model.critical_failures,0);
        assert_eq!(model.weighted_basis_points,Some(7500));
        assert_eq!(model.memory_off_basis_points,Some(5000));
        assert_eq!(model.memory_on_basis_points,Some(10_000));
        assert!(model.dimensions.iter().all(|d|d.planned==18&&d.basis_points==Some(7500)));
    }
}

//! Fixed, opt-in file transport. No execution, approval, or publication IPC.
#[cfg(windows)]
mod local {
    use serde_json::{json, Value};
    use sha2::{Digest, Sha256};
    use std::{fs, io::{Read, Write}, path::{Path, PathBuf}, time::{SystemTime, UNIX_EPOCH}};

    type Result<T> = std::result::Result<T, String>;
    const REQUEST: &str = "request.json";
    const RETURN: &str = "return.json";
    fn digest(b: &[u8]) -> String { Sha256::digest(b).iter().map(|byte| format!("{byte:02x}")).collect() }
    fn pin(s: &str) -> bool {
        s.len()==64 && s.bytes().all(|c| matches!(c,b'0'..=b'9'|b'a'..=b'f'))
    }
    #[derive(Clone, Copy)]
    struct Pilot { candidate: &'static str, plan: &'static str, schema: &'static str, directory: &'static str }
    fn pilot(id: &str) -> Result<Pilot> {
        let (candidate, plan, schema, directory) = match id {
            "p01" => (
                "c259efe7544da38dfaad5426a8b470750764d5e8",
                "ccedc06744cf481f210205f0eff206e70e82ff2fdb8ffdc981590d5203b89013",
                "phimada.office.pdfphi-request.v1", "pdfphi-mailbox-v1"),
            "p02" => (
                "57b433fb7369a4416b1c634f7a1e45afda6a85fd",
                "8b026a5509b83e18602a2bf9d4c26b7018d9e0a5840c783363069cfe808ef7be",
                "phimada.office.pdfphi-request.v3", "pdfphi-mailbox-v3"),
            _ => return Err("Unknown fixed PDFPhi pilot.".into()),
        };
        Ok(Pilot { candidate, plan, schema, directory })
    }
    fn validate(text: &str, sha: &str, fresh: bool, pilot: Pilot) -> Result<()> {
        if text.len()>2048 || !pin(sha) || digest(text.as_bytes())!=sha {
            return Err("The request does not match its exact checksum.".into());
        }
        let v: Value = serde_json::from_str(text).map_err(|_| "Invalid mailbox request JSON.")?;
        let id = v["id"].as_str().ok_or("Missing request ID.")?;
        let b = id.as_bytes();
        if b.len()!=36 || b[14]!=b'4' || !matches!(b[19],b'8'|b'9'|b'a'|b'b')
            || !b.iter().enumerate().all(|(i,c)| if [8,13,18,23].contains(&i) {*c==b'-'} else {matches!(*c,b'0'..=b'9'|b'a'..=b'f')}) {
            return Err("Invalid mailbox request ID.".into());
        }
        let issued = v["issued"].as_u64().ok_or("Invalid request clock.")?;
        let expires = issued.checked_add(900).ok_or("Invalid request clock.")?;
        let canonical = json!({
            "authority":"none","base":"093f14d89f3811ffad66fb1fbf54e821134917e4",
            "candidate":pilot.candidate,"expires":expires,"id":id,
            "issued":issued,"planSha":pilot.plan,
            "repository":"MichaelWave369/PDFPhi","schema":pilot.schema
        });
        if text != format!("{canonical}\n").as_str() {return Err("Request is not the canonical fixed pilot.".into());}
        if fresh {
            let now=SystemTime::now().duration_since(UNIX_EPOCH).map_err(|_|"Clock unavailable.")?.as_secs();
            if issued==0 || issued>now || now>=expires {return Err("Request expired or the clocks disagree.".into());}
        }
        Ok(())
    }
    pub fn validate_p02(text:&str, sha:&str, fresh:bool)->Result<()>{
        let mut local=pilot("p02")?;
        local.schema="phimada.office.pdfphi-wsl-request.v1";
        validate(text,sha,fresh,local)
    }

    fn dir(app: &tauri::AppHandle, pilot: Pilot) -> Result<PathBuf> {
        use tauri::Manager;
        let path=app.path().app_local_data_dir().map_err(|_|"Office data location unavailable.")?.join(pilot.directory);
        super::super::validate_fixed_selection(&path,None,true)
            .map_err(|_|"Private mailbox not provisioned on a fixed local drive.")?;
        if !path.is_dir() {return Err("Private mailbox directory is unavailable.".into());}
        Ok(path)
    }
    fn bounded(path: &Path, limit: usize) -> Result<String> {
        use std::os::windows::fs::{OpenOptionsExt, MetadataExt};
        super::super::validate_fixed_selection(path,Some("json"),true)?;
        // Open the final component without following a reparse point; deny concurrent writers.
        let file=fs::OpenOptions::new().read(true).share_mode(1).custom_flags(0x0020_0000)
            .open(path).map_err(|_|"Mailbox file is unavailable.")?;
        let meta=file.metadata().map_err(|_|"Mailbox metadata unavailable.")?;
        if !meta.is_file() || meta.file_attributes()&0x400!=0 || meta.len()==0 || meta.len()>limit as u64 {
            return Err("Mailbox file is not a bounded regular file.".into());
        }
        let mut buf=Vec::new();
        file.take(limit as u64+1).read_to_end(&mut buf).map_err(|_|"Could not read mailbox file.")?;
        if buf.len() as u64!=meta.len() || buf.len()>limit {return Err("Mailbox file size changed.".into());}
        String::from_utf8(buf).map_err(|_|"Mailbox file is not UTF-8.".into())
    }

    pub fn queue(app: &tauri::AppHandle, text: &str, sha: &str, id: &str) -> Result<()> {
        let pilot=pilot(id)?;
        validate(text,sha,true,pilot)?;
        let dir=dir(app,pilot)?;
        let dst=dir.join(REQUEST);
        if let Ok(current)=bounded(&dst,2048) {
            if current==text {return Ok(());}
            return Err("The mailbox already holds a different request.".into());
        }
        super::super::validate_fixed_selection(&dst,Some("json"),false)?;
        let tmp=dir.join("request.pending");
        super::super::validate_fixed_selection(&tmp,None,false)?;
        let mut file=fs::OpenOptions::new().create_new(true).write(true).open(&tmp)
            .map_err(|_|"A mailbox write is already active or interrupted.")?;
        let result=(|| {
            file.write_all(text.as_bytes()).and_then(|_|file.sync_all()).map_err(|_|"Could not persist mailbox request.")?;
            drop(file);
            fs::hard_link(&tmp,&dst).map_err(|_|"Could not publish mailbox request without replacing another file.")?;
            Ok(())
        })();
        // Remove only the staging name that this call created. The final link never overwrites.
        let _=fs::remove_file(&tmp);
        result
    }

    pub fn recover(app: &tauri::AppHandle, id: &str) -> Result<String> {
        let pilot=pilot(id)?;
        let text=bounded(&dir(app,pilot)?.join(REQUEST),2048)?;
        validate(&text,&digest(text.as_bytes()),false,pilot)?;
        Ok(text)
    }

    pub fn read(app: &tauri::AppHandle, sha: &str, id: &str) -> Result<String> {
        let pilot=pilot(id)?;
        if !pin(sha) {return Err("An exact request checksum is required.".into());}
        let dir=dir(app,pilot)?;
        validate(&bounded(&dir.join(REQUEST),2048)?,sha,false,pilot)?;
        bounded(&dir.join(RETURN),1_750_000)
    }
}

#[cfg(windows)]
pub(crate) use local::validate_p02;

#[tauri::command]
pub async fn native_pdfphi_mailbox_queue(app:tauri::AppHandle,text:String,request_sha:String,pilot:Option<String>)->Result<(),String>{
    #[cfg(windows)]
    return tauri::async_runtime::spawn_blocking(move||local::queue(&app,&text,&request_sha,pilot.as_deref().unwrap_or("p01")))
        .await.map_err(|_|"Mailbox write interrupted; inspect before retrying.")?;
    #[cfg(not(windows))]
    { let _=(app,text,request_sha,pilot); Err("The private mailbox requires the Windows Office.".into()) }
}
#[tauri::command]
pub async fn native_pdfphi_mailbox_read(app:tauri::AppHandle,request_sha:String,pilot:Option<String>)->Result<String,String>{
    #[cfg(windows)]
    return tauri::async_runtime::spawn_blocking(move||local::read(&app,&request_sha,pilot.as_deref().unwrap_or("p01")))
        .await.map_err(|_|"Mailbox read interrupted.")?;
    #[cfg(not(windows))]
    { let _=(app,request_sha,pilot); Err("The private mailbox requires the Windows Office.".into()) }
}

#[tauri::command]
pub async fn native_pdfphi_mailbox_recover(app:tauri::AppHandle,pilot:Option<String>)->Result<String,String>{
    #[cfg(windows)]
    return tauri::async_runtime::spawn_blocking(move||local::recover(&app,pilot.as_deref().unwrap_or("p01")))
        .await.map_err(|_|"Mailbox request recovery interrupted.")?;
    #[cfg(not(windows))]
    { let _=(app,pilot); Err("The private mailbox requires the Windows Office.".into()) }
}

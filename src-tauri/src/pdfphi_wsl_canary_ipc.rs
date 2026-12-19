//! One native-confirmed synthetic qualification. Never runs the PDFPhi repo.
use serde_json::Value;

#[cfg(windows)]
mod local {
    use phimadaprime::office_monday::sha;
    use serde_json::{json, Value};
    use std::{
        fs::{self, OpenOptions},
        io::{Read, Write},
        os::windows::{fs::{MetadataExt, OpenOptionsExt}, process::CommandExt},
        path::{Path, PathBuf},
        process::{Command, Stdio},
        sync::{mpsc, Arc},
        thread,
        time::{Duration, Instant},
    };
    use tauri::Manager;

    type Res<T> = Result<T, String>;
    const LIMIT: usize = 2048;
    const WORKER: &str = include_str!("../../integrations/workforce/pdfphi_wsl_canary.py");
    const HOLD: &str = "Qualification held. The approval was consumed; no retry or PDFPhi job was launched.";
    fn hex(s: &str, len: usize) -> bool {
        s.len() == len && s.bytes().all(|b| matches!(b, b'0'..=b'9' | b'a'..=b'f'))
    }
    fn request(nonce: &str) -> Res<String> {
        if !hex(nonce, 32) { return Err("Invalid qualification challenge.".into()); }
        Ok(json!({"authority":"none","nonce":nonce,"schema":"phimada.wsl.integrated.fixture.v1"}).to_string())
    }
    fn slot(app:&tauri::AppHandle) -> Res<PathBuf> {
        let root=app.path().app_local_data_dir().map_err(|_|"Office data is unavailable.")?;
        super::super::validate_fixed_selection(&root, None, true)?;
        if !root.is_dir() { return Err("Office data is unavailable.".into()); }
        Ok(root.join("pdfphi-wsl-canary-v1"))
    }
    fn read(path:&Path) -> Res<Vec<u8>> {
        super::super::validate_fixed_selection(path, Some("json"), true)?;
        let file=OpenOptions::new().read(true).share_mode(1).custom_flags(0x0020_0000)
            .open(path).map_err(|_|"Qualification evidence is not available.")?;
        let meta=file.metadata().map_err(|_|"Qualification evidence is not available.")?;
        if !meta.is_file() || meta.file_attributes()&0x400!=0 || meta.len()==0 || meta.len()>LIMIT as u64 {
            return Err("Qualification evidence is not a bounded regular file.".into());
        }
        let mut b=Vec::new();
        file.take(LIMIT as u64+1).read_to_end(&mut b).map_err(|_|"Could not read qualification evidence.")?;
        if b.len() as u64!=meta.len() { return Err("Qualification evidence changed.".into()); }
        Ok(b)
    }
    fn publish(dir:&Path, name:&str, bytes:&[u8]) -> Res<()> {
        super::super::validate_fixed_selection(dir, None, true)?;
        let pending=dir.join(format!("{name}.pending"));
        let mut f=OpenOptions::new().write(true).create_new(true).open(&pending).map_err(|_|HOLD)?;
        f.write_all(bytes).and_then(|_|f.sync_all()).map_err(|_|HOLD)?;
        drop(f);
        fs::hard_link(&pending,dir.join(name)).map_err(|_|HOLD)?;
        let _=fs::remove_file(pending);
        Ok(())
    }
    fn verified(raw:&[u8], nonce:&str, digest:&str) -> Res<Value> {
        if raw.is_empty() || raw.len()>LIMIT { return Err(HOLD.into()); }
        let value:Value=serde_json::from_slice(raw).map_err(|_|HOLD)?;
        let pdf=value["pdf_sha256"].as_str().filter(|v|hex(v,64)).ok_or(HOLD)?;
        let shape=json!({
            "schema":"phimada.wsl.integrated.fixture.return.v1","nonce":nonce,"request_sha256":digest,
            "classification":"SYNTHETIC_ONLY","authority":"none","real_pdfphi_run":false,
            "pdf_sha256":pdf,"result":"PhiP02-fixture-391","tool_pins":{
                "node":"33a44002e9325102d5c6b62ded489d780fa5de598991538bc3c83187718ce48f",
                "chromium":"e11fc9ce65c96313476f7ee9844b6fb6a9220fb048693cfe9eee00acf4170a9f",
                "poppler":"46e5639c4096edd4bb06963cc7219401f9b91e0390fe40b3ba1482d1b5386c63"
            }
        });
        if raw!=shape.to_string().as_bytes() { return Err(HOLD.into()); }
        Ok(json!({"classification":"SYNTHETIC_ONLY","result":shape["result"],"requestSha":digest,"receiptSha":sha(raw),"pdfSha":pdf}))
    }
    pub fn recover(app:&tauri::AppHandle) -> Res<Value> {
        let slot=slot(app)?;
        let raw=read(&slot.join("request.json"))?;
        let v:Value=serde_json::from_slice(&raw).map_err(|_|HOLD)?;
        let nonce=v["nonce"].as_str().ok_or(HOLD)?;
        if raw!=request(nonce)?.as_bytes() { return Err(HOLD.into()); }
        let result=read(&slot.join("return.json")).map_err(|_|HOLD)?;
        if read(&slot.join("seal.json")).map_err(|_|HOLD)?!=seal(&raw,&result).as_bytes(){
            return Err(HOLD.into());
        }
        verified(&result, nonce, &sha(&raw))
    }
    fn seal(request:&[u8],receipt:&[u8])->String {
        json!({"schema":"phimada.wsl.canary.seal.v1","requestSha":sha(request),"receiptSha":sha(receipt)}).to_string()
    }
    pub fn run(app:&tauri::AppHandle, office:Arc<phimadaprime::working_office::WorkingOffice>, epoch:u64, nonce:&str) -> Res<Option<Value>> {
        let request=request(nonce)?;
        let digest=sha(request.as_bytes());
        let slot=slot(app)?;
        let wsl=Path::new(r"C:\Windows\System32\wsl.exe");
        super::super::validate_fixed_selection(wsl, Some("exe"), true)?;
        if !wsl.is_file() { return Err("The fixed Windows WSL launcher is unavailable.".into()); }
        if !matches!(fs::symlink_metadata(&slot),Err(e) if e.kind()==std::io::ErrorKind::NotFound) {
            return Err("Qualification already attempted. Recover its receipt instead.".into());
        }
        if rfd::MessageDialog::new().set_title("PhiMadaPrime · Approve one dummy job")
            .set_description(format!("Run one generated arithmetic-to-PDF test in the existing Ubuntu WSL workspace?\n\nRequest SHA-256: {digest}\n\nNo PDFPhi checkout, new install, GitHub write, or real mission."))
            .set_buttons(rfd::MessageButtons::YesNo).show()!=rfd::MessageDialogResult::Yes
        { return Ok(None); }
        if office.working_epoch()?!=epoch { return Err("Working Office changed. Nothing was launched.".into()); }
        fs::create_dir(&slot).map_err(|_|"Qualification already attempted or local evidence is unavailable.")?;
        publish(&slot, "request.json", request.as_bytes())?;
        let mut child=Command::new(wsl).creation_flags(0x0800_0000)
            .args(["--distribution","Ubuntu","--cd","/","--exec","/usr/bin/timeout","43",
                "/usr/bin/env","-i","PATH=/usr/bin:/bin","/usr/bin/python3","-I","-S","-B","-c",
                WORKER,"once",nonce,&digest])
            .stdin(Stdio::null()).stdout(Stdio::piped()).stderr(Stdio::null())
            .spawn().map_err(|_|HOLD)?;
        let (tx,rx)=mpsc::sync_channel(1);
        let stdout=child.stdout.take().expect("stdout is piped");
        thread::spawn(move || {
            let mut b=Vec::new();
            let result=stdout.take(LIMIT as u64+1).read_to_end(&mut b).map(|_|b);
            let _=tx.send(result);
        });
        let start=Instant::now();
        loop {
            if office.working_epoch()!=Ok(epoch) || start.elapsed()>=Duration::from_secs(60) {
                // Retire only the owned Windows client. Linux timeout is independent;
                // this is not proof that WSL descendants have stopped.
                let _=child.kill();
                let _=child.wait();
                return Err(HOLD.into());
            }
            match child.try_wait() {
                Ok(Some(s)) if s.success()=>break,
                Ok(Some(_))=>return Err(HOLD.into()),
                Ok(None)=>thread::sleep(Duration::from_millis(35)),
                Err(_)=>{let _=child.kill();let _=child.wait();return Err(HOLD.into());},
            }
        }
        let bytes=rx.recv_timeout(Duration::from_secs(1)).map_err(|_|HOLD)?.map_err(|_|HOLD)?;
        let value=verified(&bytes,nonce,&digest)?;
        if read(&slot.join("request.json"))?!=request.as_bytes() { return Err(HOLD.into()); }
        publish(&slot,"return.json",&bytes)?;
        publish(&slot,"seal.json",seal(request.as_bytes(),&bytes).as_bytes())?;
        Ok(Some(value))
    }
}

#[tauri::command]
pub async fn native_pdfphi_wsl_canary(app:tauri::AppHandle,state:tauri::State<'_,super::OfficeState>,nonce:String)->Result<Option<Value>,String>{
    #[cfg(windows)]
    {
        use std::sync::atomic::Ordering;
        let working=state.working.clone();
        let epoch=working.working_epoch()?;
        let gate=state.pdfphi_wsl_probe.clone();
        gate.compare_exchange(false,true,Ordering::AcqRel,Ordering::Acquire)
            .map_err(|_|"A qualification is already active.")?;
        let guard=super::Reset(gate);
        tauri::async_runtime::spawn_blocking(move || {
            let _guard=guard;
            local::run(&app,working,epoch,&nonce)
        }).await.map_err(|_|"Qualification interrupted; recover the receipt before proceeding.")?
    }
    #[cfg(not(windows))]
    { let _=(app,state,nonce); Err("Windows Working Office is required.".into()) }
}
#[tauri::command]
pub async fn native_pdfphi_wsl_canary_receipt(app:tauri::AppHandle,state:tauri::State<'_,super::OfficeState>)->Result<Value,String>{
    #[cfg(windows)]
    {
        state.working.working_epoch()?;
        tauri::async_runtime::spawn_blocking(move ||local::recover(&app))
            .await.map_err(|_|"Qualification receipt read interrupted.")?
    }
    #[cfg(not(windows))]
    { let _=(app,state); Err("Windows Working Office is required.".into()) }
}

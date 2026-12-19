//! Dedicated P02 run. No shell, user-selected executable, model, or publisher.
use serde_json::Value;

#[cfg(windows)]
mod local {
    use phimadaprime::{office_monday::sha,working_office::WorkingOffice};
    use serde_json::{json,Value};
    use std::{fs::{self,OpenOptions},io::{Read,Write},os::windows::{fs::{MetadataExt,OpenOptionsExt},process::CommandExt},
        path::{Path,PathBuf},process::{Command,Stdio},sync::{mpsc,Arc},thread,time::{Duration,Instant}};
    use tauri::Manager;
    type Res<T>=Result<T,String>;
    const WORKER:&str=include_str!("../../integrations/workforce/pdfphi_p02_wsl_live.py");
    const LIMIT:usize=1_750_000;
    const HELD:&str="P02 held. Do not retry a consumed approval; inspect the saved evidence.";
    fn bundle(request:&str)->Vec<u8>{
        serde_json::to_vec(&json!({"request":request,"outer":WORKER,"modules":{
            "pdfphi_mission.py":include_str!("../../integrations/workforce/pdfphi_mission.py"),
            "pdfphi_handoff.py":include_str!("../../integrations/workforce/pdfphi_handoff.py"),
            "pdfphi_p02_plan.py":include_str!("../../integrations/workforce/pdfphi_p02_plan.py")
        }})).expect("static envelope is serializable")
    }
    fn run_child(mode:&str,digest:&str,request:&str,office:&WorkingOffice,epoch:u64)->Res<Vec<u8>>{
        let secs=if mode=="probe"{35}else{420};
        let seconds=secs.to_string();
        let payload=bundle(request);
        if payload.len()>49_152 {return Err("Bundled P02 envelope is too large.".into());}
        let wsl=Path::new(r"C:\Windows\System32\wsl.exe");
        super::super::validate_fixed_selection(wsl,Some("exe"),true)?;
        if !wsl.is_file() || office.working_epoch()?!=epoch {return Err(HELD.into());}
        let mut child=Command::new(wsl).creation_flags(0x0800_0000).args([
            "--distribution","Ubuntu","--cd","/","--exec","/usr/bin/timeout",&seconds,
            "/usr/bin/env","-i","PATH=/usr/bin:/bin","/usr/bin/python3","-I","-S","-B","-c",
            WORKER,mode,digest,&sha(&payload)
        ]).stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::null()).spawn()
           .map_err(|_|"Could not open the fixed WSL worker.")?;
        let mut stdin=child.stdin.take().expect("piped stdin");
        let stdout=child.stdout.take().expect("piped stdout");
        let (wt,wr)=mpsc::sync_channel(1);
        let (rt,rr)=mpsc::sync_channel(1);
        thread::spawn(move||{let _=wt.send(stdin.write_all(&payload));});
        thread::spawn(move||{
            let mut bytes=Vec::new();
            let out=stdout.take(LIMIT as u64+1).read_to_end(&mut bytes).map(|_|bytes);
            let _=rt.send(out);
        });
        let start=Instant::now();
        loop{
            if office.working_epoch()!=Ok(epoch)||start.elapsed()>=Duration::from_secs(secs+10){
                let _=child.kill();let _=child.wait();
                return Err(HELD.into());
            }
            match child.try_wait(){
                Ok(Some(status)) if status.success()=>break,
                Ok(Some(_))=>return Err(if mode=="probe"{"The pinned WSL profile or offline isolation check did not pass."}else{HELD}.into()),
                Ok(None)=>thread::sleep(Duration::from_millis(40)),
                Err(_)=>{let _=child.kill();let _=child.wait();return Err(HELD.into());}
            }
        }
        wr.recv_timeout(Duration::from_secs(1)).map_err(|_|HELD)?.map_err(|_|HELD)?;
        let bytes=rr.recv_timeout(Duration::from_secs(1)).map_err(|_|HELD)?.map_err(|_|HELD)?;
        if bytes.is_empty()||bytes.len()>LIMIT{return Err(HELD.into());}
        Ok(bytes)
    }
    pub fn probe(office:&WorkingOffice,epoch:u64)->Res<bool>{
        if run_child("probe","-","",office,epoch)?.as_slice()==b"P02_ISOLATED_READY\n"{Ok(true)}
        else{Err("The fixed WSL preflight did not return the expected readiness witness.".into())}
    }
    fn slot(app:&tauri::AppHandle)->Res<PathBuf>{
        let p=app.path().app_local_data_dir().map_err(|_|"Office data is unavailable.")?;
        super::super::validate_fixed_selection(&p,None,true)?;
        if !p.is_dir(){return Err("Office data is unavailable.".into());}
        Ok(p.join("pdfphi-p02-wsl-execution-v1"))
    }
    fn read(p:&Path, cap:usize)->Res<Vec<u8>>{
        super::super::validate_fixed_selection(p,Some("json"),true).map_err(|_|HELD)?;
        let f=OpenOptions::new().read(true).share_mode(1).custom_flags(0x0020_0000)
            .open(p).map_err(|_|HELD)?;
        let meta=f.metadata().map_err(|_|HELD)?;
        if !meta.is_file()||meta.file_attributes()&0x400!=0||meta.len()==0||meta.len()>cap as u64{return Err(HELD.into());}
        let mut b=Vec::new();f.take(cap as u64+1).read_to_end(&mut b).map_err(|_|HELD)?;
        if b.len() as u64!=meta.len(){return Err(HELD.into());}
        Ok(b)
    }
    fn publish(slot:&Path,name:&str,bytes:&[u8])->Res<()>{
        super::super::validate_fixed_selection(slot,None,true)?;
        let temp=slot.join(format!("{name}.pending"));
        let mut f=OpenOptions::new().write(true).create_new(true).open(&temp).map_err(|_|HELD)?;
        f.write_all(bytes).and_then(|_|f.sync_all()).map_err(|_|HELD)?;
        drop(f);
        fs::hard_link(&temp,slot.join(name)).map_err(|_|HELD)?;
        let _=fs::remove_file(temp);
        Ok(())
    }
    fn seal(request:&[u8],packet:&[u8])->String{
        json!({"schema":"phimada.office.pdfphi-wsl.delivery.v1","requestSha":sha(request),"packetSha":sha(packet)}).to_string()
    }
    pub fn recover(app:&tauri::AppHandle)->Res<Value>{
        let slot=slot(app)?;
        let raw=read(&slot.join("request.json"),2048)?;
        let packet=read(&slot.join("return.json"),LIMIT)?;
        if read(&slot.join("seal.json"),2048)?!=seal(&raw,&packet).as_bytes(){return Err(HELD.into());}
        let text=String::from_utf8(raw).map_err(|_|HELD)?;
        let request_sha=sha(text.as_bytes());
        super::super::pdfphi_mailbox_ipc::validate_p02(&text,&request_sha,false)?;
        let packet=String::from_utf8(packet).map_err(|_|HELD)?;
        Ok(json!({"request":text,"requestSha":request_sha,"packetSha":sha(packet.as_bytes()),"packet":packet}))
    }
    pub fn once(app:&tauri::AppHandle,office:Arc<WorkingOffice>,epoch:u64,text:String,digest:String)->Res<Option<Value>>{
        super::super::pdfphi_mailbox_ipc::validate_p02(&text,&digest,true)?;
        let slot=slot(app)?;
        if !matches!(fs::symlink_metadata(&slot),Err(e) if e.kind()==std::io::ErrorKind::NotFound){
            return Err("The WSL P02 slot has already been used. Recover existing evidence.".into());
        }
        probe(&office,epoch)?;
        if rfd::MessageDialog::new().set_title("PhiMadaPrime · Approve exact PDFPhi P02")
            .set_description(format!("Run the four pinned PDFPhi checks once in isolated Ubuntu? Only generated documents. No GitHub writes, merge, or deployment.\n\nRequest SHA-256: {digest}"))
            .set_buttons(rfd::MessageButtons::YesNo).show()!=rfd::MessageDialogResult::Yes{return Ok(None);}
        if office.working_epoch()?!=epoch{return Err("Working Office changed. No PDFPhi tests ran.".into());}
        super::super::pdfphi_mailbox_ipc::validate_p02(&text,&digest,true)?;
        fs::create_dir(&slot).map_err(|_|HELD)?;
        publish(&slot,"request.json",text.as_bytes())?;
        let packet=run_child("once",&digest,&text,&office,epoch)?;
        let header:Value=serde_json::from_slice(&packet).map_err(|_|HELD)?;
        if header["schema"].as_str()!=Some("phimada.office.pdfphi-return.v1")
            ||read(&slot.join("request.json"),2048)?!=text.as_bytes(){return Err(HELD.into());}
        publish(&slot,"return.json",&packet)?;
        publish(&slot,"seal.json",seal(text.as_bytes(),&packet).as_bytes())?;
        recover(app).map(Some)
    }
}

#[tauri::command]
pub async fn native_pdfphi_wsl_live_probe(state:tauri::State<'_,super::OfficeState>)->Result<bool,String>{
    #[cfg(windows)]
    {
        let office=state.working.clone();let epoch=office.working_epoch()?;
        tauri::async_runtime::spawn_blocking(move||local::probe(&office,epoch)).await.map_err(|_|"P02 preflight interrupted.")?
    }
    #[cfg(not(windows))]
    {let _=state;Err("Windows Working Office is required.".into())}
}
#[tauri::command]
pub async fn native_pdfphi_wsl_live_once(app:tauri::AppHandle,state:tauri::State<'_,super::OfficeState>,text:String,request_sha:String)->Result<Option<Value>,String>{
    #[cfg(windows)]
    {
        use std::sync::atomic::Ordering;
        let office=state.working.clone();let epoch=office.working_epoch()?;
        let gate=state.pdfphi_wsl_probe.clone();
        gate.compare_exchange(false,true,Ordering::AcqRel,Ordering::Acquire).map_err(|_|"Another PDFPhi local operation is active.")?;
        let guard=super::Reset(gate);
        tauri::async_runtime::spawn_blocking(move||{let _guard=guard;local::once(&app,office,epoch,text,request_sha)})
            .await.map_err(|_|"P02 interrupted. Recover the receipt; do not retry.")?
    }
    #[cfg(not(windows))]
    {let _=(app,state,text,request_sha);Err("Windows Working Office is required.".into())}
}
#[tauri::command]
pub async fn native_pdfphi_wsl_live_recover(app:tauri::AppHandle,state:tauri::State<'_,super::OfficeState>)->Result<Value,String>{
    #[cfg(windows)]
    {state.working.working_epoch()?;tauri::async_runtime::spawn_blocking(move||local::recover(&app)).await.map_err(|_|"P02 recovery interrupted.")?}
    #[cfg(not(windows))]
    {let _=(app,state);Err("Windows Working Office is required.".into())}
}

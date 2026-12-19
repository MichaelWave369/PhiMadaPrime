import sys,os,re,json,hashlib,subprocess,base64
from pathlib import Path
mode,nonce,expected=sys.argv[1:]
if mode!='once' or not re.fullmatch('[a-f0-9]{32}',nonce) or os.geteuid()==0:
    raise SystemExit('REFUSED_RUNTIME')
home=Path.home()
def candidate(p):
    return (re.fullmatch('[.]phimada-p02-qualification-[a-f0-9]{32}',p.name)
            and p.is_dir() and not p.is_symlink() and p.stat().st_uid==os.geteuid()
            and p.stat().st_mode&0o777==0o700
            and (p/'candidate-ubuntu-profile-v1/node').is_file())
# Fixed app-owned prefix only; no renderer-controlled names or paths.
choices=[p for p in home.glob('.phimada-p02-qualification-*') if candidate(p)]
if len(choices)!=1: raise SystemExit('REFUSED_PROFILE')
base=choices[0]
assert base.resolve()==base and base.stat().st_uid==os.geteuid() and base.stat().st_mode&0o777==0o700
root=base/('integrated-canary-'+nonce)
sha=lambda b:hashlib.sha256(b).hexdigest()
req=json.dumps(dict(authority='none',nonce=nonce,schema='phimada.wsl.integrated.fixture.v1'),separators=(',',':'),sort_keys=True).encode()
if sha(req)!=expected:
    raise SystemExit('REFUSED_REQUEST')
def put(path,data):
    tmp=path.with_suffix('.tmp')
    with tmp.open('xb') as f: f.write(data);f.flush();os.fsync(f.fileno())
    try: os.link(tmp,path)
    finally: tmp.unlink()
    fd=os.open(root,os.O_RDONLY|os.O_DIRECTORY)
    try: os.fsync(fd)
    finally: os.close(fd)
if mode=='once':
    try: root.mkdir(mode=0o700)
    except FileExistsError: raise SystemExit('REFUSED_DUPLICATE')
    put(root/'request.json',req)
    p=base/'candidate-ubuntu-profile-v1'
    tools={'node':p/'node','chromium':base/'tools/chrome-headless-shell-linux64/chrome-headless-shell','poppler':p/'usr/bin/pdftotext'}
    pins={'node':'33a44002e9325102d5c6b62ded489d780fa5de598991538bc3c83187718ce48f','chromium':'e11fc9ce65c96313476f7ee9844b6fb6a9220fb048693cfe9eee00acf4170a9f','poppler':'46e5639c4096edd4bb06963cc7219401f9b91e0390fe40b3ba1482d1b5386c63'}
    def verify():
        for key,path in tools.items():
            if path.resolve()!=path or path.stat().st_uid!=os.geteuid(): raise ValueError('tool ownership')
            with path.open('rb') as f:
                if hashlib.file_digest(f,'sha256').hexdigest()!=pins[key]: raise ValueError('pin drift')
    verify()
    def run(tool,args,seconds,libs=''):
        env=dict(PATH='/usr/bin:/bin',HOME=str(root),LC_ALL='C')
        if libs: env['LD_LIBRARY_PATH']=libs
        r=subprocess.run([str(tools[tool]),*args],capture_output=True,text=True,timeout=seconds,env=env)
        if r.returncode: raise ValueError(tool+' failed: '+r.stderr[:280])
        return r.stdout
    marker=run('node',['-e','console.log(String(17*23))'],8).strip()
    if marker!='391': raise ValueError('node result')
    f=root/'dummy.pdf'
    shared=str(base/'ubuntu-libs/usr/lib/x86_64-linux-gnu')
    run('chromium',['--disable-background-networking','--disable-gpu','--no-first-run','--no-pdf-header-footer','--user-data-dir='+str(root/'chrome-profile'),'--print-to-pdf='+str(f),'data:text/html,<p>PhiP02-fixture-'+marker+'</p>'],20,shared)
    if f.stat().st_size>1024*1024: raise ValueError('unexpected PDF size')
    extracted=run('poppler',[str(f),'-'],8,str(p/'usr/lib/x86_64-linux-gnu')+':'+shared).strip()
    if extracted!='PhiP02-fixture-391': raise ValueError('PDF text not exact: '+repr(extracted)[:120])
    verify()
    receipt=dict(schema='phimada.wsl.integrated.fixture.return.v1',nonce=nonce,request_sha256=expected,classification='SYNTHETIC_ONLY',authority='none',real_pdfphi_run=False,pdf_sha256=sha(f.read_bytes()),tool_pins=pins,result=extracted)
    put(root/'return.json',json.dumps(receipt,separators=(',',':'),sort_keys=True).encode())
if root.resolve()!=root or root.stat().st_uid!=os.geteuid() or (root/'request.json').read_bytes()!=req: raise SystemExit('REFUSED_CUSTODY')
b=(root/'return.json').read_bytes()
assert len(b)<=2048
sys.stdout.buffer.write(b)

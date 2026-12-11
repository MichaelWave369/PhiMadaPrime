"""Replay only the two fixed, repository-owned FT-0 Lean files."""
from hashlib import sha256
import json
import os
from pathlib import Path
import re
import subprocess
import sys
from tempfile import TemporaryDirectory

ROOT=Path(__file__).resolve().parent
RELEASE="v4.36.0"
RELEASE_ARCHIVE_SHA256="2b7ab1ed8b92d2e6abfaf41344823b510064dbc9c0260cac73eb496ab2dea6eb"
STATEMENT="d69165ab3a51b4e83871272a28216fc15a459d6fe5c96ccc4552b432b7ac8c2e"
SOURCE_PINS={
    "FT0.lean":"73af74d480a2d7781237208e16bea3dbab405b2a5a8fa103e52eb8d6bc877d2f",
    "Contract.lean":"37400585a911aa91ba480d5a87463a12f6ab13cfee3ac8d4564b98bd52b2dd22",
}
DECLARATIONS=tuple("PhiEpisteme.FT0."+n for n in (
    "core_decode_encode","core_encode_decode","layered_decode_encode","layered_encode_decode"
))
ALLOWED={"propext","Classical.choice","Quot.sound"}
EXPORT_SHA256="58688bdb9dc26171405298a50362b8eec02c91aaa827b77badcd1b88bd9084f3"
TOOL_PINS = {
    "lean":"db7f559d05795e7af52e42bc966c90240a39dcb9712161c54c97afa546e20c00",
    "leanexport":"8298d4412a1f8986b5dbfd1d9925211778d8d320fc47b72040c8fdfdd5b603d5",
    "leanchecker":"2b2ff08805ace61c935b023f8114ac3f7f1d3bc79cb4e8c47ef7801a5af58798",
    "con-leche":"a6380d68b4fb364189821dd4692569c11536de0a1e3aaefea06028c0d67bb193",
}

def pin(data):
    return sha256(data).hexdigest()

def need(ok,msg):
    if not ok:
        raise ValueError(msg)
def file_pin(p):
    with p.open("rb") as f:
        from hashlib import file_digest
        return file_digest(f,"sha256").hexdigest()

def parse_assumptions(stdout, targets):
    found={}
    for line in stdout.splitlines():
        empty=re.fullmatch(r"'([\w.]+)' does not depend on any axioms",line)
        some=re.fullmatch(r"'([\w.]+)' depends on axioms: \[(.*)\]",line)
        need(bool(empty or some),"unrecognized axiom report line: "+line)
        report=empty or some
        key=report.group(1)
        need(key not in found,"duplicate axiom report")
        found[key]=sorted(some.group(2).split(", ")) if some else []
    need(set(found)==set(targets),"wrong or incomplete declaration coverage")
    return found

def policy(report):
    for deps in report.values():
        need(set(deps)<=ALLOWED,"forbidden axiom dependency")

def source_bytes():
    result={}
    for name,expected in SOURCE_PINS.items():
        with (ROOT/name).open("rb") as f:
            data=f.read(16385)
        need(len(data)<=16384 and pin(data)==expected,"fixed proof input pin mismatch: "+name)
        result[name]=data
    return result

def invoke(tool,args,work,env):
    proc=subprocess.run([str(tool),*args],cwd=work,env=env,capture_output=True,timeout=30)
    if len(proc.stdout)+len(proc.stderr)>16384:
        raise ValueError("unexpected Lean output size")
    return proc.returncode,proc.stdout.decode("utf-8"),proc.stderr.decode("utf-8")

def validate_export(path):
    need(path.stat().st_size<=8*1024*1024 and file_pin(path)==EXPORT_SHA256,"export pin mismatch")
    names={0:""}
    theorems=set()
    with path.open(encoding="utf-8") as f:
        for line in f:
            item=json.loads(line)
            if "in" in item:
                part=item.get("str") or item["num"]
                prefix=names[part["pre"]]
                label=part["str"] if "str" in part else str(part["i"])
                names[item["in"]]=(prefix+"." if prefix else "")+label
            if "thm" in item:
                theorems.add(names[item["thm"]["name"]])
    need(set(DECLARATIONS)<=theorems,"export missing a target theorem declaration")

def run(release_root,archive):
    need(file_pin(archive)==RELEASE_ARCHIVE_SHA256,"official archive digest mismatch")
    lean=release_root/"bin/lean"
    tools={n:release_root/"bin"/n for n in TOOL_PINS}
    for name,tool in tools.items():
        need(file_pin(tool)==TOOL_PINS[name],"binary digest mismatch: "+name)
    sources=source_bytes()
    finite=json.loads((ROOT.parent/"ft0-golden.json").read_bytes())
    need(finite["statement_sha256"]==STATEMENT and pin(finite["statement"].encode("ascii"))==STATEMENT,
         "finite statement drift")
    with TemporaryDirectory(prefix="epi-ft0-proof-") as d:
        work=Path(d)
        env=dict(PATH=str(lean.parent)+":/usr/bin:/bin",HOME=d,LEAN_PATH=d,LC_ALL="C")
        version=invoke(lean,["--version"],work,env)
        need(version[0]==0 and "version 4.36.0," in version[1] and "x86_64-unknown-linux-gnu" in version[1]
             and not version[2],"unexpected Lean toolchain")
        for name,b in sources.items():
            (work/name).write_bytes(b)
        strict=["-DwarningAsError=true","-DmaxHeartbeats=1000000"]
        compile_result=invoke(lean,[*strict,"-o","FT0.olean","FT0.lean"],work,env)
        need(compile_result==(0,"",""),"FT0 compile did not finish cleanly: "+repr(compile_result))
        contract=invoke(lean,[*strict,"Contract.lean"],work,env)
        need(contract[0]==0 and not contract[2],"locked contract failed: "+repr(contract))
        axioms=parse_assumptions(contract[1],DECLARATIONS)
        policy(axioms)
        export=work/"FT0.ndjson"
        with export.open("xb") as out:
            exporting=subprocess.run([str(tools["leanexport"]),"FT0","--",*DECLARATIONS],
                                     cwd=work,env=env,stdout=out,stderr=subprocess.PIPE,timeout=30)
        need(exporting.returncode==0 and not exporting.stderr,"Lean export failed")
        validate_export(export)
        recheck=invoke(tools["leanchecker"],["--silent","--from-export","FT0.ndjson"],work,env)
        need(recheck==(0,"",""),"official kernel export replay failed: "+repr(recheck))
        second=invoke(tools["con-leche"],["--verified","--jobs=1","FT0.ndjson"],work,env)
        need(second[0]==0 and re.search(r"accepted 1417 declarations \(--verified\)",second[1]+second[2]),
             "independent con-leche verification failed: "+repr(second))
        negatives={}
        for name,program,fragment in [
            ("FalseClaim","example : (144 : Nat) = 143 := by decide\n","false"),
            ("AdmittedClaim","example : False := by sorry\n","sorry"),
            ("WrongContract", "import FT0\nopen PhiEpisteme.FT0\nexample (d p r : Fin 12) : (encodeCore d p r).val = 143*d.val + 12*p.val + r.val := rfl\n","Type mismatch"),
        ]:
            (work/(name+".lean")).write_text(program,encoding="utf-8")
            rc,o,e=invoke(lean,[*strict,name+".lean"],work,env)
            need(rc!=0 and fragment in o+e,"negative control not refused as expected: "+name+" "+o+e)
            negatives[name]="REFUSED_BY_LEAN"
        (work/"ForbiddenAxiom.lean").write_text("axiom unapproved : False\ntheorem untrusted : False := unapproved\n#print axioms untrusted\n",encoding="utf-8")
        rc,o,e=invoke(lean,[*strict,"ForbiddenAxiom.lean"],work,env)
        need(rc==0 and not e,"custom axiom control must compile before policy")
        report=parse_assumptions(o,["untrusted"])
        try:policy(report)
        except ValueError:negatives["ForbiddenAxiom"]="REFUSED_BY_POLICY_AFTER_COMPILE"
        else:raise ValueError("custom axiom escaped rejection")
    return dict(schema="phimadaprime.episteme.lean-replay.v1",mission_id="first-theorem-ft0",
                authority="none",status="LEAN_KERNEL_CHECKED",statement_sha256=STATEMENT,
                release=RELEASE,archive_sha256=RELEASE_ARCHIVE_SHA256,lean_version=version[1].strip(),
                tool_sha256=TOOL_PINS,export_sha256=EXPORT_SHA256,independent_checker="con-leche --verified",
                source_sha256=SOURCE_PINS,transitive_axioms=axioms,
                fresh_kernel_recheck=True,independent_kernel=True,negative_controls=negatives)

if __name__=="__main__":
    if len(sys.argv)!=3:
        raise SystemExit("usage: python3 -B replay.py VERIFIED_RELEASE_ROOT OFFICIAL_ARCHIVE")
    try:
        print(json.dumps(run(Path(sys.argv[1]).resolve(),Path(sys.argv[2]).resolve()),
                         sort_keys=True,ensure_ascii=True,separators=(",",":")))
    except (ValueError,OSError,subprocess.TimeoutExpired) as e:
        raise SystemExit("FT-0 Lean replay refused: "+str(e)) from None


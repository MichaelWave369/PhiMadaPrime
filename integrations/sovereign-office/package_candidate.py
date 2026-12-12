"""Assemble the independent #94 kit offline. No installers are executed."""
import argparse
import hashlib
import io
import json
from pathlib import Path
import subprocess
import tempfile
import zipfile

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
RELEASE = "src-tauri/target/release/"
SETUP = "PhiMadaPrime_0.2.0_x64-setup.exe"
APP = "PhiMadaPrime.exe"
WORKER = "foundry-worker.exe"
WITNESS = "windows-installer-witness.json"
BUILD = json.loads((HERE/"build-94.json").read_bytes())
ARCHIVE_SHA = "5e1f43964bcce00f85aee62c369f016dc3a343302bdd147c9d02153a29a33002"


def sha(raw):
    return hashlib.sha256(raw).hexdigest()


def require(value, problem):
    if not value:
        raise ValueError(problem)


def verify_pe(data, machine):
    offset = int.from_bytes(data[60:64], "little")
    require(data[:2] == b"MZ" and data[offset:offset+4] == b"PE\0\0" and
            int.from_bytes(data[offset+4:offset+6], "little") == machine, "Wrong executable format")


def verify_witness(raw):
    w = json.loads(raw)
    require(sha(raw) == BUILD["witness_sha256"]
            and w["schema"] == "phimada.windows.installer.witness.v1"
            and w["event"] == "pull_request" and w["run_id"] == BUILD["run"]
            and w["signed"] is False and w["field_accepted"] is False
            and w["pull_request_head_sha"] == BUILD["pr_head"]
            and w["actual_checkout_sha"] == BUILD["ci_checkout"]
            and w["actual_tree_sha"] == BUILD["tree"]
            and w["standalone_app_sha256"] == BUILD["standalone_sha256"]
            and {SETUP: w["installer_sha256"], APP: w["nsis_app_sha256"],
                 WORKER: w["nsis_worker_sha256"]} == BUILD["sha256"], "Unexpected installer witness")


def payload(archive, seven):
    require(archive.stat().st_size == BUILD["artifact"]["size_bytes"], "Wrong artifact size")
    data = archive.read_bytes()
    require(sha(data) == ARCHIVE_SHA == BUILD["artifact"]["sha256"], "Wrong Actions artifact")
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        setup = z.read(RELEASE+"bundle/nsis/"+SETUP)
        witness = z.read(WITNESS)
        verify_witness(witness)
        require(sha(setup) == BUILD["sha256"][SETUP], "Installer differs")
        require(sha(z.read(RELEASE+APP)) == BUILD["standalone_sha256"], "Standalone app differs")
        require(sha(z.read(RELEASE+WORKER)) == BUILD["sha256"][WORKER], "Standalone worker differs")
        parts = {SETUP: setup, WITNESS: witness,
                 "evidence/foundry-runtime-sha256.txt": z.read("foundry-runtime-sha256.txt"),
                 "licenses/PhiBot.txt": z.read("foundry/LICENSE"),
                 "licenses/Continuum.txt": z.read("integrations/continuum/LICENSE")}
    verify_pe(setup, 0x14c)
    with tempfile.TemporaryDirectory() as temp:
        path = Path(temp)/SETUP
        path.write_bytes(setup)
        for name in [APP, WORKER]:
            raw = subprocess.run([seven, "x", "-so", "-bso0", "-bsp0", "--", str(path), name],
                                 check=True, capture_output=True, timeout=60).stdout
            verify_pe(raw, 0x8664)
            require(sha(raw) == BUILD["sha256"][name], f"NSIS payload differs for {name}")
    return parts


def assets():
    parts = {}
    for name in ["START-HERE.txt", "WaveLab.html", "build-94.json", "Check-WaveLab.ps1",
                 "sampling_reference.py", "sampling-v1.json", "verify_installed.py"]:
        parts[name] = (HERE/name).read_bytes()
    for name in ["engineering.md", "linux-cpu-01.json", "linux-cpu-02.json", "linux-cpu-03.json"]:
        parts["evidence/"+name] = (HERE/name).read_bytes()
    parts["WaveLab-acceptance.md"] = (ROOT/"docs/WaveLab-acceptance.md").read_bytes()
    parts["verify_handoff.py"] = (ROOT/"integrations/workforce/verify_handoff.py").read_bytes()
    parts["foundry-expected-manifests.json"] = (ROOT/"src-tauri/src/foundry-expected-manifests.json").read_bytes()
    parts["licenses/PhiMadaPrime.txt"] = (ROOT/"LICENSE").read_bytes()
    require(sha(parts["foundry-expected-manifests.json"]) ==
            "6e0850bb244f3a6bc8ce2122da915366e61839304d7b854dcf2ad7668957a0b2", "Wrong manifests")
    for pin in [*BUILD["sha256"].values(), BUILD["pr_head"]]:
        require(pin.encode() in parts["WaveLab.html"], "Worksheet references another build")
    return parts


def package(parts, recovery=False):
    require([name for name in parts if name.lower().endswith(".exe")] == [SETUP],
            "Only the installer may be shipped")
    if recovery:
        parts = dict(parts)
        del parts[SETUP]
        for name in ["RECOVERY.txt", "Recover-Installer.ps1"]:
            parts[name] = (HERE/name).read_bytes()
    sums = "".join(f"{sha(raw)}  {name}\n" for name, raw in sorted(parts.items()))
    out = io.BytesIO()
    with zipfile.ZipFile(out, "w") as z:
        for name, raw in sorted({**parts, "SHA256SUMS.txt": sums.encode("ascii")}.items()):
            item = zipfile.ZipInfo(name, date_time=(2026, 12, 12, 0, 0, 0))
            item.create_system = 3
            item.external_attr = 0o100644 << 16
            z.writestr(item, raw)
    return out.getvalue()


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("artifact", type=Path)
    p.add_argument("output", type=Path)
    p.add_argument("--seven", default="7z", help="Trusted local 7-Zip executable")
    p.add_argument("--recovery", action="store_true", help="Omit setup and include the offline extractor")
    args = p.parse_args()
    kit = package({**payload(args.artifact, args.seven), **assets()}, args.recovery)
    with args.output.open("xb") as f:
        f.write(kit)
    print(sha(kit), args.output.name)

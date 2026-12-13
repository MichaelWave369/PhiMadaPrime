"""Build a fresh offline field kit. Only explicit public files are included."""
import hashlib
from pathlib import Path
import re
import subprocess
import sys
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

base = "db3f377dfde830977494eefa159c6b0a6380eec3"
root = Path(__file__).resolve().parents[1]
sheet = "integrations/qualification/WaveLab-0.12.0.html"
files = {p: (root / p).read_bytes() for p in [sheet, "docs/qualification.md"]}
files["START-HERE.txt"] = (
    "Read docs/qualification.md first. Open " + sheet +
    " in Edge or Chrome. Keep private records outside this kit.\r\n"
).encode()
paths = set(re.findall(r'data-doc="([^"#]+)', files[sheet].decode()))
paths.update(["integrations/sovereign-office/" + name for name in
              ("Check-WaveLab.ps1", "sampling-v1.json", "sampling_reference.py")])
paths.add("experiments/cognitive-foundry/evidence/evaluation.json")
for path in sorted(paths):
    if not re.fullmatch(r"(?:docs|integrations|experiments)/[a-zA-Z0-9_/-]+\.(?:md|ps1|py|json)", path):
        raise ValueError(path)
    files[path] = subprocess.check_output(["git", "show", base + ":" + path], cwd=root)
files["SHA256SUMS.txt"] = "".join(
    f"{hashlib.sha256(data).hexdigest()}  {path}\n" for path, data in sorted(files.items())
).encode()
with ZipFile(sys.argv[1], "x") as out:
    for path, data in sorted(files.items()):
        out.writestr(ZipInfo(path), data, compress_type=ZIP_DEFLATED)

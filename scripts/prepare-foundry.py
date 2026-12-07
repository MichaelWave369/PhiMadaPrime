"""Extract only the pinned, bundled Foundry bytes; never fetch at runtime."""
import hashlib
from pathlib import Path
import zipfile
root = Path(__file__).resolve().parents[1] / "foundry"
archive = root / "reference.zip"
PIN = "1cd1084941b8d01743b0f3e592ba634e0e6cd1110bbba8f8b958af17f65a1cf9"
if hashlib.sha256(archive.read_bytes()).hexdigest() != PIN:
    raise SystemExit("Foundry archive fingerprint mismatch")
destination = root / "reference"
with zipfile.ZipFile(archive) as bundle:
    for entry in bundle.infolist():
        path = (destination / entry.filename).resolve()
        if not path.is_relative_to(destination.resolve()) or entry.is_dir():
            raise SystemExit("Invalid archive path")
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(bundle.read(entry))

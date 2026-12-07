"""Stage the already-built pinned upstream numeric evaluator for the Office worker."""
import hashlib
import os
from pathlib import Path
import shutil

root = Path(__file__).resolve().parents[1] / "foundry"
binary = "phidesigner-native.exe" if os.name == "nt" else "phidesigner-native"
source = root / "native/target/release" / binary
if not source.is_file() or not 0 < source.stat().st_size <= 16 * 1024 * 1024:
    raise SystemExit("Missing or oversized native Foundry evaluator; build with cargo --release --locked")
staged = root / "native-runtime"
staged.mkdir(exist_ok=True)
shutil.copy2(source, staged / binary)
pin = hashlib.sha256((staged / binary).read_bytes()).hexdigest()
(staged / "sha256.txt").write_text(pin + "\n", encoding="ascii")
print(pin)

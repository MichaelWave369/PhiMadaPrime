"""Single-request, proposal-only adapter for the bundled original Foundry."""
import sys
import base64
import hashlib
import os
from pathlib import Path
from foundry import canonical, parse, propose, read_bytes, SPECIALISTS
from phidesigner.network import Designer
from phidesigner.corpus import brief
from phidesigner.ir import validate, svg
from specialists.registry import DOMAINS
from specialists.runtime import Specialist

ROOT = Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parent / "reference")) / "reference" if getattr(sys, "frozen", False) else Path(__file__).resolve().parent / "reference"
PINS = {
    "designer": "6643e4ab1f1f4a66b31e9d99fe1123ad1ecfe0c8874475bbf751eac0f1ef91b6",
    "animator": "a244281a2d7c4763ee0b27d801b8098c8f76ae30cca4b7f3bf5dcd6d54b385d3",
    "architect": "2ae6919b37157f5faade355fc97923fafd615c44dca430ed8e70c94b2dc8765f",
    "composer": "fcd0abce446ec4c3d7dfbda4d060d8d5c8d52cf2e8494262c8c6732ec4e921df",
    "developer": "03284add4766163b1ceb3c813a03fef9a0990f1b7d15a987ce0fe61b5b15001e",
    "engineer": "d4c044152092cd89f84e0e4106260c29451b816262835eac83bd8621d36a41e3",
    "orchestrator": "ee0ce5597ac05e43b29ccfb1a4e641352a5f6fe226d38caeda003a0907b0831b",
    "scientist": "d865aef59a2c25ccf47a4349e98d5694e9c3664b722aeedaef9c2d2e96ca7d24",
    "sculptor": "50222aca3847ad077ca0bc8706fd2d487641f4a225d8092ead4caf5c99e0a6ad",
}
SOURCE = "cd5c5f5c406e5788b8ad9fa34ab20aeaab4353bd"

def native_engine():
    # Fixed packaged path, never supplied by IPC or an environment variable.
    bundle = Path(sys._MEIPASS) if getattr(sys, "frozen", False) else Path(__file__).resolve().parent
    stem = "phidesigner-native.exe" if os.name == "nt" else "phidesigner-native"
    path = bundle / "native-runtime" / stem
    pin = read_bytes(bundle / "native-runtime" / "sha256.txt", 128).decode("ascii").strip()
    with path.open("rb") as stream:
        digest = hashlib.sha256()
        total = 0
        for chunk in iter(lambda: stream.read(64 * 1024), b""):
            total += len(chunk)
            if total > 16 * 1024 * 1024:
                raise ValueError("Native evaluator exceeds binary size limit")
            digest.update(chunk)
    if len(pin) != 64 or digest.hexdigest() != pin:
        raise ValueError("Native evaluator fingerprint mismatch")
    return path, pin

def load(name, native):
    if name not in PINS:
        raise ValueError("Unknown Foundry specialist")
    if name == "designer":
        return Designer(ROOT / "runs/first-canvas", native=native, expected_checkpoint=PINS[name])
    return Specialist(DOMAINS[name], ROOT / "runs/foundry-second-wave" / name, native=native, pin=PINS[name])

def example(name):
    path = "examples/poster.json" if name == "designer" else f"examples/specialists/{name}.json"
    return parse(read_bytes(ROOT / path, 8192))

def execute(request):
    if type(request) is not dict or request.get("operation") not in ("catalog", "infer"):
        raise ValueError("Unsupported operation")
    if request["operation"] == "catalog":
        if set(request) != {"operation"}:
            raise ValueError("Unexpected catalog fields")
        native, engine_sha = native_engine()
        suite = parse(read_bytes(ROOT / "evidence/specialists-v0.1.0.json"))
        designer = parse(read_bytes(ROOT / "evidence/evaluation.json"))
        return {"source_sha": SOURCE, "authority": "none", "backend": "rust-cpu",
                "native_sha256": engine_sha, "models": [
            {"id": name, "manifest": load(name, native).manifest, "example": example(name),
             "reference_evaluation": designer if name == "designer" else suite["suite"][name]["evaluation"]}
            for name in PINS]}
    if set(request) != {"operation", "specialist", "brief"}:
        raise ValueError("Unexpected inference fields")
    name = request["specialist"]
    if type(name) is not str:
        raise ValueError("Invalid specialist")
    native, engine_sha = native_engine()
    model = load(name, native)
    intent = brief(request["brief"]) if name == "designer" else DOMAINS[name].validate(request["brief"])
    proposal = propose(model, intent).to_dict()
    if name == "designer":
        validate(proposal["artifact"])
        metrics = model.report(proposal["artifact"], intent)
    else:
        metrics = DOMAINS[name].check(intent, proposal["artifact"])
    extensions = {"designer": ".svg", "architect": ".svg", "composer": ".mid",
                  "engineer": ".cir", "animator": ".svg", "sculptor": ".obj", "developer": ".diff"}
    extension = extensions.get(name)
    export = None
    if extension:
        encoded = svg(proposal["artifact"]).encode("utf-8") if name == "designer" else DOMAINS[name].export(proposal["artifact"], extension)
        export = {"extension": extension, "base64": base64.b64encode(encoded).decode("ascii")}
    return {"schema": "phimada.foundry.review.v1", "source_sha": SOURCE,
            "backend": "rust-cpu", "native_sha256": engine_sha, "authority": "none", "structurally_valid": True,
            "dispatch_authority": False, "merge_authority": False,
            "brief": intent, "proposal": proposal, "metrics": metrics, "export": export}

def main():
    try:
        data = sys.stdin.buffer.read(16385)
        if len(data) > 16384:
            raise ValueError("Request exceeds limit")
        output = canonical(execute(parse(data)))
        if len(output) > 1_000_000:
            raise ValueError("Response exceeds limit")
        sys.stdout.buffer.write(output)
    except (ValueError, TypeError, KeyError, OSError, RecursionError) as exc:
        print(str(exc)[:240], file=sys.stderr)
        return 2
    return 0

if __name__ == "__main__":
    raise SystemExit(main())

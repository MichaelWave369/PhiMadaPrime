"""User-invoked offline review of the single built-in FT-0 fixture."""
from hashlib import sha256
import json
from pathlib import Path
import sys
from types import ModuleType
from verify_ft0 import expected, unique, verify

PIN = "bb51df2fa556e9df1dba5bf14528ae725fc0fbc1"
SCHEMA = "phimadaprime.episteme.discovery-packet.v1"
VENDOR = Path(__file__).resolve().parent / "vendor"
MAX = 8192
SOURCES = (
    ("phidiscovery", "phidiscovery", "phidiscovery/__init__.py"),
    ("phidiscovery.engine", "phidiscovery", "phidiscovery/engine.py"),
    ("phidiscovery.domains", "phidiscovery.domains", "phidiscovery/domains/__init__.py"),
    ("phidiscovery.challenge", "phidiscovery", "phidiscovery/challenge.py"),
)

SOURCE_SHA256 = {
    "phidiscovery/__init__.py": "58ad8a578068d1e1ac355455a6676ddd27a61247a571d6b8fabec2194266674b",
    "phidiscovery/engine.py": "f2aa1e6f760ec0d07815b1ad384b3c03026ebd9ae50c831e5233d90dcfdf0498",
    "phidiscovery/domains/__init__.py": "eaa6db5df06320688a9904c6df8324d2815a5b9194f3db39aaf52b1977690f04",
    "phidiscovery/challenge.py": "4d8b7f88d7f39d4e168366715f29f7adbc35d931fa3de35fa06e2cb5a8f91022"
}

def canonical(value):
    return json.dumps(value, ensure_ascii=False, sort_keys=True,
                      separators=(",", ":"), allow_nan=False).encode("utf-8")

def digest(value):
    return sha256(canonical(value)).hexdigest()

def wrap(receipt):
    return dict(schema=SCHEMA, authority="none", review_profile="synthetic-ft0-only",
                phidiscovery_revision=PIN, receipt=receipt)

def parse_packet(raw):
    if len(raw) > MAX:
        raise ValueError("FT-0 review packet exceeds the byte budget")
    data = json.loads(raw.decode("utf-8"), object_pairs_hook=unique)
    if canonical(data) != canonical(wrap(expected())):
        raise ValueError("Packet does not match the sole supported FT-0 receipt and profile")
    return data

def challenge_engine():
    if any(k=="phidiscovery" or k.startswith("phidiscovery.") for k in sys.modules):
        raise ValueError("Preloaded PhiDiscovery is not accepted by the scoped runner")
    sources=[]
    for name, package, path in SOURCES:
        with (VENDOR/path).open("rb") as f:
            raw=f.read(16385)
        if len(raw)>16384 or sha256(raw).hexdigest()!=SOURCE_SHA256[path]:
            raise ValueError("Pinned review source did not match: "+path)
        sources.append((name,package,path,raw))
    # Load only the verified bytes from fixed local files. No global package,
    # arbitrary plugins, .pyc lookup, or code received in a review packet.
    loaded=[]
    try:
        for name,package,path,raw in sources:
            m=ModuleType(name)
            m.__package__=package
            if path.endswith("/__init__.py"):
                m.__path__=[]
            sys.modules[name]=m
            loaded.append(name)
            exec(compile(raw,path,"exec"),m.__dict__)
        return sys.modules["phidiscovery.challenge"].challenge
    except BaseException:
        for name in reversed(loaded):
            sys.modules.pop(name,None)
        raise

def bundle_for(packet):
    r=packet["receipt"]
    return dict(
        schema_version="1.0", project=dict(name="PhiEpisteme FT-0 (built-in fixture)", domain="finite_math"),
        candidates=[dict(id="ft0", label="Fixed mixed-radix label mapping",
                         hypothesis=r["statement"],
                         assumptions=["Each input digit is an integer from 0 through 11.",
                                      "The fourth coordinate is the most significant digit in the layered domain."],
                         alternatives=["The implementation orders layer and domain differently.",
                                       "An off-by-one error admits the first ID outside the declared range."],
                         discriminating_tests=[dict(id="mixed-radix-boundaries",
                           measurement="Independently enumerate both tuple spaces and check the first excluded ID.",
                           prediction_if_claim="Exactly 1728 and 20736 labels round-trip under the locked definition.",
                           prediction_if_alternative="A tuple order or boundary discrepancy is found.",
                           decision_rule="Preserve discrepancies and refuse formal or empirical promotion.")])],
        evidence=[dict(id="native-ft0-fixture", candidate_id="ft0", kind="finite-receipt",
                       relation="inconclusive",
                       statement="A finite implementation receipt is not eligible empirical evidence or a formal proof.",
                       source=dict(type="synthetic", locator="urn:sha256:"+digest(r), independence_group="ft0-fixture"))])

def review(raw):
    packet=parse_packet(raw)
    bundle=bundle_for(packet)
    engine=challenge_engine()
    try:
        plan=engine(bundle,root=None)
    finally:
        for name,_,_ in reversed(SOURCES):
            sys.modules.pop(name,None)
    if len(plan["candidates"])!=1 or plan["candidates"][0]["current_evidence_stage"]!="insufficient_evidence":
        raise ValueError("Unexpected PhiDiscovery eligibility for the fixture")
    if plan["candidates"][0]["evidence_index"]["eligible_support_ids"]:
        raise ValueError("Synthetic fixture was promoted to support")
    return dict(schema="phimadaprime.episteme.discovery-review.v1", authority="none",
                formal_proof="NOT_RUN", phidiscovery_revision=PIN,
                packet_sha256=digest(packet), finite_receipt_sha256=digest(packet["receipt"]),
                input_bundle_sha256=digest(bundle), plan=plan)

def main(argv):
    if len(argv)==2 and argv[0]=="--pack":
        try:
            with open(argv[1],"rb") as f:
                raw=f.read(4097)
            verify(raw)
        except (ValueError, TypeError, RecursionError, OSError) as err:
            raise SystemExit("FT-0 receipt refused: "+str(err)) from None
        print(canonical(wrap(expected())).decode("utf-8"))
        return
    if len(argv)!=1:
        raise SystemExit("usage: python3 -B review_ft0.py PACKET.json or --pack RECEIPT.json")
    try:
        with open(argv[0],"rb") as f:
            report=review(f.read(MAX+1))
    except (ValueError, TypeError, RecursionError, OSError) as err:
        raise SystemExit("FT-0 review refused: "+str(err)) from None
    print(canonical(report).decode("utf-8"))

if __name__=="__main__":
    main(sys.argv[1:])


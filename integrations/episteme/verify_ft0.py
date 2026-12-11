"""Independent exhaustive FT0 oracle. Reads bounded JSON; never executes a receipt."""
from hashlib import sha256
from itertools import product
import json
import sys

STATEMENT = "FT0.v1: radix 12; core e(d,p,r)=144*d+12*p+r in [0,1728); layered e(l,d,p,r)=1728*l+144*d+12*p+r in [0,20736); each digit in [0,12); encode and decode are mutual inverses in both domains."
DOMAIN = b"phimadaprime.episteme.ft0.mapping.v1\n"

def expected():
    digest = sha256(DOMAIN)
    cases = []
    # Product iteration uses positional ordinal and the explicit closed-form weights.
    for weights in ((144, 12, 1), (1728, 144, 12, 1)):
        n = len(weights)
        count = 0
        for ordinal, digits in enumerate(product(range(12), repeat=n)):
            ident = sum(d * w for d, w in zip(digits, weights))
            if ident != ordinal:
                raise ValueError("not bijective in the fixed domain")
            row = ",".join(map(str, digits))
            digest.update(f"{n}|{ident}|{row}\n".encode("ascii"))
            count += 1
        cases.append(dict(width=n, states=count, encode_decode_checks=count, decode_encode_checks=count))
    return dict(schema="phimadaprime.episteme.finite-receipt.v1", mission_id="first-theorem-ft0",
                status="FINITE_CHECKED", statement=STATEMENT,
                statement_sha256=sha256(STATEMENT.encode("ascii")).hexdigest(),
                mapping_sha256=digest.hexdigest(), cases=cases, authority="none", formal_proof="NOT_RUN",
                dependencies="builtin integer arithmetic; no external sources")

def unique(pairs):
    result = {}
    for k, v in pairs:
        if k in result:
            raise ValueError("duplicate JSON key")
        result[k] = v
    return result

def verify(raw):
    if len(raw) > 4096:
        raise ValueError("receipt exceeds budget")
    actual = json.loads(raw, object_pairs_hook=unique)
    # Canonical JSON comparison also rejects bool/int and float/int substitutions.
    if json.dumps(actual, sort_keys=True) != json.dumps(expected(), sort_keys=True):
        raise ValueError("receipt differs from independent fixed-domain oracle")

if __name__ == "__main__":
    if sys.argv[1:] == ["--expected"]:
        print(json.dumps(expected(), indent=2))
    elif len(sys.argv) == 2:
        with open(sys.argv[1], "rb") as f:
            verify(f.read(4097))
        print("FT0 receipt matches independent finite oracle; no formal proof or authority")
    else:
        raise SystemExit("usage: verify_ft0.py RECEIPT or --expected")


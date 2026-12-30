"""Construct R4: owner-local, unbound room proposal; no runtime or writes."""
from __future__ import annotations

import argparse
from hashlib import sha256
import json
from pathlib import Path
import sys

_MAX_REGISTRY = 256 * 1024
_MAX_RECEIPT = 4096
_IDS = {f"{n:02d}" for n in range(1, 37)}
_PERMISSION_KEYS = {
    "provider_calls", "filesystem_broker", "dispatch", "anc_awards",
    "tmc_writes", "git_mutations", "native_activation",
}
_EXPECTED_RECEIPT = {
    "format": "phi.construct.review-receipt/1",
    "capability": "audio.funk-sync.describe",
    "producer": "focusbridge21",
    "catalogSha256": "71d8bea91e82b21473b6216dbaff3cf286fdec6547adb32bf31271692c7c6c89",
    "evidence": "synthetic-unverified",
    "result": "schema-reviewed",
    "authority": "none",
    "execution": "blocked",
    "persistence": "not-authorized"
}
_DENIED = "Unsupported or non-provisional input; no binding proposed."


def _unique(pairs):
    out = {}
    for k, v in pairs:
        if k in out:
            raise ValueError(_DENIED)
        out[k] = v
    return out


def _reject_constant(_value):
    raise ValueError(_DENIED)


def _parse(raw: bytes, limit: int) -> dict:
    if type(raw) is not bytes or not 0 < len(raw) <= limit:
        raise ValueError(_DENIED)
    try:
        data = json.loads(raw.decode("utf-8-sig"), object_pairs_hook=_unique,
                          parse_constant=_reject_constant)
    except (ValueError, RecursionError) as e:
        raise ValueError(_DENIED) from e
    if not isinstance(data, dict):
        raise ValueError(_DENIED)
    return data


def propose_room_binding(home_bytes: bytes, construct_bytes: bytes,
                         receipt_bytes: bytes, *, local_private_ack: bool = False) -> dict:
    """Verify declared candidate identity only; opt-in is not owner authentication."""
    if local_private_ack is not True:
        raise PermissionError("Explicit local-private review is required.")
    home = _parse(home_bytes, _MAX_REGISTRY)
    construct = _parse(construct_bytes, _MAX_REGISTRY)
    receipt = _parse(receipt_bytes, _MAX_RECEIPT)
    if receipt != _EXPECTED_RECEIPT:
        raise ValueError(_DENIED)
    rooms = home.get("rooms")
    if (home.get("operation") != "ΦHomeWeave369"
            or type(home.get("roomCount")) is not int or home["roomCount"] != 36
            or not isinstance(rooms, list) or len(rooms) != 36
            or any(not isinstance(r, dict) or not isinstance(r.get("id"), str) for r in rooms)
            or {r["id"] for r in rooms} != _IDS):
        raise ValueError(_DENIED)
    permissions = construct.get("permissions")
    if (construct.get("schema") != "phi.home.construct.registry/1"
            or construct.get("capability_id") != "phi-construct"
            or construct.get("owner_authority") != "NONE"
            or construct.get("readiness") != "OFFLINE_CANDIDATE"
            or "runtime_endpoint" not in construct or construct["runtime_endpoint"] is not None
            or construct.get("surface_kind") != "local-preview"
            or not isinstance(permissions, dict) or set(permissions) != _PERMISSION_KEYS
            or any(v is not False for v in permissions.values())):
        raise ValueError(_DENIED)
    office = construct.get("office_surface")
    surfaces = construct.get("surfaces")
    if (not isinstance(office, dict) or office.get("id") != "office-preview"
            or office.get("provisional") is not True
            or not isinstance(office.get("room_id"), str) or office["room_id"] not in _IDS
            or not isinstance(surfaces, list) or len(surfaces) > 36
            or any(not isinstance(s, dict) for s in surfaces)):
        raise ValueError(_DENIED)
    matches = [s for s in surfaces if s.get("id") == "office-preview"]
    candidate_id = office["room_id"]
    if len(matches) != 1 or matches[0].get("room_id") != candidate_id:
        raise ValueError(_DENIED)
    room = next(r for r in rooms if r["id"] == candidate_id)
    if (room.get("approved") is not False
            or room.get("status") != "PROPOSED_README_EVIDENCE_NOT_RUNTIME_QUALIFIED"
            or room.get("runtimeStatus") != "NOT_QUALIFIED"
            or room.get("capabilityBindings") != [] or room.get("modelBindings") != []):
        raise ValueError(_DENIED)
    # Only a declared provisional identity and exact input fingerprints travel.
    # No names, paths, model IDs, credentials, runtime endpoints or source contents.
    return {
        "format": "phi.construct.room-binding.proposal/1",
        "candidateRoomId": candidate_id,
        "homeRoomId": None,
        "capability": receipt["capability"],
        "state": "PROPOSED_UNBOUND",
        "evidence": "synthetic-unverified",
        "dataClass": "OWNER_PRIVATE",
        "authorization": "NONE",
        "serviceBound": False,
        "runtimeAuthorized": False,
        "runtimeVerified": False,
        "publicExportAuthorized": False,
        "persistenceAuthorized": False,
        "sourceSha256": {
            "homeRegistry": sha256(home_bytes).hexdigest(),
            "constructRegistry": sha256(construct_bytes).hexdigest(),
            "reviewReceipt": sha256(receipt_bytes).hexdigest(),
        },
    }


def _read(path: Path, limit: int) -> bytes:
    if not path.is_file():
        raise ValueError(_DENIED)
    with path.open("rb") as stream:
        raw = stream.read(limit + 1)
    if len(raw) > limit:
        raise ValueError(_DENIED)
    return raw


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description="Owner-local Construct provisional room proposal; no binding or activation.")
    parser.add_argument("--home-registry", type=Path, required=True)
    parser.add_argument("--construct-registry", type=Path, required=True)
    parser.add_argument("--receipt", type=Path, required=True)
    parser.add_argument("--acknowledge-local-private", action="store_true")
    args = parser.parse_args(argv)
    if not args.acknowledge_local_private:
        print("Explicit local-private review is required.", file=sys.stderr)
        return 2
    try:
        proposal = propose_room_binding(_read(args.home_registry, _MAX_REGISTRY),
                                        _read(args.construct_registry, _MAX_REGISTRY),
                                        _read(args.receipt, _MAX_RECEIPT),
                                        local_private_ack=True)
    except (OSError, ValueError, PermissionError):
        print(_DENIED, file=sys.stderr)
        return 2
    print(json.dumps(proposal, indent=2, sort_keys=True, ensure_ascii=True))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

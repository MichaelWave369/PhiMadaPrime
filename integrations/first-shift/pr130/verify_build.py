"""Offline, read-only checks for PR 130's specific unsigned Windows x64 ZIP.

Compare the SHA-256 independently against the Actions build record. This tool
does not run, install or extract any executable to disk. It understands only
the solid LZMA layout and file sizes of the pinned installer.
"""
import argparse
import hashlib
import io
import json
import lzma
from pathlib import Path
import struct
import sys
import zipfile

RUN = "49505488304"
HEAD = "077fcee2c857c39adeb564f29321c779d19efabc"
CHECKOUT = "2ce2be156bd5475cb9bff3313db6738c63ce12a9"
TREE = "afc193589abb0d087fb3934aed5a0fc147aded0e"
SIZE = 62_706_237
ZIP_SHA256 = "f1ee117897e315cc7006ad6722e63ed3c5169ca50681ca4ef17b247fe91964ee"
RELEASE = "src-tauri/target/release/"
INSTALLER = RELEASE + "bundle/nsis/PhiMadaPrime_0.30.1_x64-setup.exe"


def check(ok, message):
    if not ok:
        raise ValueError(message)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def payloads(setup):
    """Read the length-prefixed frames from this build's NSIS solid stream."""
    start = setup.find(b"NullsoftInst") - 8
    check(start > 0, "Missing NSIS header")
    _, marker, signature, header, size = struct.unpack_from("<II12sII", setup, start)
    check(marker == 0xDEADBEEF and signature == b"NullsoftInst"
          and size == len(setup) - start, "Unexpected NSIS header")
    pos = start + 28
    check(setup[pos:pos + 5] == bytes.fromhex("5d00008000"), "Unexpected LZMA settings")
    decoder = lzma.LZMADecompressor(
        format=lzma.FORMAT_RAW,
        filters=[dict(id=lzma.FILTER_LZMA1, dict_size=1 << 23, lc=3, lp=0, pb=2)],
    )
    raw = decoder.decompress(setup[pos + 5:], max_length=160 << 20)
    check(decoder.eof and struct.unpack_from("<I", raw)[0] == header, "Truncated stream")
    pos = 0
    while pos < len(raw):
        length = struct.unpack_from("<I", raw, pos)[0]
        pos += 4
        check(pos + length <= len(raw), "Truncated installer frame")
        if raw[pos:pos + 2] == b"MZ":
            yield digest(raw[pos:pos + length])
        pos += length


def verify(path):
    # Hash the full file before parsing any member, using the same bytes.
    with path.open("rb") as stream:
        data = stream.read(SIZE + 1)
    check(len(data) == SIZE and digest(data) == ZIP_SHA256,
          "ZIP mismatch. Use the original Actions artifact for PR 130.")
    with zipfile.ZipFile(io.BytesIO(data)) as bundle:
        check(bundle.testzip() is None, "ZIP integrity error")
        w = json.loads(bundle.read("windows-installer-witness.json"))
        check(w["schema"] == "phimada.windows.installer.witness.v1"
              and w["event"] == "pull_request" and w["run_id"] == RUN
              and w["pull_request_head_sha"] == HEAD and w["actual_tree_sha"] == TREE
              and w["actual_checkout_sha"] == CHECKOUT and w["signed"] is False
              and w["field_accepted"] is False, "Unexpected installer witness")
        setup = bundle.read(INSTALLER)
        check(digest(setup) == w["installer_sha256"], "Installer mismatch")
        for name, field in (("PhiMadaPrime.exe", "standalone_app_sha256"),
                            ("foundry-worker.exe", "nsis_worker_sha256")):
            check(digest(bundle.read(RELEASE + name)) == w[field], name + " mismatch")
        embedded = set(payloads(setup))
        check({w["nsis_app_sha256"], w["nsis_worker_sha256"]} <= embedded,
              "Missing app or worker inside the installer")
        root = "first-shift-synthetic-fixture/"
        receipt = json.loads(bundle.read(root + "mission-receipt.json"))
        packet = bundle.read(root + "review-packet.json")
        review = json.loads(packet)
        check(digest(packet) == receipt["review_packet_sha256"]
              and receipt["authority"] == "none" and review["authority"] == "NONE"
              and receipt["cold_interruption_recovered"] is True
              and receipt["duplicate_request_refused"] is True
              and receipt["specialist_origin"] == "pinned_foundry_worker"
              and review["sharedObjective"] in receipt["fixture_plan"],
              "Synthetic mission receipt mismatch")
    return w


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("zip", type=Path, help="Unmodified PR 130 Actions ZIP")
    try:
        witness = verify(parser.parse_args().zip)
    except (OSError, EOFError, ValueError, KeyError, struct.error,
            zipfile.BadZipFile, lzma.LZMAError) as exc:
        print("STOP", exc, file=sys.stderr)
        return 1
    print("Matched PR 130 ZIP, source, installer, embedded files and synthetic review.")
    print("Installed app should match", witness["nsis_app_sha256"])
    print("Installed worker should match", witness["nsis_worker_sha256"])
    print("Unsigned candidate. Windows installation and local inference remain unverified.")
    return 0


if __name__ == "__main__":
    sys.exit(main())

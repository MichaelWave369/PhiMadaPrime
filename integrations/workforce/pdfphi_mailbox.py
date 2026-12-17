"""Move inert PDFPhi packets across a provisioned private single-slot mailbox.

This adapter never runs a job. The trusted operator separately approves the
request SHA and passes the staged request to pdfphi_handoff.py consume.
"""
import argparse
import io
import json
import os
from pathlib import Path
import stat
import tempfile

from pdfphi_handoff import SESSION, resolve_request
from pdfphi_mission import digest, encode, pack, require

MAX_PACKET = 1_750_000


def directory(path):
    path = Path(os.path.abspath(path))
    require(path.resolve(strict=True) == path and path.is_dir(), "Use a canonical mailbox directory.")
    return path


def regular(path, maximum):
    fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
    with io.open(fd, "rb") as stream:
        m = os.fstat(fd)
        require(stat.S_ISREG(m.st_mode) and 0 < m.st_size <= maximum,
                "Mailbox entry is not a bounded regular file.")
        data = stream.read(maximum + 1)
        require(len(data) == m.st_size, "Mailbox entry changed while reading.")
    return data


def write_once(folder, name, data):
    dst = folder / name
    with tempfile.NamedTemporaryFile(dir=folder, prefix=".pdfphi-", mode="wb") as f:
        f.write(data)
        f.flush()
        os.fsync(f.fileno())
        try:
            os.link(f.name, dst)
        except FileExistsError:
            require(regular(dst, len(data)) == data, "Mailbox slot already contains different bytes.")
        fd = os.open(folder, os.O_RDONLY | os.O_DIRECTORY)
        try:
            os.fsync(fd)
        finally:
            os.close(fd)


def take(mailbox, trusted, approved, now=None):
    raw = regular(mailbox / "request.json", 2048)
    require(digest(raw) == approved, "The mailbox request differs from the approved digest.")
    with tempfile.NamedTemporaryFile(dir=trusted, prefix=".request-", mode="wb") as tmp:
        tmp.write(raw)
        tmp.flush()
        result = resolve_request(Path(tmp.name), approved, now)
        write_once(trusted, "mailbox-request.json", raw)
    return {"authority": "none", "requestSha": result["sha256"], "status": "STAGED_ONLY"}


def put(mailbox, trusted, approved):
    staged = regular(trusted / "mailbox-request.json", 2048)
    require(digest(staged) == approved and regular(mailbox / "request.json", 2048) == staged,
            "Mailbox request no longer matches the accepted slot.")
    root = directory(trusted / SESSION)
    reservation = json.loads(regular(root / "reservation.json", 4096))
    require(reservation.get("requestSha") == approved, "Result belongs to another request.")
    raw = encode(pack(root))
    require(len(raw) <= MAX_PACKET, "Return exceeds the Office packet limit.")
    write_once(mailbox, "return.json", raw)
    return {"authority": "none", "requestSha": approved, "packetSha": digest(raw), "status": "RETURN_PLACED"}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("take", "put"))
    parser.add_argument("--mailbox", type=Path, required=True)
    parser.add_argument("--trusted-parent", type=Path, required=True)
    parser.add_argument("--approved-request-sha", required=True)
    args = parser.parse_args()
    try:
        mailbox, private = directory(args.mailbox), directory(args.trusted_parent)
        require(mailbox != private and mailbox not in private.parents and private not in mailbox.parents,
                "Keep the trusted approval and runner workspace separate from transport.")
        require(private.stat().st_uid == os.geteuid() and stat.S_IMODE(private.stat().st_mode) == 0o700,
                "Trusted runner directory must be owned by the runner and mode 0700.")
        result = {"take": take, "put": put}[args.action](mailbox, private, args.approved_request_sha)
    except (OSError, ValueError, KeyError, TypeError) as error:
        parser.exit(1, f"HELD: {error}\n")
    print(encode(result).decode(), end="")


if __name__ == "__main__":
    main()

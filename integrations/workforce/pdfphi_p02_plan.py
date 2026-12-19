"""The durable P02 replacement. No credential, publication or dispatch grant."""
from pdfphi_mission import COMMANDS

SCHEMA = "phimada.office.pdfphi-request.v3"
SESSION = "pdfphi-p02-durable-handoff"
PLAN = {
    "schema": "phimada.office.pdfphi-executor.v3",
    "repository": "MichaelWave369/PDFPhi",
    "base": "093f14d89f3811ffad66fb1fbf54e821134917e4",
    "candidate": "57b433fb7369a4416b1c634f7a1e45afda6a85fd",
    "tree": "33820a97e7dd66cffbcb5bc007e02fa631177f67",
    "patch_sha256": "58a91b67fc1e2375fd7c1556a3b890c5afedab402e4357252a562c7f502f5682",
    "path": "tests/document-import.browser.ts",
    "steps": COMMANDS,
    "one_new_reservation": True,
    "repo_writes": False,
    "publication": False,
    "authority_after_run": "none",
}

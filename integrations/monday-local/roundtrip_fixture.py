"""Run the actual Rust client and Foundry worker against exact Monday 0.2 + synthetic dialogue."""
import json
import os
from pathlib import Path
import subprocess

from test_office_pair import MockOllama, SpyMemory, TOKEN, server, OriginalArchiveTests


class FixtureOllama(MockOllama):
    def call(self, path, payload=None, timeout=5):
        result = super().call(path, payload, timeout)
        if path != "/api/chat":
            return result
        message = payload["messages"][-1]["content"]
        if message.startswith("Propose one approved synthetic"):
            text = json.dumps({"specialist":"scientist","brief":{"schema":"phiscientist.question.v1",
                "frequency_hz":11,"decay_seconds":1.7,"noise_sd":0.37,"minimum_effect":0.16,"max_points":1500}})
        elif message.startswith("Review this inert Foundry evidence only. Do not execute it. "):
            raw = json.loads(message.split("Do not execute it. ",1)[1])
            assert len(raw["candidate_id"]) == 64 and raw["specialist"] == "scientist"
            assert raw["proposal"]["artifact"]["schema"] == "phiscientist.study.v1"
            assert raw["authority"] == "none" and raw["dispatch_authority"] is False
            text = "Synthetic reviewer: receipt observed; no execution authority."
        else:
            raise AssertionError("unexpected dialogue")
        result["message"]["content"] = text
        return result


if __name__ == "__main__":
    if not os.environ.get("MONDAY_LOCAL_TEST_ZIP"):
        raise SystemExit("Set MONDAY_LOCAL_TEST_ZIP to the exact original kit.")
    OriginalArchiveTests.setUpClass()
    try:
        runtime = OriginalArchiveTests.runtime
        with server(runtime, FixtureOllama(runtime), SpyMemory(), OriginalArchiveTests.assets) as port:
            repository = Path(__file__).resolve().parents[2]
            env = {**os.environ, "PHIMADA_MONDAY_PORT":str(port), "PHIMADA_MONDAY_PAIR_TOKEN":TOKEN}
            subprocess.run(["cargo","test","--locked","--manifest-path","src-tauri/Cargo.toml",
                "--no-default-features","--lib","paired_monday_real_foundry_round_trip","--","--ignored"],
                env=env,cwd=repository,check=True,timeout=240)
    finally:
        OriginalArchiveTests.doClassCleanups()

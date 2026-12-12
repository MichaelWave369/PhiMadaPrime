"""Optional browser test of built assets with mocked IPC; not a Tauri host test."""
import json
import mimetypes
import os
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import expect, sync_playwright

root = Path(__file__).resolve().parents[2]
dist = root / "dist"
golden = json.loads((Path(__file__).with_name("ft0-golden.json")).read_text())

def static_fixture(route):
    u = urlsplit(route.request.url)
    if (u.scheme, u.netloc) != ("https", "episteme.test"):
        return route.abort()
    path = (dist / (u.path.lstrip("/") or "index.html")).resolve()
    if not path.is_relative_to(dist) or not path.is_file():
        return route.fulfill(status=404, body="")
    return route.fulfill(status=200, content_type=mimetypes.guess_type(path)[0] or "application/octet-stream",
                         body=path.read_bytes())

def enter_thinktank(page):
    page.route("**/*", static_fixture)
    page.goto("https://episteme.test/")
    page.get_by_role("navigation", name="Side panel").get_by_role("button", name="ThinkTank", exact=True).click()

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.environ["CHROMIUM"], args=["--no-sandbox"])
    public = browser.new_page()
    enter_thinktank(public)
    expect(public.get_by_role("button", name="ΦEpisteme")).to_have_count(0)
    public.close()

    page = browser.new_page(viewport={"width": 1280, "height": 900})
    page.add_init_script("""
      window.isTauri=true;
      window.__epiCalls=0;
      window.__epiMode="ok";
      window.__TAURI_INTERNALS__={
        invoke: async (name) => {
          if(name==="native_local_models" || name==="dream_sessions")return [];
          if(name!=="episteme_ft0")return null;
          window.__epiCalls++;
          if(window.__epiMode==="fail")throw new Error("mock refusal");
          const receipt=%s;
          if(window.__epiMode==="invalid")receipt.formal_proof="PROVEN";
          return receipt;
        }
      };
    """ % json.dumps(golden))
    enter_thinktank(page)
    page.get_by_role("button",name="ΦEpisteme").click()
    desk = page.get_by_role("region",name="ΦEpisteme")
    expect(desk.get_by_role("status")).to_have_text("Not run in this session.")
    desk.get_by_text("FT-1 · Atlas fidelity audit (offline)", exact=True).click()
    expect(desk.get_by_text("Source alone is not a fidelity result.", exact=True)).to_be_visible()
    desk.get_by_text("Decision Rule v0.1 · new candidate", exact=True).click()
    expect(desk.get_by_text("A separate research rule, not the historical Atlas policy.", exact=False)).to_be_visible()
    assert page.evaluate("window.__epiCalls") == 0
    desk.get_by_role("button",name="Run FT-0 finite check").click()
    expect(desk.get_by_role("status")).to_have_text("Finite check passed. Lean was not run by this app.")
    expect(desk.get_by_text("20,736 labels",exact=True)).to_be_visible()
    desk.get_by_text("Retained Lean proof replay (FT-0)",exact=True).click()
    expect(desk.get_by_text("independent con-leche kernel",exact=False)).to_be_visible()
    desk.get_by_text("PhiDiscovery offline review",exact=True).click()
    packet = json.loads(desk.get_by_label("FT-0 review packet (read only)").input_value())
    assert packet["authority"] == "none" and packet["receipt"] == golden
    review = (Path(__file__).with_name("ft0-discovery-review.json")).read_text()
    desk.get_by_label("PhiDiscovery output (JSON)").fill(review)
    desk.get_by_role("button",name="Compare review output").click()
    expect(desk.get_by_text("insufficient evidence",exact=True)).to_be_visible()
    desk.get_by_label("PhiDiscovery output (JSON)").fill(review.replace('"authority":"none"','"authority":"dispatch"'))
    desk.get_by_role("button",name="Compare review output").click()
    expect(desk.get_by_text("Review not accepted.",exact=False)).to_be_visible()
    assert page.evaluate("window.__epiCalls") == 1
    for mode in ("invalid","fail"):
        page.evaluate("(m) => {window.__epiMode = m}", mode)
        desk.get_by_role("button",name="Run FT-0 finite check").click()
        expect(desk.get_by_role("status")).to_contain_text("No verified result")
        expect(desk.get_by_text("Raw finite evidence (JSON)")).to_have_count(0)
    assert page.evaluate("window.__epiCalls") == 3
    browser.close()
print("PASS public tab absent; mocked desktop finite check, real retained review matching, modified review refused, and IPC failure")

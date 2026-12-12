"""Fictional-only Chromium smoke test for the built workspace on loopback."""
import json
import os
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

BASE = sys.argv[1].rstrip("/")
if urlsplit(BASE).hostname not in {"localhost", "127.0.0.1", "::1"}:
    raise SystemExit("Run this smoke test only against a local candidate.")
KEY = "taxpulse-preclose-v1"
ALIAS = "Fictional recovery QA"
PHRASE = "fictional-backing-passphrase-27"


def visit(page, route):
    page.goto(BASE + "/#" + route)
    if page.locator("#release-guidance").is_visible():
        page.locator("#file-safety").evaluate("(el) => el.open = true")
        page.locator("#allow-redacted-file").check()
        page.locator("#file-safety").evaluate("(el) => el.open = false")


def action(page, name):
    return page.locator(f'[data-action="{name}"]:visible').first


def submit(page):
    page.get_by_role("dialog").locator('button[type="submit"]').click()


def raw(page):
    return page.evaluate("(key) => localStorage.getItem(key)", KEY)


def organization(page, label):
    action(page, "new-organization").click()
    page.get_by_label("Organization label").fill(label)
    page.get_by_role("dialog").locator('[name="country"]').select_option("uk")


with sync_playwright() as p, TemporaryDirectory() as tmp:
    chromium = p.chromium.launch(executable_path=os.getenv("CHROMIUM_EXECUTABLE") or None, args=["--no-sandbox"])
    desktop = chromium.new_context(accept_downloads=True, viewport={"width": 1440, "height": 900})
    errors, requests = [], []
    desktop.on("request", lambda req: requests.append((req.method, req.url)))
    first, stale = desktop.new_page(), desktop.new_page()
    visit(first, "overview")
    expect(first.get_by_text("Your workspace is empty.")).to_be_visible()
    expect(first.get_by_text("Fictional workspace.", exact=True)).not_to_be_visible()
    expect(action(first, "new-organization")).to_be_visible()
    action(first, "demo-reset").click()
    expect(first.get_by_role("heading", name="Load fictional data?")).to_be_visible()
    first.get_by_role("button",name="Cancel").click()
    assert raw(first) is None
    for page in (first, stale):
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        visit(page, "organizations")
    organization(first, ALIAS)
    submit(first)
    expect(first.get_by_text(ALIAS, exact=True)).to_be_visible()
    expect(stale.locator("#storage-warning")).to_contain_text("changed in another tab")
    organization(stale, "Must not overwrite")
    submit(stale)
    expect(stale.locator("#form-error")).to_contain_text("Nothing was replaced")
    assert ALIAS in raw(first) and "Must not overwrite" not in raw(first)

    visit(first, "obligations")
    action(first, "new-obligation").click()
    first.get_by_label("Obligation name").fill("Fictional quarterly close")
    first.get_by_role("dialog").locator('[name="entityId"]').select_option(label=ALIAS + " · United Kingdom")
    first.get_by_label("Tax or review period").fill("2026-Q3")
    first.locator('[name="due"]').fill("2026-10-15")
    submit(first)
    expect(first.get_by_text("Fictional quarterly close", exact=True)).to_be_visible()

    visit(first, "handoff")
    with first.expect_download() as handoff_event:
        action(first, "handoff-export").click()
    assert "Fictional quarterly close" in handoff_event.value.path().read_text()
    visit(first, "data")
    action(first, "backup-export").click()
    first.get_by_label("Backup passphrase").fill(PHRASE)
    first.get_by_label("Confirm passphrase").fill("mismatch")
    submit(first)
    expect(first.locator("#form-error")).to_have_text("The passphrases do not match.")
    first.get_by_label("Confirm passphrase").fill(PHRASE)
    outfile = str(Path(tmp) / "workspace.taxpulse")
    with first.expect_download() as event:
        submit(first)
    event.value.save_as(outfile)
    assert event.value.suggested_filename.endswith(".taxpulse")
    ciphertext = Path(outfile).read_text()
    assert json.loads(ciphertext)["version"] == 1 and ALIAS not in ciphertext and PHRASE not in ciphertext

    mobile = chromium.new_context(viewport={"width":390,"height":844}, is_mobile=True, has_touch=True)
    mobile.on("request", lambda req: requests.append((req.method, req.url)))
    recovered = mobile.new_page()
    recovered.on("pageerror", lambda exc: errors.append(str(exc)))
    visit(recovered, "data")
    assert recovered.evaluate("document.documentElement.scrollWidth") <= 390
    recovered.locator("#backup-file").set_input_files(outfile)
    expect(recovered.get_by_role("heading", name="Unlock encrypted backup")).to_be_visible()
    recovered.get_by_label("Backup passphrase").fill("wrong test passphrase")
    submit(recovered)
    expect(recovered.locator("#form-error")).to_contain_text("incorrect or the backup was changed")
    assert raw(recovered) is None

    recovered.get_by_label("Backup passphrase").fill(PHRASE)
    submit(recovered)
    expect(recovered.get_by_role("heading", name="Restore this backup?")).to_be_visible()
    assert raw(recovered) is None
    recovered.get_by_role("button",name="Cancel").click()
    assert raw(recovered) is None

    recovered.locator("#backup-file").set_input_files(outfile)
    recovered.get_by_label("Backup passphrase").fill(PHRASE)
    submit(recovered)
    expect(recovered.get_by_role("heading", name="Restore this backup?")).to_be_visible()
    submit(recovered)
    expect(recovered.get_by_role("dialog")).not_to_be_visible()
    expect(recovered.locator("#toast")).to_have_text("Workspace restored.")
    assert raw(recovered) == raw(first)

    # Deny a destructive save in the browser deliberately. The previous state
    # must be left intact and "Workspace restored" must not be asserted.
    visit(recovered, "data")
    recovered.evaluate("""(key) => {
      const original=Storage.prototype.setItem;
      Storage.prototype.setItem=function(k,v) {
        if(k===key)throw new DOMException('synthetic quota failure','QuotaExceededError');
        return original.call(this,k,v);
      };
    }""", KEY)
    action(recovered, "blank").click()
    submit(recovered)
    expect(recovered.locator("#form-error")).to_contain_text("Nothing was replaced")
    assert raw(recovered) == raw(first)
    assert not errors, errors
    assert all(method=="GET" and url.startswith(BASE+"/") for method,url in requests), requests
    chromium.close()
    print("Chromium desktop and 390px mobile: save, stale-tab rejection, encrypted download, wrong password, cancel, restore, write failure, no off-origin requests.")

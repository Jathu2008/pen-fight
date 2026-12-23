"""Start a temporary static server and exercise the unbundled game in Chromium."""
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check(browser, url):
    page = browser.new_page(has_touch=True, viewport={"width": 390, "height": 844})
    page.set_default_timeout(60000)
    issues = []
    page.on("pageerror", lambda exc: issues.append(exc.stack))
    page.on("response", lambda r: issues.append(r.url) if r.status >= 400 else None)
    page.on("requestfailed", lambda r: issues.append((r.url, r.failure)))
    page.goto(url)
    page.tap("#learn")
    page.tap("#advance")
    assert page.locator(".ga-menu button").count() == 16
    page.tap('button[data-key="normal"]')
    page.tap("#advance")
    assert page.locator(".ga-menu button").count() == 31
    page.tap('button[data-key="freezer"]')
    page.tap("#advance")
    page.tap("#leave")
    assert page.evaluate("async () => (await document.fonts.load('600 16px Montserrat')).length > 0")
    page.set_viewport_size({"width": 844, "height": 390})
    page.tap("#open-config")
    page.select_option("#quality", "low")
    page.check("#reduce")
    page.tap("#btn-close-setup")
    page.tap("#single")
    assert page.locator("#venue option").count() == 12
    page.tap('[data-setup-step="arena"]')
    page.tap("#venue-picker")
    page.locator("#choice-search").fill("Window-side glass desk")
    page.get_by_role("button",name="Window-side glass desk").click()
    assert page.inner_text("#venue option:checked") == "Window-side glass desk"
    page.tap('[data-setup-step="pen"]')
    page.tap("#power-1-picker")
    page.locator("#choice-search").fill("Freezer")
    page.locator("#choice-items button").filter(has_text="Freezer").first.click()
    page.tap("#btn-roll-dice")
    page.wait_for_selector("#apply-place", state="visible")
    page.tap("#cw")
    page.tap("#apply-place")
    page.set_viewport_size({"width": 1280, "height": 800})
    page.reload()
    count = page.evaluate("""async () => {
        const {simulate} = await import('./tests/simulation.js');
        return (await simulate()).length;
    }""")
    assert count == 12
    page.evaluate("""async () => {
        const {view} = await import('./src/runtime.js');
        const {wake} = await import('./src/game/loop.js');
        view.reduced = false;
        wake();
    }""")
    page.wait_for_selector('#btn-replay', state='visible')
    snapshot = "async () => JSON.stringify((await import('./src/runtime.js')).game.state.pens)"
    before = page.evaluate(snapshot)
    page.click("#btn-replay")
    page.wait_for_timeout(150)
    page.click("#stop-replay")
    assert before == page.evaluate(snapshot)
    page.click("#btn-play-again")
    page.wait_for_selector("#btn-roll-dice")
    assert not issues, issues
    print("Passed guide, font, touch controls, placement, 12 CPU games, replay and restart.")


if __name__ == "__main__":
    root = Path(__file__).resolve().parents[1]
    handler = partial(QuietHandler, directory=str(root))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
        try:
            check(browser, f"http://127.0.0.1:{server.server_port}/")
        finally:
            browser.close()
            server.shutdown()

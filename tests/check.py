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
    page.wait_for_function("!document.querySelector('#pf-boot')")
    page.tap("#rules-reference")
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
    page.locator("#choice-dialog").get_by_role("button",name="Window-side glass desk").click()
    assert page.inner_text("#venue option:checked") == "Window-side glass desk"
    page.tap('[data-setup-step="pen"]')
    page.tap("#power-1-picker")
    assert page.locator("#choice-items button").count() == 31
    # Test the unfiltered list, including long wrapped descriptions and offscreen rows.
    for width, height in [(320,568), (390,844), (844,390), (1280,800)]:
        page.set_viewport_size({"width":width,"height":height})
        page.locator("#choice-items").evaluate("(el)=>el.scrollTop=0")
        assert page.evaluate("""()=>{
            const list=document.querySelector('#choice-items'),items=[...list.querySelectorAll('.choice-item')];
            if(list.scrollHeight<=list.clientHeight)return false;
            return items.every((item,i)=>{
                const r=item.getBoundingClientRect(),copy=item.querySelector('.choice-copy').getBoundingClientRect();
                const next=items[i+1]?.getBoundingClientRect();
                return r.height>=55 && copy.top>=r.top+8 && copy.bottom<=r.bottom-8 &&
                    copy.left>=r.left && copy.right<=r.right &&
                    (!next||next.top>=r.bottom+6);
            });
        }"""), ("picker content overlaps or clips",width,height)
        page.locator("#choice-items").evaluate("(el)=>el.scrollTop=el.scrollHeight")
        assert page.evaluate("""()=>{
            const list=document.querySelector('#choice-items'),last=list.lastElementChild;
            return last.getBoundingClientRect().bottom<=list.getBoundingClientRect().bottom+1;
        }"""), ("last picker item unreachable",width,height)
    page.set_viewport_size({"width":844,"height":390})
    page.locator("#choice-search").fill("Freezer")
    page.locator("#choice-items button").filter(has_text="Freezer").first.click()
    page.tap('[data-setup-step="arena"]')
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
    page.wait_for_selector("#setup-next")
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

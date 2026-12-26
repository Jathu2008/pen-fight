"""Run with python tests/mobile_match.py against the unbundled application."""
from check import QuietHandler, ThreadingHTTPServer, Thread, os, partial, Path, sync_playwright


def exercise(browser, url):
    page = browser.new_page(has_touch=True, viewport={"width": 360, "height": 700}, color_scheme="dark")
    errors = []
    page.on("pageerror", lambda e: errors.append(e.stack))
    page.goto(url)
    page.wait_for_function("document.documentElement.dataset.appReady === 'true'")
    page.tap("#single")
    page.tap("[data-mode=team-paired]")
    page.tap("[data-team-order=team-random]")
    page.tap('[data-count="12"]')
    assert page.input_value("#solo-seats") == "12"
    assert not page.is_visible("#btn-roll-dice")
    page.tap("#setup-recap summary")
    assert page.is_visible("#setup-detail")
    page.tap("#setup-next")
    assert page.is_visible("#pen-preview")
    if page.is_enabled("#power-1"):
        page.tap("#power-1-picker")
        page.locator("#choice-search").fill("Freezer")
        page.locator("#choice-items button").filter(has_text="Freezer").first.tap()
    page.tap("#setup-next")
    for w, h in [(320, 568), (390, 844), (844, 390), (1280, 800), (360, 700)]:
        page.set_viewport_size({"width": w, "height": h})
        assert page.locator("#btn-roll-dice").evaluate("""el=>{
            const r=el.getBoundingClientRect();
            return r.width>100 && r.left>=0 && r.right<=innerWidth &&
                el.scrollWidth<=el.clientWidth && getComputedStyle(el).whiteSpace==='nowrap' &&
                document.querySelector('#overlay-dice').scrollWidth<=innerWidth;
        }"""), (w, h)
    page.tap("#btn-roll-dice")
    assert page.locator("#dice-face .draw-pair").count() == 6
    assert page.locator("#dice-face .my-team").count() == 1
    assert page.locator("#dice-face canvas").count() == 12
    assert page.locator("#skip-draw").evaluate("e=>e.getBoundingClientRect().bottom<=innerHeight")
    page.tap("#skip-draw")
    page.wait_for_selector("#apply-place")
    page.tap("#apply-place")
    page.tap("#match-feed-open")
    page.tap("#match-status summary")
    assert page.locator("#match-players p").count() == 12
    page.tap("#match-feed-close")
    page.tap("#btn-setup")
    page.tap("[data-section=settings-controls]")
    page.locator("#gain").press("ArrowLeft")
    assert page.input_value("#gain") == "99"
    assert page.evaluate("localStorage.getItem('pf.flickSensitivity')") == "99"
    page.tap("[data-section=settings-sound]")
    assert page.is_visible("#effects-on")
    page.tap("#btn-close-setup")
    assert not page.is_visible("#gain")
    assert not errors, errors
    page.close()


if __name__ == "__main__":
    with sync_playwright() as pw, ThreadingHTTPServer(
        ("127.0.0.1", 0), partial(QuietHandler, directory=str(Path(__file__).resolve().parents[1]))
    ) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
        try:
            exercise(browser, f"http://127.0.0.1:{server.server_port}/")
            print("Mobile setup, random Team Draw, skip, player details and pause controls passed.")
        finally:
            browser.close()
            server.shutdown()

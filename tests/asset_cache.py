"""Verify versioned public caching in a real Chromium service-worker context."""
from check import QuietHandler, ThreadingHTTPServer, Thread, os, partial, Path, sync_playwright

if __name__ == '__main__':
    root=Path(__file__).resolve().parents[1]
    import re
    build=re.search(r'<meta name="pf-build" content="([^"<>]+)"', (root/"index.html").read_text()).group(1)
    cache="pf-game-assets-"+build
    with ThreadingHTTPServer(('127.0.0.1',0),partial(QuietHandler,directory=str(root))) as server,sync_playwright() as pw:
        Thread(target=server.serve_forever,daemon=True).start()
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'))
        try:
            page=browser.new_page()
            page.goto(f'http://127.0.0.1:{server.server_port}/?asset-cache-test=1')
            page.wait_for_function("navigator.serviceWorker.controller !== null")
            page.wait_for_function("""async(name)=>{const c=await caches.open(name);return !!(await c.match('/src/main.js'))&&!!(await c.match('/src/render/pen-meshes.js'))&&!!(await c.match('/src/ai/worker.js'))&&!!(await c.match('/src/network/prediction-worker.js'))&&!!(await c.match('/assets/mona-sans.woff2'))}""",arg=cache,timeout=60000)
            page.evaluate("fetch('/api/rooms',{cache:'no-store'}).catch(()=>{})")
            assert page.evaluate("""async(name)=>{const c=await caches.open(name);return (await c.keys()).every(r=>!new URL(r.url).pathname.startsWith('/api/'))}""",cache)
            page.reload()
            assert page.is_visible('#single')
            print('Public assets warmed; API excluded; cached reload works.')
        finally:
            browser.close()
            server.shutdown()

"""Browser-only UI test. All requests are intercepted; no real account writes."""
import mimetypes
from urllib.parse import urlparse, unquote
from check import Path, os, sync_playwright

ROOT=Path(__file__).resolve().parents[1]
ORIGINS=("https://pen-fight.myuranjathu.workers.dev","https://pentemon.myuranjathu.workers.dev")
MOCK="""
export function createClient(){
 let profile={user_id:'test-user',player_id:'00000000-0000-4000-8000-000000000001',display_name:'Test Player',username:'test_player',avatar:null};
 let save={user_id:'test-user',settings:{theme:'dark'}};
 return {auth:{onAuthStateChange(){},async getSession(){return {data:{session:{access_token:'mock'}}}},async getUser(){return {data:{user:{id:'test-user'}}}},async signOut(){return {data:{}}},async signInWithOAuth(){return {data:{}}}},
 from(table){let patch=null;const q={select(){return q},eq(){return q},update(v){patch=v;return q},async maybeSingle(){return {data:table==='player_profiles'?profile:save}},async single(){if(table==='player_profiles'){profile={...profile,...patch};return {data:profile}}save={...save,...patch};return {data:save}}};return q;}};
}
"""
def main(browser, origin):
    context=browser.new_context(viewport={"width":390,"height":844},service_workers="block",color_scheme="dark")
    def route(r):
        u=urlparse(r.request.url)
        if u.hostname=="cdn.jsdelivr.net":
            return r.fulfill(status=200,content_type="text/javascript",headers={"Access-Control-Allow-Origin":"*"},body=MOCK)
        if u.hostname!=urlparse(origin).hostname:return r.abort()
        path=(ROOT / unquote(u.path.lstrip("/") or "index.html")).resolve()
        if not path.is_relative_to(ROOT) or not path.is_file():return r.fulfill(status=404,body="Not found")
        mime=mimetypes.guess_type(path.name)[0] or "application/octet-stream"
        return r.fulfill(path=str(path),content_type=mime)
    context.route("**/*",route)
    page=context.new_page()
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.goto(origin)
    page.locator("#account-open").click()
    assert page.is_visible("#account-guest") and page.is_hidden("#account-profile")
    for theme in ("light","dark"):
        page.evaluate("(t)=>document.documentElement.dataset.theme=t",theme)
        for w,h in ((320,568),(390,844),(844,390),(1280,800)):
            page.set_viewport_size({"width":w,"height":h})
            assert page.locator("#account-dialog").evaluate("el=>el.scrollWidth<=el.clientWidth+1")
            assert page.is_visible("#account-google")
    page.locator("#account-continue-guest").click()
    assert page.is_hidden("#account-dialog")
    page.evaluate("localStorage.setItem('pf.beta.auth.v2','{}')")
    page.reload()
    page.wait_for_function("document.getElementById('account-entry-name').textContent==='Test Player'")
    page.locator("#account-open").click()
    assert page.is_visible("#account-profile") and page.is_hidden("#account-guest")
    page.locator("#account-display").fill("New Name")
    page.locator("#account-save-profile").click()
    page.wait_for_function("document.getElementById('account-entry-name').textContent==='New Name'")
    page.locator("#account-tab-cloud").click()
    assert page.is_visible("#account-panel-cloud") and page.is_hidden("#account-panel-profile")
    page.locator("#account-sync").click()
    page.wait_for_function("document.getElementById('account-status').textContent==='Cloud save updated.'")
    page.locator("#account-tab-cloud").press("ArrowRight")
    assert page.is_visible("#account-panel-manage") and page.is_hidden("#account-panel-cloud")
    page.locator("#account-signout").click()
    page.wait_for_function("!document.getElementById('account-guest').hidden")
    assert page.is_hidden("#account-profile")
    assert not errors,errors
    context.close()
    print("Account guest/profile flows, responsive layout, cloud controls, keyboard tabs and sign-out passed (mock auth).")

if __name__=="__main__":
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
        try:
            for origin in ORIGINS:main(browser, origin)
        finally:browser.close()

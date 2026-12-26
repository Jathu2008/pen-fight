"""Browser-only UI test. All requests are intercepted; no real account writes."""
import mimetypes
from urllib.parse import urlparse, unquote
from check import Path, os, sync_playwright

ROOT=Path(__file__).resolve().parents[1]
BETA="https://pen-fight.myuranjathu.workers.dev"
MOCK="""
export function createClient(){
 let profile={user_id:'test-user',player_id:'00000000-0000-4000-8000-000000000001',display_name:'Test Player',username:'test_player',avatar:null};
 let save={user_id:'test-user',settings:{theme:'dark',palette:'glacier'},updated_at:'2026-12-23T00:00:00Z'},signed=true,slots=[];
 return {auth:{onAuthStateChange(){},async getSession(){return {data:{session:signed?{access_token:'mock'}:null}}},async getUser(){if(localStorage.getItem('pf.test.holdAuth'))await new Promise(resolve=>window.releaseTestAuth=resolve);return {data:{user:{id:'test-user',email:'test@example.com'}}}},async signOut({scope}={}){if(scope!=='others')signed=false;return {data:{}}},async signInWithOAuth(){return {data:{}}},async signInWithPassword(args){if(args.options.captchaToken!=='mock-token')throw Error('missing captcha');signed=true;return {data:{session:{access_token:'mock'}}}},async signUp(args){if(args.options.captchaToken!=='mock-token')throw Error('missing captcha');return {data:{session:null}}},async resetPasswordForEmail(email,opts){if(opts.captchaToken!=='mock-token')throw Error('missing captcha');return {data:{}}},async resend(args){if(args.options.captchaToken!=='mock-token')throw Error('missing captcha');return {data:{}}}},
 from(table){let patch=null,slot=null,remove=false;const q={select(){return q},eq(k,v){if(k==='slot')slot=v;return q},update(v){patch=v;return q},async insert(v){slots.push(v);return {data:v}},delete(){remove=true;return q},async order(){return {data:slots}},then(resolve){if(remove)slots=slots.filter(s=>s.slot!==slot);if(patch&&table==='player_presets')slots=slots.map(s=>s.slot===slot?{...s,...patch}:s);return Promise.resolve({data:null}).then(resolve)},async maybeSingle(){if(table==='player_saves'&&!patch&&localStorage.getItem('pf.test.holdSave'))await new Promise(resolve=>window.releaseTestSave=resolve);if(table==='player_saves'&&patch)save={...save,...patch};return {data:table==='player_profiles'?profile:save}},async single(){if(table==='player_profiles'){profile={...profile,...patch};return {data:profile}}save={...save,...patch};return {data:save}}};return q;}};
}
"""
def main(browser):
    context=browser.new_context(viewport={"width":390,"height":844},service_workers="block",color_scheme="dark")
    def route(r):
        u=urlparse(r.request.url)
        if u.hostname=="challenges.cloudflare.com":
            return r.fulfill(status=200,content_type="text/javascript",body="window.turnstile={ready:f=>f(),render:(el,o)=>{window.mockCaptcha=o;setTimeout(()=>o.callback('mock-token'),0);return 'test'},remove(){},reset(){setTimeout(()=>window.mockCaptcha.callback('mock-token'),0)}};")
        if u.hostname=="pen-fight.myuranjathu.workers.dev" and u.path=="/src/vendor/supabase-2.121.0.js":
            return r.fulfill(status=200,content_type="text/javascript",body=MOCK.replace("export function createClient","function createClient")+"\nglobalThis.supabase={createClient};")
        if u.hostname=="cdn.jsdelivr.net":
            return r.fulfill(status=200,content_type="text/javascript",headers={"Access-Control-Allow-Origin":"*"},body=MOCK)
        if u.hostname!="pen-fight.myuranjathu.workers.dev":return r.abort()
        path=(ROOT / unquote(u.path.lstrip("/") or "index.html")).resolve()
        if not path.is_relative_to(ROOT) or not path.is_file():return r.fulfill(status=404,body="Not found")
        mime=mimetypes.guess_type(path.name)[0] or "application/octet-stream"
        return r.fulfill(path=str(path),content_type=mime)
    context.route("**/*",route)
    page=context.new_page()
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.goto(BETA)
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
    page.evaluate("localStorage.setItem('pf.beta.auth.v2',JSON.stringify({user:{id:'test-user'}}))")
    page.reload()
    page.wait_for_function("document.getElementById('account-entry-name').textContent==='Test Player'")
    page.wait_for_function("performance.getEntriesByName('pf-account-cloud-ready').length>0")
    assert page.is_checked('#palette-glacier') and page.get_attribute('html','data-palette')=='glacier'
    assert page.evaluate("JSON.parse(localStorage.getItem('pf.beta.account-display.v1')).owner")=="test-user"
    assert page.evaluate("!!globalThis.supabase?.createClient")
    page.evaluate("localStorage.setItem('pf.test.holdAuth','1');localStorage.setItem('pf.test.holdSave','1')")
    page.reload()
    page.wait_for_function("typeof window.releaseTestAuth==='function'")
    assert page.locator("#account-entry-name").inner_text()=="Test Player"
    assert "Restoring" in page.locator("#account-entry-detail").inner_text()
    assert page.is_hidden("#account-profile")
    page.evaluate("localStorage.removeItem('pf.test.holdAuth');window.releaseTestAuth()")
    page.wait_for_function("typeof window.releaseTestSave==='function' && document.documentElement.dataset.accountRestore==='ready'")
    assert "Sync pending" in page.locator("#account-entry-detail").inner_text()
    assert page.evaluate("performance.getEntriesByName('pf-account-cloud-ready').length===0")
    page.evaluate("localStorage.removeItem('pf.test.holdSave');window.releaseTestSave()")
    page.wait_for_function("performance.getEntriesByName('pf-account-cloud-ready').length>0")
    page.locator("#account-open").click()
    assert page.is_visible("#account-profile") and page.is_hidden("#account-guest")
    page.locator("#account-display").fill("New Name")
    page.locator("#account-save-profile").click()
    page.wait_for_function("document.getElementById('account-entry-name').textContent==='New Name'")
    page.locator("#account-tab-cloud").click()
    assert page.is_visible("#account-panel-cloud") and page.is_hidden("#account-panel-profile")
    page.locator("#account-sync").click()
    page.wait_for_function("document.getElementById('account-status').textContent==='Cloud save updated.'")
    page.locator("#account-preset-name").fill("Training")
    page.locator("#account-preset-form button[type=submit]").click()
    page.wait_for_function("document.getElementById(\'account-preset-list\').textContent.includes(\'Training\')")
    page.locator("#account-tab-cloud").press("ArrowRight")
    assert page.is_visible("#account-panel-manage") and page.is_hidden("#account-panel-cloud")
    page.locator("#account-signout").click()
    page.wait_for_function("!document.getElementById('account-guest').hidden")
    assert page.is_hidden("#account-profile")
    assert page.evaluate("localStorage.getItem('pf.beta.account-display.v1')===null")
    page.locator("#account-email-open").click()
    page.locator("#account-email-signup").click()
    page.locator("#account-auth-name").fill("New Player")
    page.locator("#account-auth-email").fill("test@example.com")
    page.locator("#account-auth-password").fill("Example-passphrase-1")
    page.locator("#account-auth-confirm").fill("Example-passphrase-1")
    page.locator("#account-auth-submit").click()
    page.wait_for_function("document.getElementById('account-status').textContent.includes('check your email')")
    page.locator("#account-forgot").click()
    page.locator("#account-auth-submit").click()
    page.wait_for_function("document.getElementById('account-status').textContent.includes('reset link')")
    page.locator("#account-resend").click()
    page.locator("#account-auth-submit").click()
    page.wait_for_function("document.getElementById('account-status').textContent.includes('verification is pending')")
    page.locator("#account-auth-password").fill("Example-passphrase-1")
    page.locator("#account-auth-submit").click()
    page.wait_for_function("!document.getElementById('account-profile').hidden")
    assert not errors,errors
    context.close()
    print("Account guest/profile flows, responsive layout, cloud controls, keyboard tabs and sign-out passed (mock auth).")

if __name__=="__main__":
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
        try:main(browser)
        finally:browser.close()

"""End-to-end checks for the home screen, rules and practice desk."""
from check import QuietHandler, ThreadingHTTPServer, Thread, os, partial, Path, sync_playwright
import re
EXPECTED_VERSION = re.search(r'<meta name="pf-build" content="beta-([0-9]+\.[0-9]+\.[0-9]+)(?:-r[0-9]+)?"', (Path(__file__).resolve().parents[1]/"index.html").read_text()).group(1)


def footer_contrast(browser, url):
    # The new requirement is opaque, contrasting surfaces and a visible hover state.
    page = browser.new_page(color_scheme="dark", viewport={"width": 1280, "height": 800}, reduced_motion="reduce")
    page.goto(url)
    page.evaluate("document.fonts.ready")
    for theme in ("dark", "light"):
        page.evaluate("(theme)=>document.documentElement.dataset.theme=theme", theme)
        for selector in ("#progress-open", "#open-config"):
            link = page.locator(selector)
            page.mouse.move(0, 0)
            page.evaluate("document.activeElement.blur()")
            def assert_ink():
                assert link.evaluate("""el=>{
                    const s=getComputedStyle(el), svg=getComputedStyle(el.querySelector('svg'));
                    const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
                    const rgba=value=>{ctx.clearRect(0,0,1,1);ctx.fillStyle=value;ctx.fillRect(0,0,1,1);return Array.from(ctx.getImageData(0,0,1,1).data)};
                    const bg=rgba(s.backgroundColor), fg=rgba(s.color);
                    const lum=a=>a.slice(0,3).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((t,v,i)=>t+v*[.2126,.7152,.0722][i],0);
                    const a=lum(bg),b=lum(fg),ratio=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
                    return bg[3]===255 && ratio>=4.5 && s.webkitTextFillColor===s.color &&
                        svg.stroke===s.color && Number(s.opacity)===1 && s.visibility==='visible';
                }"""), (theme, selector)
            assert_ink()
            normal=link.evaluate("el=>getComputedStyle(el).backgroundColor")
            link.hover()
            assert_ink()
            assert link.evaluate("el=>getComputedStyle(el).backgroundColor")!=normal
            page.mouse.move(0,0)
            link.focus()
            assert_ink()
            link.hover()
            page.mouse.down()
            assert_ink()
            page.mouse.up()
            page.keyboard.press("Escape")
            page.reload()
            page.evaluate("(theme)=>document.documentElement.dataset.theme=theme", theme)
    page.close()


def menu_stack_layout(browser,url):
    page=browser.new_page(viewport={"width":1280,"height":800},reduced_motion="reduce")
    try:
        page.goto(url)
        page.wait_for_function("!document.querySelector('#pf-boot')")
        page.evaluate("document.getElementById('account-entry').hidden=false")
        for theme in ("dark","light"):
            page.evaluate("(theme)=>document.documentElement.dataset.theme=theme",theme)
            for w,h in ((1280,800),(844,390),(390,844),(320,568)):
                page.set_viewport_size({"width":w,"height":h})
                page.mouse.move(0,0)
                diagnostic=page.evaluate("""()=>{
                    const stack=document.getElementById('home-menu-stack'),box=stack.getBoundingClientRect();
                    const profile=stack.querySelector('#account-open'),header=profile.getBoundingClientRect();
                    if(header.height<44||header.height>54||Math.abs(header.width-box.width)>1||
                       getComputedStyle(profile).boxShadow!=='none'||profile.scrollWidth>profile.clientWidth+1)return {reason:'profile bounds/style'};
                    const cards=[...stack.querySelectorAll(':scope > button')];
                    const bg=getComputedStyle(document.getElementById('home')).backgroundColor;
                    if(cards.length!==5||box.left<0||box.right>innerWidth+1)return {reason:'stack bounds/count',count:cards.length,left:box.left,right:box.right,width:innerWidth};
                    let last=header;
                    for(const card of cards){
                        const r=card.getBoundingClientRect(),s=getComputedStyle(card);
                        if(Math.abs(r.width-box.width)>1||Math.abs(r.left-box.left)>1||r.height<44||
                           s.borderTopWidth!=='1px'||s.borderRadius!=='14px'||s.backgroundColor===bg||
                           s.backgroundColor==='rgba(0, 0, 0, 0)'||s.boxShadow==='none'||
                           card.scrollWidth>card.clientWidth+1||(last&&r.top-last.bottom<5))return {reason:'card geometry/style',id:card.id,width:r.width,stackWidth:box.width,left:r.left,stackLeft:box.left,height:r.height,border:s.borderTopWidth,radius:s.borderRadius,background:s.backgroundColor,page:bg,shadow:s.boxShadow,scrollWidth:card.scrollWidth,clientWidth:card.clientWidth,gap:last?r.top-last.bottom:null};
                        last=r;
                    }
                    const avatar=getComputedStyle(stack.querySelector('.account-entry-avatar')).borderRadius,colors=cards.map(c=>getComputedStyle(c).backgroundColor);
                    return avatar==='50%' && colors.slice(1).every(c=>c===colors[1]) && colors[1]!==colors[0] ? null : {reason:'surface/radius',avatar,colors};
                }""")
                assert diagnostic is None,(theme,w,h,diagnostic)
                page.locator("#open-config").scroll_into_view_if_needed()
                assert page.locator("#open-config").is_visible()
    finally:page.close()


def menu_card_contrast(browser, url):
    page = browser.new_page(color_scheme="dark", viewport={"width": 1280, "height": 800}, reduced_motion="reduce")
    page.goto(url)
    page.evaluate("document.fonts.ready")
    for theme in ("dark", "light"):
        page.evaluate("(theme)=>document.documentElement.dataset.theme=theme", theme)
        for selector in ("#single", "#private-rooms", "#practice", "#progress-open", "#open-config"):
            card = page.locator(selector)
            page.mouse.move(0, 0)
            page.evaluate("document.activeElement.blur()")
            def assert_colors():
                assert card.evaluate("""el=>{
                    const style=getComputedStyle(el);
                    const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
                    const rgb=s=>{ctx.clearRect(0,0,1,1);ctx.fillStyle=s;ctx.fillRect(0,0,1,1);return Array.from(ctx.getImageData(0,0,1,1).data).slice(0,3);};
                    const lum=s=>rgb(s).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4)
                        .reduce((t,v,i)=>t+v*[.2126,.7152,.0722][i],0);
                    const a=lum(style.color),b=lum(style.backgroundColor);
                    const contrast=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
                    return contrast>=4.5 && [...el.querySelectorAll('strong,small,.menu-arrow,svg')]
                        .every(n=>getComputedStyle(n).color===style.color && Number(getComputedStyle(n).opacity)===1)
                        && getComputedStyle(el.querySelector('svg')).stroke===style.color;
                }"""), (theme, selector)
            assert_colors()
            normal = card.evaluate("el=>getComputedStyle(el).backgroundColor")
            card.hover()
            assert_colors()
            assert card.evaluate("el=>getComputedStyle(el).backgroundColor") != normal
            card.focus()
            assert_colors()
            page.mouse.down()
            assert_colors()
            page.mouse.move(0, 0)
            page.mouse.up()
    page.close()


def account_hover_contrast(browser,url):
    # Account is gated to the actual Beta origin; expose only the existing markup
    # on localhost to test CSS without creating or authenticating an account.
    page=browser.new_page(viewport={"width":1280,"height":800},reduced_motion="reduce")
    try:
        page.goto(url)
        page.wait_for_function("!document.querySelector('#pf-boot')")
        page.evaluate("document.getElementById('account-entry').hidden=false")
        account=page.locator("#account-open")
        assert account.locator('button,a,[role=button]').count()==0
        assert account.locator('#account-entry-arrow').inner_text()=='→'
        assert account.locator('#account-entry-arrow').evaluate("el=>getComputedStyle(el).borderTopWidth==='0px' && el.getAttribute('aria-hidden')==='true'")
        for theme in ("dark","light"):
            page.evaluate("(theme)=>document.documentElement.dataset.theme=theme",theme)
            page.mouse.move(0,0)
            account.evaluate("el=>el.blur()")
            normal=account.evaluate("el=>getComputedStyle(el).backgroundColor")
            account.hover()
            assert account.evaluate("el=>getComputedStyle(el).backgroundColor")!=normal
            for action in ("hover","focus","press"):
                if action=="focus":account.focus()
                if action=="press":page.mouse.down()
                assert account.evaluate("""el=>{
                    const lum=s=>s.match(/[\\d.]+/g).slice(0,3).map(Number).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);
                    const bg=lum(getComputedStyle(el).backgroundColor);
                    return ['#account-entry-name','#account-entry-detail','#account-entry-arrow'].every(sel=>{
                        const n=el.querySelector(sel),fg=lum(getComputedStyle(n).color);
                        return (Math.max(bg,fg)+.05)/(Math.min(bg,fg)+.05)>=4.5;
                    });
                }"""),(theme,action)
                if action=="press":
                    page.mouse.move(0,0)
                    page.mouse.up()
    finally:
        page.close()


def home_motion(browser, url):
    page = browser.new_page(viewport={"width":1280,"height":800}, reduced_motion="no-preference", has_touch=False)
    page.goto(url)
    page.wait_for_selector("#cover svg")
    page.wait_for_function("!document.querySelector('#pf-boot')")
    page.wait_for_function("Number(document.querySelector('#pf-home-lattice').dataset.dotCount)>0")
    assert 1000<=int(page.locator("#pf-home-lattice").get_attribute("data-dot-count"))<=3800
    assert page.locator("#pf-home-lattice").evaluate("el=>getComputedStyle(el).pointerEvents")=="none"
    page.mouse.move(1050, 230)
    page.wait_for_function("Math.abs(parseFloat(document.querySelector('#cover').style.getPropertyValue('--pf-parallax-x')))>0.1")
    page.wait_for_function("!document.querySelector('#cover').hasAttribute('data-motion-active')")
    assert page.evaluate("getComputedStyle(document.querySelector('#cover .pf-depth-near')).translate !== 'none'")
    assert page.evaluate("getComputedStyle(document.querySelector('#game-canvas')).transform === 'none'")
    page.locator('#single').hover()
    page.mouse.move(*page.locator('#single').evaluate('el=>{const r=el.getBoundingClientRect();return [r.left+r.width*.75,r.top+r.height*.25]}'))
    page.wait_for_function("document.querySelector('#single').hasAttribute('data-pf-hover')")
    assert page.evaluate("parseFloat(document.querySelector('#single').style.getPropertyValue('--pf-icon-x')) > 0")
    assert page.evaluate("parseFloat(document.querySelector('#single').style.getPropertyValue('--pf-arrow-x')) < 0")
    assert page.evaluate("Math.hypot(...['x','y'].map(k=>parseFloat(document.querySelector('#single').style.getPropertyValue('--pf-icon-'+k))))<=7.002")
    # All navigation icons follow the cursor from their own neutral centre.
    for sel in ("#single","#private-rooms","#practice","#progress-open","#open-config"):
        card=page.locator(sel)
        card.scroll_into_view_if_needed()
        icon=card.locator(":scope > svg")
        page.mouse.move(0,0)
        page.wait_for_function("(sel)=>{const s=getComputedStyle(document.querySelector(sel+' > svg')).translate;return s==='none'||s==='0px'||s==='0px 0px'}",arg=sel)
        r=card.bounding_box(); ir=icon.bounding_box()
        px=min(r['x']+r['width']-3,ir['x']+ir['width']/2+35)
        py=r['y']+r['height']/2
        page.mouse.move(px,py)
        page.wait_for_function("(sel)=>document.querySelector(sel).hasAttribute('data-pf-hover')",arg=sel)
        assert card.evaluate("el=>parseFloat(el.style.getPropertyValue('--pf-icon-x'))>0"),sel
        page.wait_for_function("(sel)=>parseFloat(getComputedStyle(document.querySelector(sel+' > svg')).translate)>0",arg=sel)
        after=card.bounding_box()
        assert abs(after['x']-r['x'])<1 and abs(after['y']-r['y'])<1,sel
        page.mouse.move(0,0)
        page.wait_for_function("(sel)=>!document.querySelector(sel).hasAttribute('data-pf-hover')",arg=sel)
        page.wait_for_function("(sel)=>{const s=getComputedStyle(document.querySelector(sel+' > svg')).translate;return s==='none'||s==='0px'||s==='0px 0px'}",arg=sel)
    page.locator('#single').click()
    page.wait_for_function("document.querySelector('#setup-tabs').hasAttribute('data-sliding-ready')")
    page.locator('[data-setup-step=pen]').click()
    assert page.locator("#setup-tabs .pf-gooey-layer").count()==1
    assert page.locator("#setup-tabs .pf-gooey-dot").count()<=15
    page.wait_for_function("parseFloat(document.querySelector('#setup-tabs').style.getPropertyValue('--pf-tab-x')) === document.querySelector('[data-setup-step=pen]').offsetLeft")
    assert page.locator('#setup-tabs button').count()==3
    page.wait_for_function("!document.querySelector('#setup-tabs .pf-gooey-dot')")
    page.locator('#back-home').click()
    page.wait_for_function("!document.querySelector('.pf-navigation-surface')")
    page.emulate_media(reduced_motion="reduce")
    page.wait_for_function("document.querySelector('#cover').style.getPropertyValue('--pf-parallax-x') === ''")
    assert page.evaluate("getComputedStyle(document.querySelector('#cover .pf-depth-near')).translate === 'none'")
    page.mouse.move(100, 200)
    assert not page.locator("#cover").get_attribute("data-motion-active")
    page.close()


def menu_icon_input_polish(browser,url):
    page=browser.new_page(viewport={"width":1280,"height":800},reduced_motion="no-preference")
    try:
        page.goto(url)
        page.wait_for_function("!document.querySelector('#pf-boot')")
        for sel in ("#single","#private-rooms","#practice","#progress-open","#open-config"):
            card=page.locator(sel)
            page.mouse.move(0,0)
            card.hover()
            assert card.evaluate("el=>[...el.querySelectorAll('[data-icon-part]')].some(n=>getComputedStyle(n).animationName.startsWith('pf-icon-'))"),sel
            assert card.evaluate("el=>getComputedStyle(el).userSelect==='none'"),sel
        footer=page.locator(".home-footer-meta")
        footer.scroll_into_view_if_needed()
        r=footer.bounding_box()
        page.mouse.move(r["x"]+2,r["y"]+r["height"]/2)
        page.mouse.down()
        page.mouse.move(r["x"]+r["width"]-2,r["y"]+r["height"]/2,steps=10)
        page.mouse.up()
        assert page.evaluate("getSelection().isCollapsed")
        page.mouse.move(0,0)
        page.locator("#single").evaluate("el=>{el.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerType:'mouse'}));el.focus();}")
        assert page.locator("#single").evaluate("el=>getComputedStyle(el).outlineStyle==='none'")
        page.keyboard.press("Tab")
        assert page.evaluate("document.documentElement.dataset.pfInput==='keyboard' && getComputedStyle(document.activeElement).outlineStyle!=='none'")
        page.emulate_media(reduced_motion="reduce")
        page.locator("#open-config").hover()
        assert page.locator("#open-config [data-icon-part]").evaluate_all("els=>els.length===3 && els.every(el=>getComputedStyle(el).animationName==='none')")
    finally:page.close()
    page=browser.new_page(viewport={"width":390,"height":844},has_touch=True,is_mobile=True)
    try:
        page.goto(url)
        page.wait_for_function("!document.querySelector('#pf-boot')")
        assert page.locator("#wordmark").evaluate("el=>getComputedStyle(el).userSelect==='none'")
        for sel in ("#wordmark",".home-footer-meta",".home-footer-meta .app-version",".home-footer-meta .pf-roll-track > span"):
            node=page.locator(sel).first
            assert node.evaluate("el=>getComputedStyle(el).userSelect==='none'"),sel
            assert node.evaluate("el=>!el.dispatchEvent(new Event('selectstart',{bubbles:true,cancelable:true}))"),sel
            node.evaluate("el=>{const r=document.createRange();r.selectNodeContents(el);getSelection().removeAllRanges();getSelection().addRange(r);}")
            page.wait_for_function("getSelection().isCollapsed")
        # Actual long touch against the footer in the mobile Chromium context.
        foot=page.locator(".home-footer-meta .app-version")
        foot.scroll_into_view_if_needed()
        bounds=foot.bounding_box()
        session=page.context.new_cdp_session(page)
        session.send("Input.dispatchTouchEvent",{"type":"touchStart","touchPoints":[{"x":bounds["x"]+bounds["width"]/2,"y":bounds["y"]+bounds["height"]/2}]})
        page.wait_for_timeout(850)
        session.send("Input.dispatchTouchEvent",{"type":"touchEnd","touchPoints":[]})
        assert page.evaluate("getSelection().isCollapsed")
        assert page.evaluate("""()=>{const n=document.createElement('textarea');document.body.append(n);n.value='editable';const ok=n.dispatchEvent(new Event('selectstart',{bubbles:true,cancelable:true}));n.remove();return ok;}""")
        assert page.locator("#single").evaluate("el=>getComputedStyle(el).webkitTapHighlightColor==='rgba(0, 0, 0, 0)'")
        page.locator("#single").evaluate("el=>{el.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerType:'touch'}));el.focus();}")
        assert page.locator("#single").evaluate("el=>getComputedStyle(el).outlineStyle==='none'")
        assert page.evaluate("""()=>{const n=document.createElement('input');n.type='text';document.body.append(n);n.value='editable';n.select();const ok=getComputedStyle(n).userSelect==='text'&&n.selectionEnd===8;n.remove();return ok;}""")
        assert page.locator("#open-config [data-icon-part]").evaluate_all("els=>els.length===3 && els.every(el=>getComputedStyle(el).animationName==='none')")
    finally:page.close()


def lazy_screens(browser, url):
    page = browser.new_page()
    requests = []
    page.on("request", lambda req: requests.append(req.url))
    page.goto(url)
    page.locator("#single").wait_for(state="visible")
    assert not any(x.endswith("/src/ui/guide.js") or x.endswith("/src/ui/private-rooms.js") for x in requests)
    page.locator("#rules-reference").click()
    page.locator("#academy").wait_for(state="visible")
    assert any(x.endswith("/src/ui/guide.js") for x in requests)
    page.locator("#leave").click()
    page.locator("#private-rooms").click()
    page.locator("#rooms-dialog").wait_for(state="visible")
    assert any(x.endswith("/src/ui/private-rooms.js") for x in requests)
    page.close()



def v37_home_worker(browser, url):
    page=browser.new_page(viewport={"width":1280,"height":800},reduced_motion="no-preference")
    page.goto(url)
    page.wait_for_function("Number(document.querySelector('#pf-home-lattice').dataset.dotCount)>0")
    assert page.locator("#wordmark").inner_text().strip()==page.evaluate("new Date().getMonth()===3 && new Date().getDate()===1 ? 'Pencilmon' : 'Pentémon'")
    assert page.locator("#wordmark").get_attribute("aria-label")=="Pentémon"
    assert page.locator("#wordmark").evaluate("""el=>{
        const s=getComputedStyle(el);
        return el.childElementCount===0 && el.firstChild.nodeType===Node.TEXT_NODE &&
            s.fontKerning==='normal' && s.fontStretch==='108%' && s.fontWeight==='750' &&
            Math.abs(new DOMMatrix(s.transform).c - Math.tan(-Math.PI/30))<.001 &&
            Math.abs(parseFloat(s.letterSpacing)/parseFloat(s.fontSize)+.015)<.001;
    }""")
    assert page.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--page').trim()") in ("#101110","#f4f4f0")
    page.locator("#single").focus()
    assert page.locator(".home-art").get_attribute("data-preview-mode")=="single"
    page.locator("#practice").focus()
    assert page.locator(".home-art").get_attribute("data-preview-mode")=="practice"
    assert page.locator(".home-art > #cover svg").count()==1
    assert page.locator(".home-art-index, .home-art-caption").count()==0
    assert page.locator(".home-art").evaluate("el=>el.textContent.trim()") == ""
    assert page.locator("#cover").evaluate("el=>{const s=getComputedStyle(el);return parseFloat(s.borderTopLeftRadius)>0 && parseFloat(s.borderTopRightRadius)>0 && parseFloat(s.borderBottomRightRadius)>0 && parseFloat(s.borderBottomLeftRadius)>0 && s.overflow==='hidden'}")
    assert page.locator("#pf-home-lattice").get_attribute("data-lattice-backend") == "worker"
    for width,height in [(320,568),(390,844),(430,932),(844,390),(1280,720),(1440,900),(1920,1080)]:
        page.set_viewport_size({"width":width,"height":height})
        assert page.locator("#home").evaluate("el=>el.scrollWidth<=el.clientWidth+1"), (width,height)
        assert page.locator("#single").is_visible()
    # Wait for the final viewport layout acknowledgement before using a real pointer.
    page.set_viewport_size({"width":1280,"height":800})
    page.wait_for_function("document.querySelector('#pf-home-lattice').width >= 1200")
    page.wait_for_function("!document.querySelector('#pf-boot')")
    page.locator("#cover").scroll_into_view_if_needed()
    x,y=page.locator(".home-art").evaluate("el=>{const r=el.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]}")
    page.mouse.move(x,y)
    page.mouse.move(x+18,y+10,steps=4)
    page.wait_for_function("document.querySelector('#pf-home-lattice').hasAttribute('data-lattice-active')")
    page.locator("#single").click()
    page.wait_for_function("!document.querySelector('#pf-home-lattice').hasAttribute('data-lattice-active')")
    page.locator("[data-setup-step=pen]").click()
    for width,height in [(320,568),(390,844),(844,390),(1000,580),(1280,800),(1920,1080)]:
        page.set_viewport_size({"width":width,"height":height})
        page.locator("#pen-inspect").scroll_into_view_if_needed()
        assert page.locator(".pen-card").evaluate("""el=>{
            const stage=el.querySelector('.pen-preview-stage').getBoundingClientRect();
            const canvas=el.querySelector('#pen-preview').getBoundingClientRect();
            const inspect=el.querySelector('#pen-inspect').getBoundingClientRect();
            const picker=el.querySelector('.pen-carousel').getBoundingClientRect();
            return canvas.bottom<=stage.bottom+1 && canvas.top>=stage.top-1 &&
                stage.bottom+4<=inspect.top && inspect.bottom+4<=picker.top &&
                inspect.height>=44 && canvas.width>0 && canvas.height>0;
        }"""), (width,height)
    page.locator("#pen-inspect").click()
    page.locator("#kinetic-inspector").wait_for(state="visible")
    page.locator("#ki-close").click()
    page.locator("#back-home").click()
    page.locator("#single").wait_for(state="visible")
    page.close()


def batch3_player_ui(browser, url):
    page=browser.new_page(viewport={"width":1280,"height":800},reduced_motion="reduce")
    page.goto(url)
    page.locator("#single").click()
    page.locator('[data-setup-step=arena]').click()
    assert page.locator("#desk-sample").evaluate("el=>Math.abs(el.width/el.height-1.6)<.01")
    assert page.locator("#btn-roll-dice").is_enabled()
    page.locator("#back-home").click()
    page.locator("#progress-open").click()
    assert page.locator(".progress-rank").is_visible()
    assert page.locator("#home-collection").count()==0
    assert page.locator(".progress-scope").count()==0
    assert page.locator(".compact-hero .compact-metric").nth(2).inner_text().splitlines()[0].endswith("/30")
    page.locator("#progress-tab-achievements").click()
    assert page.locator(".achievement-emblem").count()==62
    page.locator("#progress-close").click()
    page.locator("#open-config").click()
    assert page.input_value("#camera-elevation")=="60"
    page.locator('[data-section=settings-graphics]').click()
    assert page.locator("#settings-graphics").is_visible()
    assert not page.locator("#settings-motion").is_visible()
    page.locator("#btn-close-setup").click()
    page.locator("#private-rooms").click()
    page.locator("#rooms-create").wait_for(state="visible")
    assert page.locator("#rooms-create").is_visible()
    assert page.locator("#rooms-code").is_visible()
    page.close()

def final_batch_ui(browser,url):
    page=browser.new_page(viewport={"width":1280,"height":800},reduced_motion="no-preference")
    page.goto(url+"?perf=1")
    page.locator("#pf-perf").wait_for(state="visible")
    assert page.evaluate("typeof PentemonPerformance.snapshot")=="function"
    page.wait_for_function("PentemonPerformance.snapshot().animations.menu?.count>0")
    page.click("#pf-perf")
    assert page.locator("#perf-report textarea").evaluate("el=>JSON.parse(el.value).animations.menu.p95>0")
    page.get_by_role("button",name="Close",exact=True).click()
    page.locator("#rules-reference").click()
    page.locator("#academy").wait_for(state="visible")
    assert page.locator("#guide-steps").get_attribute("aria-valuenow")=="1"
    page.locator("#advance").click()
    assert page.locator("#guide-steps").get_attribute("aria-valuenow")=="2"
    page.wait_for_function("!document.querySelector('#pf-home-lattice').hasAttribute('data-lattice-active')")
    page.locator("#leave").click()
    page.locator("#single").click()
    page.locator("[data-setup-step=pen]").click()
    page.locator("#pen-inspect").click()
    page.locator("#ki-close").click()
    page.locator("#back-home").click()
    page.close()

def expressive_ranges(browser, url):
    page=browser.new_page(viewport={"width":390,"height":844},reduced_motion="reduce")
    page.goto(url)
    page.locator("#open-config").click()
    page.locator('[data-section="settings-sound"]').click()
    slider=page.locator("#volume")
    assert slider.evaluate("el=>el.classList.contains('pf-expressive-range')")
    slider.fill("37")
    assert slider.evaluate("el=>el.style.getPropertyValue('--pf-range-value')")=="37.0000%"
    assert page.locator("#level").inner_text()=="37%"
    slider.focus()
    slider.press("ArrowRight")
    assert slider.input_value()=="38"
    assert slider.evaluate("el=>el.getBoundingClientRect().height")>=44
    page.close()

def settings_switch_geometry(browser, url):
    page=browser.new_page(viewport={"width":390,"height":844},reduced_motion="reduce")
    page.goto(url)
    page.locator("#open-config").click()
    for theme in ("dark","light"):
        page.evaluate("(t)=>document.documentElement.dataset.theme=t",theme)
        for selector,section in (("#reduce","settings-motion"),("#effects-on","settings-sound")):
            page.locator(f'[data-section="{section}"]').click()
            toggle=page.locator(selector)
            initial=toggle.is_checked()
            for checked in (False,True):
                if toggle.is_checked()!=checked:
                    toggle.click()
                assert toggle.is_checked()==checked
                assert toggle.evaluate("""el=>{
                  const s=getComputedStyle(el),p=getComputedStyle(el,'::before'),r=el.getBoundingClientRect();
                  const x=new DOMMatrix(p.transform).m41;
                  return Math.abs(r.width-48)<1 && Math.abs(r.height-28)<1 &&
                    parseFloat(p.width)===18 && parseFloat(p.height)===18 &&
                    x===(el.checked?20:0) && parseFloat(p.left)+x+parseFloat(p.width)<=el.clientWidth &&
                    s.overflow==='hidden';
                }"""), (theme,selector,checked)
            if toggle.is_checked()!=initial:
                toggle.click()
    page.close()

def settings_switch_motion(browser, url):
    page=browser.new_page(viewport={"width":390,"height":844},reduced_motion="no-preference")
    page.goto(url)
    page.locator("#open-config").click()
    page.locator('[data-section="settings-motion"]').click()
    page.locator("#motion-speed").select_option("balanced")
    if page.locator("#reduce").is_checked():
        page.locator("#reduce").click()
    page.locator('[data-section="settings-sound"]').click()
    toggle=page.locator("#effects-on")
    for target in (not toggle.is_checked(), toggle.is_checked()):
        # Observe actual painted transform values, not just the final state.
        samples=toggle.evaluate("""async el=>{
          const read=()=>new DOMMatrix(getComputedStyle(el,'::before').transform).m41;
          const from=read(), values=[from];
          el.click();
          const start=performance.now();
          await new Promise(resolve=>{
            function sample(now){values.push(read());if(now-start<550)requestAnimationFrame(sample);else resolve();}
            requestAnimationFrame(sample);
          });
          return values;
        }""")
        assert toggle.is_checked()==target
        assert abs(samples[-1]-(20 if target else 0))<.1, samples
        intermediate={round(x,2) for x in samples if .1<x<19.9}
        assert len(intermediate)>=3, ("Switch snapped rather than interpolating",samples)
    page.close()

def unified_progression(browser, url):
    # Isolated mocked read; no remote writes or real account data.
    page=browser.new_page(viewport={"width":390,"height":844},reduced_motion="reduce")
    page.goto(url)
    page.evaluate("""async()=>{
      const mod=await import('/src/ui/progression.js');
      const id='test-owner';
      localStorage.setItem('pf.progress.v22.local.'+id,JSON.stringify({xp:1234,wins:2,matches:4}));
      mod.setProgressScope(id,{from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{xp:9876,matches:7,wins:3,tokens:4,powers:{}},error:null})})})})});
    }""")
    page.locator("#progress-open").click()
    table=page.locator(".progress-compare").first
    table.wait_for(state="visible")
    assert "1,234" in table.inner_text() and "9,876" in table.inner_text()
    assert page.locator(".progress-tabs").count()==1
    assert page.locator(".progress-scope").count()==0
    page.locator("#progress-tab-powers").click()
    page.locator(".progress-data-source select").select_option("verified")
    assert page.locator(".progress-data-source select").input_value()=="verified"
    assert page.locator("#progress-tab-powers").get_attribute("aria-selected")=="true"
    assert page.locator(".kinetic-mastery-tree").count()==30
    page.locator("#progress-tab-overview").click()
    assert page.locator(".progress-compare").first.is_visible()
    page.close()

def mode_hover_consistency(browser, url):
    page=browser.new_page(viewport={"width":1280,"height":800},reduced_motion="reduce")
    page.goto(url)
    page.locator("#single").click()
    modes=["classic","team-paired","chaos"]
    for theme in ["dark","light"]:
        page.evaluate("(t)=>document.documentElement.dataset.theme=t",theme)
        for selected in modes:
            page.locator(f'[data-mode="{selected}"]').click()
            for mode in modes:
                card=page.locator(f'[data-mode="{mode}"]')
                page.mouse.move(0,0)
                normal=card.evaluate("el=>getComputedStyle(el).backgroundColor")
                card.hover()
                assert card.evaluate("el=>['none','normal'].includes(getComputedStyle(el,'::before').content)")
                assert card.evaluate("""el=>{const s=getComputedStyle(el);return s.borderRadius==='20px' && s.backgroundImage==='none'}"""),(theme,selected,mode)
                assert card.evaluate("el=>getComputedStyle(el).backgroundColor")!=normal,(theme,selected,mode)
                assert card.get_attribute("aria-pressed")==str(mode==selected).lower()
    page.click('[data-mode="classic"]')
    page.click('[data-setup-step=pen]')
    page.click('#power-1-picker')
    page.fill('#choice-search','Pandora')
    item=page.locator('#choice-items button').first
    for theme in ('light','dark'):
        page.evaluate('(theme)=>document.documentElement.dataset.theme=theme',theme)
        item.hover()
        assert item.evaluate("""b=>[...b.querySelectorAll('.choice-copy small')].length===2 &&
            [...b.querySelectorAll('.choice-copy small')].every(el=>getComputedStyle(el).color===getComputedStyle(b).color)""")
    page.close()

def batch2_setup_navigation(browser, url):
    page=browser.new_page(viewport={"width":390,"height":844},reduced_motion="reduce")
    page.goto(url)
    page.locator("#single").click()
    assert page.locator('[data-setup-step=rules]').get_attribute("aria-current")=="step"
    assert not page.locator("#setup-prev").is_visible()
    page.locator('[data-mode=team-paired]').click()
    page.locator('#seat-options [data-count="12"]').click()
    assert page.input_value("#solo-seats")=="12"
    assert page.locator("#setup-formation .formation-pen").count()==12
    page.evaluate("window.originalFormationSeat=document.querySelector('#setup-formation [data-seat=\\\"1\\\"]')")
    assert page.locator("#setup-formation-caption").inner_text().startswith("1 human · 11 CPU")
    page.locator('#seat-options [data-count="12"]').press("ArrowLeft")
    assert page.input_value("#solo-seats")=="10"
    assert page.evaluate("window.originalFormationSeat===document.querySelector('#setup-formation [data-seat=\\\"1\\\"]')")
    page.locator('#seat-options [data-count="10"]').press("End")
    assert page.input_value("#solo-seats")=="12"
    page.locator("#setup-next").click()
    assert page.locator('[data-setup-step=pen]').get_attribute("aria-current")=="step"
    page.locator('#editions [data-tier=mythic]').click()
    assert page.locator('#editions [data-tier=mythic]').get_attribute("aria-pressed")=="true"
    assert page.locator("#pen-inspect").is_visible()
    page.locator("#setup-prev").click()
    assert page.input_value("#solo-seats")=="12"
    page.locator("#setup-next").click()
    page.locator("#setup-next").click()
    assert page.locator('[data-setup-step=arena]').get_attribute("aria-current")=="step"
    assert not page.locator("#setup-next").is_visible()
    assert page.locator("#btn-roll-dice").is_enabled()
    page.close()

def worker_touch_and_fallback(browser, url):
    page=browser.new_page(has_touch=True,is_mobile=True,viewport={"width":390,"height":844},reduced_motion="no-preference")
    page.goto(url)
    page.wait_for_function("document.querySelector('#pf-home-lattice').dataset.latticeBackend==='worker'")
    page.wait_for_function("Number(document.querySelector('#pf-home-lattice').dataset.dotCount)>0")
    page.wait_for_function("!document.querySelector('#pf-boot')")
    session=page.context.new_cdp_session(page)
    session.send("Input.dispatchTouchEvent",{"type":"touchStart","touchPoints":[{"x":12,"y":120}]})
    page.wait_for_function("document.querySelector('#pf-home-lattice').hasAttribute('data-lattice-active')")
    session.send("Input.dispatchTouchEvent",{"type":"touchEnd","touchPoints":[]})
    page.wait_for_function("!document.querySelector('#pf-home-lattice').hasAttribute('data-lattice-active')")
    page.emulate_media(reduced_motion="reduce")
    page.touchscreen.tap(12,120)
    assert not page.locator("#pf-home-lattice").get_attribute("data-lattice-active")
    page.close()
    page=browser.new_page()
    page.add_init_script("HTMLCanvasElement.prototype.transferControlToOffscreen=undefined")
    page.goto(url)
    page.wait_for_function("document.querySelector('#pf-home-lattice').dataset.latticeBackend==='main'")
    page.close()

def touch_lattice(browser, url):
    page = browser.new_page(has_touch=True, is_mobile=True, viewport={"width":390,"height":844}, reduced_motion="no-preference")
    # Canvas pixel assertions are retained for the explicit main-thread fallback.
    page.goto(url+"?lattice-worker=0")
    page.wait_for_function("Number(document.querySelector('#pf-home-lattice').dataset.dotCount)>0")
    page.wait_for_function("!document.querySelector('#pf-boot')")
    canvas = page.locator("#pf-home-lattice")
    baseline = canvas.evaluate("el=>el.toDataURL()")
    session = page.context.new_cdp_session(page)
    session.send("Input.dispatchTouchEvent", {"type":"touchStart","touchPoints":[{"x":12,"y":120}]})
    page.wait_for_function("(baseline)=>document.querySelector('#pf-home-lattice').toDataURL()!==baseline",arg=baseline)
    session.send("Input.dispatchTouchEvent", {"type":"touchMove","touchPoints":[{"x":30,"y":125}]})
    session.send("Input.dispatchTouchEvent", {"type":"touchEnd","touchPoints":[]})
    page.wait_for_function("!document.querySelector('#pf-home-lattice').hasAttribute('data-lattice-active')")
    assert canvas.evaluate("el=>el.toDataURL()")==baseline
    # Touch remains available to native buttons, and reduced motion disables repulsion.
    page.emulate_media(reduced_motion="reduce")
    page.touchscreen.tap(12,120)
    assert canvas.evaluate("el=>el.toDataURL()")==baseline
    page.locator("#practice").tap()
    assert page.locator("#practice-tools").is_visible()
    page.locator("#practice-exit").tap()
    assert page.locator("#single").is_visible()
    page.close()


def menu(browser, url):
    page = browser.new_page(has_touch=True, color_scheme="dark",
                            viewport={"width": 390, "height": 844})
    page.set_default_timeout(60000)
    issues = []
    page.on("pageerror", lambda e: issues.append(e.stack))
    page.goto(url)
    page.evaluate("""async () => {
      window.game=(await import('./src/runtime.js')).game;
      await document.fonts.ready;
    }""")
    # Private Rooms is now a real feature on the development branch.
    assert page.locator("#private-rooms").is_enabled()
    assert "v1." not in page.locator("#private-rooms").inner_text()
    assert page.locator(".home-footer .app-version").inner_text() == f"v{EXPECTED_VERSION} Beta"
    assert page.locator(".home-masthead, .home-brandmark").count()==0
    assert page.locator("#home #learn").count()==0 and page.locator("#academy #learn").count()==1
    page.tap("#private-rooms")
    page.locator("#rooms-dialog").wait_for(state="visible")
    assert "v1." not in page.locator("#rooms-dialog").inner_text()
    page.tap("#rooms-close")
    assert not page.locator("#rooms-dialog").is_visible()
    for w, h in [(320, 568), (360, 640), (414, 896), (844, 390), (768, 1024), (1024, 768), (1280, 800), (1440, 900), (390, 844)]:
        page.set_viewport_size({"width": w, "height": h})
        assert page.evaluate("home.scrollWidth<=home.clientWidth+1"), (w, h)
        assert page.is_visible("#single") and not page.is_visible("header")
        # A card can fit the viewport while its title is broken or clipped.
        assert page.evaluate("""()=>{
            return [...document.querySelectorAll('#home .game-menu>button .menu-copy strong')].every(el=>{
                const r=document.createRange();r.selectNodeContents(el);
                const rects=[...r.getClientRects()];const text=r.getBoundingClientRect();
                const copy=el.closest('.menu-copy').getBoundingClientRect(),card=el.closest('button').getBoundingClientRect();
                return rects.length===1 && text.left>=copy.left-1 && text.right<=copy.right+1
                    && text.left>=card.left-1 && text.right<=card.right+1;
            });
        }"""), ("menu title wrapped or clipped", w, h)
    page.tap("#progress-open")
    assert page.locator("#progress-dialog").is_visible()
    page.get_by_role("tab",name="Powers",exact=True).tap()
    assert page.locator(".progress-tabs .pf-gooey-layer").count()==1
    page.wait_for_function("document.querySelector(\".progress-tabs\").hasAttribute(\"data-sliding-ready\") && parseFloat(document.querySelector(\".progress-tabs\").style.getPropertyValue(\"--pf-tab-x\")) === document.querySelector(\"#progress-tab-powers\").offsetLeft")
    assert page.locator("#progress-tab-panel progress").count()==30
    assert page.locator("#progress-tab-panel .progress-card:visible").count()==6
    page.get_by_role("button",name="Next ›",exact=True).click()
    assert "7–12 / 30" in page.locator(".collection-footer").inner_text()
    page.get_by_role("button",name="‹ Previous",exact=True).click()
    assert page.locator("#progress-close svg").bounding_box()["width"]>=22
    page.get_by_role("searchbox",name="Search powers").fill("Freezer")
    assert page.locator("#progress-tab-panel .progress-card:visible").count() == 1
    page.get_by_role("searchbox",name="Search powers").fill("")
    page.get_by_role("tab",name="Pens",exact=True).tap()
    assert page.locator("#progress-tab-panel progress").count()==16
    assert page.locator(".collection-pen-model:visible").count()==6
    page.get_by_role("button",name="Next ›",exact=True).click()
    assert page.locator(".collection-pen-model:visible").count()==6
    assert page.locator(".collection-pen-model").count()==12
    page.get_by_role("tab",name="Achievements",exact=True).tap()
    assert page.locator("#progress-tab-panel .progress-card").count()==62
    assert page.locator(".achievement-emblem svg:first-child").count()==62
    assert page.locator("#progress-tab-panel .progress-card:visible").count()==6
    page.tap("#progress-close")
    page.tap("#open-config")
    assert page.locator(".settings-group").evaluate_all("nodes=>nodes.map(n=>n.id)") == [
        "settings-appearance","settings-graphics","settings-motion","settings-controls","settings-sound"
    ]
    assert page.locator("#settings-controls #gain").count()==1
    assert page.locator("#open-cheat-codes, #cheat-dialog").count() == 0
    assert page.locator(".settings-version .app-version").inner_text() == f"v{EXPECTED_VERSION} Beta"
    for category, value in [("gameplay","30"),("cinematics","60"),("ui","10")]:
        page.locator("#volume-"+category).evaluate("(el,value)=>{el.value=value;el.dispatchEvent(new Event('input',{bubbles:true}));}",value)
        assert page.locator("#level-"+category).inner_text()==value+"%"
    assert page.locator("#reduce-glass").count()==0
    page.check("#reduce")
    page.uncheck("#effects-on")
    page.tap("#btn-close-setup")
    page.reload()
    page.evaluate("async()=>window.game=(await import('./src/runtime.js')).game")
    assert page.is_checked("#reduce") and not page.is_checked("#effects-on")
    for category, value in [("gameplay","30"),("cinematics","60"),("ui","10")]:
        assert page.input_value("#volume-"+category)==value
    page.tap("#rules-reference")
    page.tap("#demo")
    assert page.inner_text("#feedback").startswith(("Knockout", "Contact"))
    page.tap("#advance")
    page.tap('[data-key="speed"]')
    page.tap("#advance")
    page.tap('[data-key="freezer"]')
    page.tap("#advance")
    assert page.locator("#range-demo").bounding_box()["height"] > 180
    for x, label in [(325, "Just touching"), (326, "Out of reach"), (185, "Both circles")]:
        page.fill("#reach", str(x))
        assert page.inner_text("#in-range").startswith(label)
    for answer in [1, 0, 0]:
        page.tap("#advance")
        page.locator(".rule-check button").nth(answer).tap()
        assert page.inner_text("#answer").startswith("Correct!")
    page.tap("#try-power")
    assert page.evaluate("game.state.models[0]==='speed'")
    assert page.input_value("#practice-power") == "freezer"
    assert page.locator("#sandbox-title").inner_text()=="Power drill"
    assert page.locator("#practice-power-picker").is_visible()
    page.tap("#active-power-btn")
    assert page.evaluate("game.state.phase==='power_cinematic' && !game.state.pens[0].freezerShotsLeft")
    page.wait_for_function("game.state.pens[0].freezerShotsLeft===2")
    assert page.evaluate("game.state.pens[0].freezerShotsLeft===2")
    page.tap("#practice-reset")
    page.tap("#practice-pass")
    assert page.evaluate("game.state.turn===2")
    powers = page.locator("#practice-power option").evaluate_all("options=>options.map(o=>o.value)")
    assert len(powers) == 30
    for power in powers:
        page.locator("#practice-power").evaluate("(el,key)=>{el.value=key;el.dispatchEvent(new Event('change',{bubbles:true}));}",power)
        assert page.evaluate("""key=>{
          const s=game.state;
          return s.practice && s.pens.length===4 && s.round===2 && s.turn===1 &&
            s.pens.every(p=>!p.isCPU && !p.used) && s.pens[0].assignedPower===key &&
            s.phase==='aim' && new Set(Object.values(s.hand)).size===4;
        }""", power), power
        assert page.is_enabled("#active-power-btn") == (power not in {"phoenix","shield","timeturner","dimension"}), power
    page.tap("#practice-power-picker")
    page.locator("#choice-search").fill("Iron Shield")
    page.locator("#choice-items button").filter(has_text="Iron Shield").first.click()
    page.tap("#practice-pass")
    page.tap("#active-power-btn")
    page.wait_for_function("game.state.phase!=='power_cinematic'")
    assert page.evaluate("game.state.pens[0].shieldRounds===2")
    page.tap("#practice-reset")
    assert page.evaluate("game.state.pens[0].shieldRounds===3")
    page.tap("#btn-setup")
    assert page.evaluate("game.paused")
    page.tap("#btn-close-setup")
    assert page.evaluate("!game.paused")
    page.tap("#practice-exit")
    before=page.evaluate("Object.entries(localStorage).filter(([k])=>k.startsWith('pf.progress.'))")
    page.tap("#practice")
    assert page.evaluate("""async()=>{const {config}=await import('./src/runtime.js');return game.state.experiment && game.state.pens.length===10 && game.state.pens.filter(p=>p.isCPU).length===9 && config.aiDifficulty==='hard';}""")
    assert page.evaluate("game.state.practice && !game.state.progressTracking")
    assert page.locator("#sandbox-title").inner_text()=="Practice Lab"
    page.wait_for_function("Number(document.querySelector('#pf-sandbox-lattice').dataset.dotCount)>0")
    assert int(page.locator("#pf-sandbox-lattice").get_attribute("data-dot-count"))<=360
    for w,h in [(320,568),(390,844),(844,390),(1280,800)]:
        page.set_viewport_size({"width":w,"height":h})
        assert page.evaluate("""()=>{const bar=document.querySelector("#practice-tools"),r=bar.getBoundingClientRect(),arena=document.querySelector("#arena-container").getBoundingClientRect();const buttons=[...bar.querySelectorAll("button")];return bar.scrollWidth<=bar.clientWidth+1&&r.left>=-1&&r.right<=innerWidth+1&&arena.height>80&&buttons.every(b=>{const x=b.getBoundingClientRect();return x.width>=43&&x.height>=43&&x.left>=r.left-1&&x.right<=r.right+1&&x.top>=r.top-1&&x.bottom<=r.bottom+1;});}"""),(w,h)
    page.set_viewport_size({"width":844,"height":390})
    page.tap("#practice-power-picker")
    assert page.locator("#choice-items button").count()==30
    page.locator("#choice-search").fill("Freezer")
    page.locator("#choice-items button").filter(has_text="Freezer").first.click()
    assert page.evaluate("game.state.experiment && game.state.pens[0].assignedPower==='freezer'")
    page.tap("#practice-reset")
    assert page.evaluate("game.state.pens.length===10 && !game.state.progressTracking")
    page.tap("#practice-exit")
    assert page.evaluate("Object.entries(localStorage).filter(([k])=>k.startsWith('pf.progress.'))")==before
    page.tap("#single")
    assert page.locator("#difficulty option").all_text_contents() == ["Easy","Medium","Hard"]
    assert page.input_value("#difficulty") == "expert"
    assert page.input_value("#select-p1-pen") == "speed"
    assert page.input_value("#power-1") == "freezer"
    assert page.locator("#persona,#personalities").count() == 0
    assert page.evaluate("""async()=>{const {resetMinds,minds}=await import("./src/ai/strategy.js");const {config}=await import("./src/runtime.js");const original=Math.random;try{Math.random=()=>0;config.styles[2]="Guardian";resetMinds();return minds.size===11&&[...minds.values()].every(m=>m.name==="Aggressor");}finally{Math.random=original;delete config.styles[2];resetMinds();}}""")
    page.tap('[data-setup-step="arena"]')
    page.tap("#btn-roll-dice")
    page.wait_for_selector("#apply-place", state="visible")
    page.tap("#apply-place")
    assert page.evaluate("""()=>{
        const s=game.state;
        return !s.practice && s.bounds.w===1600 && s.bounds.h===1000 && s.pens.length===8 &&
        s.pens.filter(p=>p.isCPU).length===7 && new Set(Object.values(s.hand)).size===8 &&
        s.hand[1]==='freezer' && s.models[0]==='speed';
    }""")
    assert page.locator("#roster-bar [data-player]").count()==8
    assert page.locator(".turn-island").is_visible()
    assert page.locator(".initiative-strip").is_visible()
    assert page.locator("#power-dock").evaluate("el=>el.tagName==='ASIDE'")
    for width,height in [(1280,800),(844,390),(390,844),(412,915),(430,932),(393,760)]:
        page.set_viewport_size({"width":width,"height":height})
        page.wait_for_function("""()=>{const a=document.querySelector('#arena-container').getBoundingClientRect(),d=document.querySelector('#power-dock').getBoundingClientRect();return d.width>0&&d.right<=a.right+1&&d.left>=a.left-1&&d.bottom<=a.bottom+1&&d.top>=a.top-1}""")
        assert page.evaluate("document.querySelector('header').scrollWidth<=innerWidth+1")
        assert page.locator('#roster-bar').evaluate("el=>getComputedStyle(el).scrollbarWidth==='none'")
        if height>width:
            page.wait_for_function("""async()=>{const {view}=await import('/src/runtime.js');const a=document.querySelector('#arena-container').getBoundingClientRect();return view.vertical && view.DESK_W*view.scale>a.height*.58 && view.DESK_H*view.scale<=a.width;}""")
    page.set_viewport_size({"width":390,"height":844})
    assert page.locator('#roster-bar [data-player]').evaluate_all("els=>els.every(el=>el.title.includes('locked until round 2'))")
    assert page.locator('#roster-bar .mark').count()==0
    assert page.locator('#roster-bar .badges').count()==0
    assert page.evaluate("""async()=>{const {prepareDesk,deskCacheStats}=await import('./src/render/desk.js');const {view,game}=await import('./src/runtime.js');const old=view.economy;try{prepareDesk();const first=view.cache;view.economy=!old;prepareDesk();const second=view.cache;view.economy=old;prepareDesk();const stats=deskCacheStats();return first!==second&&view.cache===first&&stats.entries<=4&&stats.bytes<=stats.budget;}finally{view.economy=old;prepareDesk();}}""")
    assert page.evaluate("""async()=>{const {texture}=await import('./src/render/desk.js');const {surfaces}=await import('./src/data/desks.js');const c=texture({...surfaces[0],seed:7},1,1);return c.getContext('2d').getImageData(0,0,1,1).data[3]===255;}""")
    assert page.locator('#roster-bar [data-player]').evaluate_all("els=>els.every(el=>getComputedStyle(el).flexDirection==='row')")
    assert page.evaluate("""async()=>{const {texture}=await import('./src/render/desk.js');const {surfaces}=await import('./src/data/desks.js');const images=surfaces.map(s=>texture({...s,seed:42},160,100).toDataURL());return new Set(images).size===surfaces.length&&texture({...surfaces[0],seed:42},160,100).toDataURL()===images[0];}""")
    assert page.evaluate("""async()=>{
        const {powerBadges,rosterChip}=await import('./src/ui/status.js');
        const s=game.state, original=s.round,p=s.pens[0],el=document.createElement('span');
        try{
            const pen={...p,assignedPower:'shield',shieldRounds:3,used:false,powersLocked:false};
            s.round=1;rosterChip(el,pen);
            if(powerBadges(pen).length||el.querySelector('.mark'))return false;
            s.round=2;rosterChip(el,pen);
            const ready=powerBadges(pen);
            if(ready[0].key!=='shield'||ready[0].n!==3||!el.querySelector('.mark'))return false;
            pen.used=true;pen.shieldRounds=0;pen.silence=2;rosterChip(el,pen);
            const spent=powerBadges(pen);
            if(spent[0].key!=='shield'||!spent[0].spent||!spent.some(b=>b.key==='silencer')||!el.querySelector('.power-spent'))return false;
            pen.assignedPower='freezer';pen.used=false;pen.silence=0;s.round=3;
            return powerBadges(pen)[0].key==='freezer'&&!powerBadges(pen)[0].spent;
        }finally{s.round=original;}
    }""")
    page.tap("#btn-setup")
    page.tap("#exit-game")
    assert page.is_visible("#home") and not page.is_visible("#practice-tools")
    page.tap("#single")
    page.tap('[data-mode="chaos"]')
    assert page.input_value("#solo-mode")=="chaos"
    page.tap('#seat-options [data-count="7"]')
    assert page.input_value("#solo-seats")=="7"
    page.tap('#seat-options [data-count="8"]')
    assert page.input_value("#solo-seats")=="8"
    assert page.locator("#power-1").is_disabled()
    assert page.evaluate("""async()=>{const {createRoomPenSelection}=await import("/src/ui/setup.js");const picker=createRoomPenSelection();picker.mount({model:"normal",tier:"standard",power:"freezer"});const enabled=!document.getElementById("power-1").disabled;picker.restore();return enabled&&document.getElementById("power-1").disabled;}""")
    page.tap('[data-mode="team-paired"]')
    page.tap('[data-team-order="team-random"]')
    assert page.input_value("#solo-mode")=="team-random"
    page.tap('[data-team-order="team-paired"]')
    assert page.locator("#power-1").is_disabled()
    assert page.locator("#power-1 option").all_text_contents()==["Freezer"]
    page.tap('#seat-options [data-count="12"]')
    page.tap('[data-setup-step="pen"]')
    assert page.input_value("#solo-seats")=="12"
    old_pen=page.input_value("#select-p1-pen")
    page.tap("#pen-next")
    assert page.input_value("#select-p1-pen")!=old_pen
    page.tap("#pen-prev")
    assert page.input_value("#select-p1-pen")==old_pen
    page.tap('[data-setup-step="arena"]')
    page.tap('[data-difficulty="expert"]')
    assert page.input_value("#difficulty")=="expert"
    page.tap("#btn-roll-dice")
    page.wait_for_selector("#apply-place", state="visible")
    page.tap("#apply-place")
    assert page.evaluate("""()=>{const s=game.state;return s.pens.length===12 && s.bounds.w===1920 && s.order.every((id,i)=>i%2||Math.ceil(id/2)===Math.ceil(s.order[i+1]/2));}""")
    assert not issues, issues
    print("Passed responsive menu, preferences, 7 lessons, 30 drills, shield, reset, pass and 8-player setup.")
    page.close()
    invite=browser.new_page()
    invite.goto(url+"?room=ABC234")
    invite.locator("#rooms-dialog").wait_for(state="visible")
    assert invite.input_value("#rooms-code")=="ABC234"
    invite.close()


def kinetic_features(browser, url):
    page = browser.new_page(viewport={"width":1280,"height":800}, reduced_motion="reduce")
    page.goto(url)
    page.wait_for_selector("#cover svg")
    assert page.locator("#kf-next, #kf-model, .kinetic-feature").count()==0
    page.locator("#single").click()
    page.locator("[data-setup-step=pen]").click()
    page.locator("#pen-inspect").click()
    assert page.locator("#kinetic-inspector").is_visible()
    page.locator("#ki-cap").check()
    assert page.locator("#ki-orbit, #ki-roll, #ki-camera, #ki-light").count()==0
    page.locator(".ki-details summary").click()
    page.locator("#ki-compare").select_option("heavy")
    assert "Titan" in page.locator("#ki-comparison").inner_text()
    for w,h in [(320,568),(390,844),(844,390),(1280,800)]:
        page.set_viewport_size({"width":w,"height":h})
        assert page.locator("#kinetic-inspector").evaluate("""el=>{const r=el.getBoundingClientRect(),b=el.querySelector('.ki-body');return r.left>=-1&&r.top>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1&&b.scrollWidth<=b.clientWidth+1}"""), (w,h)
    page.locator("#ki-close").click()
    page.locator("#back-home").click()
    page.locator("#open-config").click()
    page.locator('[data-section="settings-graphics"]').click()
    assert page.locator("#settings-graphics").is_visible()
    assert not page.locator("#settings-appearance").is_visible()
    assert page.locator("#camera-elevation").is_visible()
    page.locator('[data-section="settings-motion"]').click()
    page.locator("#motion-speed").select_option("instant")
    assert page.locator("html").get_attribute("data-motion-speed")=="instant"
    page.locator("#background-intensity").select_option("off")
    assert page.locator("html").get_attribute("data-background-intensity")=="off"
    page.locator("#btn-close-setup").click()
    page.locator("#progress-open").click()
    page.locator("#progress-tab-powers").click()
    assert page.locator(".kinetic-mastery-tree").count()==30
    page.locator("#progress-close").click()
    page.locator("#practice").click()
    page.locator("#practice-visuals").click()
    assert page.locator("#kinetic-lab").is_visible()
    page.locator("#kl-effect").select_option("blackhole")
    page.locator("#kl-close").click()
    page.locator("#practice-exit").click()
    page.close()


def tutorial_match(browser,url):
    page=browser.new_page(viewport={"width":1280,"height":800},reduced_motion="reduce",has_touch=True)
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    try:
        page.goto(url)
        page.locator("#rules-reference").click()
        page.locator("#learn").click()
        page.locator("#training-start").click()
        page.locator("#tutorial-panel").wait_for(state="visible")
        assert not page.locator("#academy").is_visible()
        assert page.locator("#tutorial-milestones span").count()==7
        assert page.locator("#tutorial-panel").get_attribute("data-lesson")=="place"
        page.evaluate("""async()=>{
            const {game,view}=await import('./src/runtime.js');
            const {freeze,step}=await import('./src/game/loop.js');
            const {movePreview,commitEdit}=await import('./src/game/placement.js');
            const {shoot}=await import('./src/physics/motion.js');
            Object.assign(window,{game,view,freeze,step,movePreview,commitEdit,shoot});
            view.reduced=true;
        }""")
        assert page.evaluate("game.state.tutorial && game.state.practice && !game.state.progressTracking && !game.network")
        for w,h in [(390,844),(844,390),(1280,800)]:
            page.set_viewport_size({"width":w,"height":h})
            rect=page.locator("#tutorial-panel").bounding_box()
            assert rect and rect["x"]>=-1 and rect["y"]>=-1 and rect["x"]+rect["width"]<=w+1 and rect["y"]+rect["height"]<=h+1,(w,h,rect)
            assert page.locator("#game-canvas").bounding_box()["height"]>80,(w,h)
        page.evaluate("movePreview({x:240,y:300})")
        page.locator("#cw").click()
        page.wait_for_function("document.querySelector('#tutorial-instruction').textContent.includes('lock in')")
        page.locator("#apply-place").click()
        page.locator("#tutorial-next").wait_for(state="visible")
        assert page.evaluate("game.state.pens.some(p=>p.player===1) && game.paused")
        assert page.evaluate("(game.state.hudEvents||[]).some(e=>e.text==='Your turn · Round 1')")
        page.locator("#tutorial-next").click()
        page.locator("#move-pen").click()
        page.evaluate("movePreview({x:260,y:300})")
        page.locator("#apply-place").click()
        page.locator("#tutorial-next").wait_for(state="visible")
        assert page.evaluate("game.state.tutorialAction==='relocate'")
        page.locator("#tutorial-next").click()
        # Run the real fixed-step match engine synchronously in the browser
        # fixture; no authored outcomes or synthetic winner state.
        def shot(dx):
            return page.evaluate("""dx=>{
                const s=game.state,p=s.pens.find(q=>q.player===s.tutorialSeat);
                shoot(p,{x:p.x,y:p.y},dx,0);
                for(let i=0;i<4000&&!game.paused;i++){step();game.tutorialTick?.();}
                freeze();
                return {phase:s.phase,round:s.round,turn:s.turn,winner:s.winner?.player,penalty:s.tutorialPenalty,pens:s.pens.map(q=>({id:q.player,x:q.x,y:q.y,out:q.eliminated})),message:document.getElementById('tutorial-instruction').textContent,success:!document.getElementById('tutorial-next').hidden};
            }""",dx)
        safe=shot(-15)
        assert safe["success"],safe
        page.locator("#tutorial-next").click()
        penalty=shot(140)
        assert penalty["success"] and penalty["penalty"]==1,penalty
        page.locator("#tutorial-next").click()
        def target(seat):
            page.wait_for_function("game.state.phase==='select_target' && !view.playerCamera?.settling")
            point=page.evaluate("""async seat=>{
                const {screenPoint}=await import('./src/render/projection.js');
                const p=game.state.pens.find(p=>p.player===seat);
                const pos=screenPoint(view,p.x,p.y);
                const rect=document.querySelector('#game-canvas').getBoundingClientRect();
                return [rect.left+view.offsetX+pos.x,rect.top+view.offsetY+pos.y];
            }""",seat)
            page.touchscreen.tap(*point)
            page.locator("#tutorial-next").wait_for(state="visible")
        page.locator("#spell-panel button").filter(has_text="Silencer").tap()
        target(2)
        assert page.evaluate("game.state.pens[1].silence>0 && !game.state.pens[0].bank.length")
        page.locator("#tutorial-next").click()
        page.locator("#active-power-btn").tap()
        target(3)
        assert page.evaluate("game.state.pens[0].used && game.state.pens[2].sleepRounds>0")
        page.locator("#tutorial-next").click()
        win=shot(140)
        assert win["success"] and win["winner"]==1,win
        page.locator("#tutorial-next").click()
        assert page.locator("#training-library").is_visible()
        assert page.locator("#training-list button").count()==len(page.locator("#practice-power option").all())
        page.fill("#training-search","Freezer")
        page.click("#training-try")
        assert page.evaluate("game.state.pens[0].assignedPower==='freezer' && !game.state.progressTracking")
        page.click("#training-pass")
        page.click("#tutorial-retry")
        page.click("#tutorial-next")
        page.click("#training-pick")
        assert page.locator("#training-cost").is_visible()
        assert not page.evaluate("async()=>(await import('./src/ui/progression.js')).signaturePower()")
        page.click("#training-pick")
        assert page.input_value("#power-1")=="freezer"
        assert page.locator("#first-lesson").is_hidden()
        page.tap("#back-home")
        page.tap("#rules-reference")
        page.tap("#learn")
        page.tap("#training-lab")
        page.fill("#training-search","Phoenix")
        page.tap("#training-pick")
        assert page.input_value("#power-1")=="freezer"
        assert page.locator("#overlay-dice").is_visible()
        assert page.evaluate("!game.state.tutorial && !game.paused")
        assert not errors,errors
        print("Guided tutorial: real placement, relocation, flick, penalty, power, shared charge and victory.")
    finally:
        page.close()


def fixed_intro(browser,url):
    for ready in (True,False):
        page=browser.new_page(reduced_motion="no-preference",color_scheme="dark")
        try:
            page.route("**/src/main.js",lambda route:route.abort())
            page.goto(url,wait_until="domcontentloaded")
            page.wait_for_function("document.documentElement.dataset.introStarted==='true'")
            assert page.locator("#pf-boot").is_visible()
            assert page.locator("#pf-boot-particles").is_visible()
            if ready:
                page.evaluate("document.documentElement.dataset.appReady='true'; document.dispatchEvent(new Event('pf-app-ready'))")
                assert page.locator("#pf-boot").is_visible()
            page.wait_for_function("document.documentElement.dataset.introFinished==='true'")
            elapsed=int(page.locator("html").get_attribute("data-intro-elapsed"))
            assert 2200<=elapsed<3600,elapsed
            assert page.locator("#pf-boot").count()==0
            assert page.locator("#pf-startup-pending").is_visible()==(not ready)
            page.evaluate("document.documentElement.dataset.appReady='true';document.dispatchEvent(new Event('pf-app-ready'))")
            assert not page.locator("#pf-startup-pending").is_visible()
        finally:
            page.close()

def home_entrance(browser,url):
    # Exercise both startup orders, including a phone still waiting for modules.
    for mode in ("desktop","late","reduce","instant"):
        page=browser.new_page(viewport={"width":390,"height":844} if mode=="late" else {"width":1280,"height":800},
                              reduced_motion="reduce" if mode=="reduce" else "no-preference")
        try:
            if mode=="instant":
                page.add_init_script("localStorage.setItem('pf.kinetic.motion','instant')")
            page.add_init_script("""window.reveal={early:false,title:false,cards:false};
                function sample(){
                  const title=document.getElementById('wordmark'),first=document.getElementById('single'),last=document.getElementById('open-config');
                  if(title && first && last){
                    if(document.getElementById('pf-boot')){
                      if(title.style.clipPath || first.style.opacity)reveal.early=true;
                    }else{
                      if(title.style.clipPath && parseFloat(title.style.opacity)<1)reveal.title=true;
                      if(first.style.opacity && Number(first.style.opacity)>Number(last.style.opacity))reveal.cards=true;
                    }
                  }
                  requestAnimationFrame(sample);
                }
                requestAnimationFrame(sample);""")
            pending=[]
            if mode=="late":
                page.route("**/src/main.js",lambda route:pending.append(route))
            page.goto(url,wait_until="commit")
            page.wait_for_function("document.documentElement.dataset.introFinished==='true'")
            if mode=="late":
                assert page.locator("#pf-startup-pending").is_visible()
                assert "100%" in page.locator("#wordmark").evaluate("el=>getComputedStyle(el).clipPath")
                for route in pending:
                    route.continue_()
            page.wait_for_function("document.documentElement.dataset.appReady==='true'")
            animate=mode in ("desktop","late")
            if animate:
                page.wait_for_function("reveal.title && reveal.cards")
            page.wait_for_function("""!document.querySelector('#wordmark').style.clipPath &&
                !document.querySelector('#open-config').style.opacity""")
            assert page.evaluate("reveal")=={"early":False,"title":animate,"cards":animate},mode
            if mode=="desktop":
                page.click("#single")
                page.evaluate("reveal.title=false")
                page.click("#back-home")
                page.wait_for_selector("#wordmark")
                page.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))")
                assert not page.evaluate("reveal.title")
        finally:
            page.close()
    print("Menu entrance after splash, delayed startup, motion preferences and one-time reveal passed.")

def compact_footer(browser,url):
    page=browser.new_page(viewport={"width":1280,"height":800},reduced_motion="reduce")
    try:
        page.goto(url)
        assert page.locator(".home-masthead, .home-brandmark").count()==0
        assert page.locator("#home #learn").count()==0 and page.locator("#academy #learn").count()==1
        for w,h in [(1280,800),(844,390),(678,694),(390,844),(320,568)]:
            page.set_viewport_size({"width":w,"height":h})
            page.locator(".home-footer").scroll_into_view_if_needed()
            assert page.evaluate("""()=>{
                const f=document.querySelector('.home-footer'),r=f.getBoundingClientRect();
                const children=[...f.querySelectorAll('.home-footer-meta,#rules-reference,.home-footer-links a')];
                return f.scrollWidth<=f.clientWidth+1&&r.left>=-1&&r.right<=innerWidth+1&&children.every(el=>{
                    const b=el.getBoundingClientRect();return b.width>0&&b.height>0&&b.left>=r.left-1&&b.right<=r.right+1&&b.top>=r.top-1&&b.bottom<=r.bottom+1;
                });
            }"""),(w,h)
        # Both anchors and buttons must use only the clipped text rollover, not old underlines.
        for theme in ("dark","light"):
            page.evaluate("(theme)=>document.documentElement.dataset.theme=theme",theme)
            for link in page.locator(".home-footer-links :is(button,a)").all():
                link.hover()
                assert link.evaluate("""el=>{
                    const s=getComputedStyle(el),before=getComputedStyle(el,'::before'),after=getComputedStyle(el,'::after');
                    const roll=el.querySelector('.pf-roll'),track=el.querySelector('.pf-roll-track');
                    return s.textDecorationLine==='none'&&before.content==='none'&&after.content==='none'&&
                      roll&&track&&getComputedStyle(roll).overflow==='hidden'&&
                      Math.abs(new DOMMatrix(getComputedStyle(track).transform).m42+track.offsetHeight/2)<=1;
                }""")
                link.focus()
                assert link.evaluate("el=>getComputedStyle(el).textDecorationLine==='none'")
        page.locator("#rules-reference").click()
        page.locator("#academy").wait_for(state="visible")
        page.locator("#leave").click()
    finally:
        page.close()

def home_easter_eggs(browser, url):
    # Exercise timed gestures without spending real seconds waiting for each trigger.
    for suffix, backend in (("", "worker"), ("?lattice-worker=0", "main")):
        page=browser.new_page(viewport={"width":1280,"height":800},reduced_motion="no-preference")
        try:
            page.clock.install()
            page.goto(url+suffix)
            page.wait_for_function("!document.querySelector('#pf-boot') && Number(document.querySelector('#pf-home-lattice').dataset.dotCount)>0")
            page.wait_for_function("(backend)=>document.querySelector('#pf-home-lattice').dataset.latticeBackend===backend",arg=backend)
            home=page.locator("#home")
            # Use an explicitly empty point, not a menu button or illustration.
            point=page.evaluate("""()=>{const h=document.querySelector('#home');for(let y=10;y<innerHeight;y+=12)for(let x=10;x<innerWidth;x+=12){const el=document.elementFromPoint(x,y);if(el&&h.contains(el)&&!el.closest('.word,.home-art,.game-menu,.home-footer,button,a,input,select,textarea,[role=button],dialog'))return [x,y];}return null;}""")
            assert point is not None
            page.mouse.move(*point)
            page.mouse.down()
            page.clock.fast_forward(7100)
            assert home.get_attribute("data-pf-anomaly")=="orbit"
            page.mouse.up()
            assert home.get_attribute("data-pf-anomaly")=="shock"
            page.clock.fast_forward(1400)
            assert home.get_attribute("data-pf-anomaly") is None
            art=page.locator(".home-art")
            xy=art.evaluate("el=>{const r=el.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]}")
            for _ in range(9):
                page.mouse.click(*xy)
            assert home.get_attribute("data-pf-polarity") is None
            page.mouse.click(*xy)
            assert home.get_attribute("data-pf-polarity") is not None
            page.clock.fast_forward(1500)
            assert home.get_attribute("data-pf-polarity") is None
            page.mouse.move(*point)
            page.clock.fast_forward(10100)
            assert home.get_attribute("data-pf-frost") is not None
            page.mouse.move(point[0]+3,point[1]+3)
            assert home.get_attribute("data-pf-frost") is None
            page.evaluate("document.getElementById('account-entry').hidden=false")
            avatar=page.locator(".account-entry-avatar")
            avatar.hover()
            page.clock.fast_forward(10100)
            assert home.get_attribute("data-pf-avatar-melt") is not None
            page.mouse.move(*point)
            assert home.get_attribute("data-pf-avatar-melt") is None
            page.emulate_media(reduced_motion="reduce")
            page.wait_for_function("!document.querySelector('#home').hasAttribute('data-pf-season') && !document.querySelector('#home').hasAttribute('data-pf-frost') && !document.querySelector('#home').hasAttribute('data-pf-anomaly')")
            assert home.get_attribute("data-pf-anomaly") is None
            assert home.get_attribute("data-pf-frost") is None
            assert home.get_attribute("data-pf-season") is None
        finally:
            page.close()

def settings_workspace(browser, url):
    page=browser.new_page(viewport={"width":1280,"height":800},reduced_motion="reduce")
    try:
        page.goto(url)
        page.locator("#open-config").click()
        for w,h in [(1280,800),(844,390),(390,844),(320,568)]:
            page.set_viewport_size({"width":w,"height":h})
            assert page.locator("#settings").evaluate("""el=>{const r=el.getBoundingClientRect(), c=el.querySelector('.settings-content'), f=el.querySelector('.settings-footer'), done=el.querySelector('#btn-close-setup').getBoundingClientRect();return r.left>=-1&&r.top>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1&&c.clientHeight>30&&c.scrollWidth<=c.clientWidth+1&&done.bottom<=r.bottom+1&&f.getBoundingClientRect().top>=c.getBoundingClientRect().bottom-1}"""), (w,h)
            for section in ("appearance","graphics","motion","controls","sound"):
                page.locator('[data-section="settings-'+section+'"]').click()
                assert page.locator(".settings-group:visible").count()==1
                assert page.locator("#settings-"+section).is_visible()
                assert page.locator("#settings-content").evaluate("el=>el.scrollTop")<=1
                assert page.locator("#settings-content").evaluate("el=>el.scrollWidth<=el.clientWidth+1"), (w,h,section)
                # Verify actual text origins, not just dialog dimensions.
                assert page.locator("#settings-"+section).evaluate("""el=>{
                  const near=(a,b)=>Math.abs(a-b)<1.5;
                  const rect=e=>e.getBoundingClientRect();
                  const heading=el.querySelector('.settings-group-heading');
                  const h=heading.querySelector('h3'),p=heading.querySelector('p');
                  if(!near(rect(h).left,rect(p).left)||rect(p).top<rect(h).bottom-1)return false;
                  for(const row of el.querySelectorAll('.settings-row')){
                    const copy=row.querySelector('.settings-row-copy'),name=copy.querySelector('.settings-row-name'),desc=copy.querySelector('small');
                    if(!near(rect(name).left,rect(row).left)||!near(rect(copy).left,rect(row).left)||!near(rect(desc).left,rect(row).left)||rect(desc).top<rect(name).bottom-1||!['start','left'].includes(getComputedStyle(name).textAlign))return false;
                    const value=row.querySelector('output');
                    if(value&&(!near(rect(value).right,rect(row).right)||!near(rect(value).width,56)))return false;
                    const select=row.querySelector('select');
                    if(select&&innerWidth<=720&&!near(rect(select).left,rect(copy).left))return false;
                    if(select&&innerWidth>720&&!near(rect(select).right,rect(row).right))return false;
                    const slider=row.querySelector('input[type=range]');if(slider&&(!near(rect(slider).left,rect(row).left)||!near(rect(slider).right,rect(row).right)))return false;
                  }
                  return true;
                }"""), (w,h,section)
        page.locator('[data-section="settings-appearance"]').click()
        # Sample computed colours after switching all schemes in both modes.
        for mode in ('light','dark'):
            page.select_option('#theme',mode)
            accents=page.evaluate("""()=>{
              const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
              function luminance(color){
                ctx.fillStyle=color;ctx.fillRect(0,0,1,1);
                const linear=Array.from(ctx.getImageData(0,0,1,1).data).slice(0,3).map(x=>{
                  x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;
                });
                return linear.reduce((sum,x,i)=>sum+x*[.2126,.7152,.0722][i],0);
              }
              return Array.from(document.querySelectorAll('#palette input'),input=>{
                input.click();
                const root=document.documentElement,s=getComputedStyle(root);
                if(root.dataset.palette!==input.value || !input.checked)throw Error(input.value);
                const value=k=>s.getPropertyValue('--'+k).trim();
                for(const [ink,base] of [['text','page'],['secondary','surface'],['on-action','action'],['action','surface']]){
                  const a=luminance(value(ink)),b=luminance(value(base));
                  if((Math.max(a,b)+.05)/(Math.min(a,b)+.05)<4.5)throw Error(input.value+' '+ink+'/'+base);
                }
                return value('action');
              });
            }""")
            assert len(set(accents))==6
        page.locator('#palette-iris').click()
        page.locator("#theme").select_option("dark")
        assert page.locator("html").get_attribute("data-theme")=="dark"
        page.locator('[data-section="settings-graphics"]').click()
        page.locator("#camera-elevation").select_option("45")
        page.locator("#camera-reset").click()
        assert page.input_value("#camera-elevation")=="60"
        page.locator('[data-section="settings-motion"]').focus()
        page.keyboard.press("ArrowRight")
        assert page.locator('[data-section="settings-controls"]').get_attribute("aria-pressed")=="true"
        page.locator("#gain").fill("67")
        assert page.locator("#percent").inner_text()=="67%"
        page.locator("#btn-close-setup").click()
        assert not page.locator("#settings").is_visible()
        page.reload()
        assert page.input_value("#gain")=="67"
        assert page.locator("html").get_attribute("data-palette")=="iris"
        assert page.is_checked("#palette-iris")
        assert page.locator("html").get_attribute("data-theme")=="dark"
        page.locator("#open-config").click()
        assert page.locator("#settings-pen-preview").count()==0
        page.locator("#settings-close").click()
        assert not page.locator("#settings").is_visible()
        page.locator("#open-config").click()
        page.locator("#btn-close-setup").click()
    finally:
        page.close()

if __name__ == "__main__":
    root = Path(__file__).resolve().parents[1]
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=str(root))) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
        try:
            fixed_intro(browser, f"http://127.0.0.1:{server.server_port}/")
            home_entrance(browser, f"http://127.0.0.1:{server.server_port}/")
            compact_footer(browser, f"http://127.0.0.1:{server.server_port}/")
            footer_contrast(browser, f"http://127.0.0.1:{server.server_port}/")
            menu_stack_layout(browser, f"http://127.0.0.1:{server.server_port}/")
            menu_card_contrast(browser, f"http://127.0.0.1:{server.server_port}/")
            account_hover_contrast(browser, f"http://127.0.0.1:{server.server_port}/")
            home_motion(browser, f"http://127.0.0.1:{server.server_port}/")
            home_easter_eggs(browser, f"http://127.0.0.1:{server.server_port}/")
            menu_icon_input_polish(browser, f"http://127.0.0.1:{server.server_port}/")
            touch_lattice(browser, f"http://127.0.0.1:{server.server_port}/")
            v37_home_worker(browser, f"http://127.0.0.1:{server.server_port}/")
            worker_touch_and_fallback(browser, f"http://127.0.0.1:{server.server_port}/")
            batch2_setup_navigation(browser, f"http://127.0.0.1:{server.server_port}/")
            mode_hover_consistency(browser, f"http://127.0.0.1:{server.server_port}/")
            batch3_player_ui(browser, f"http://127.0.0.1:{server.server_port}/")
            unified_progression(browser, f"http://127.0.0.1:{server.server_port}/")
            settings_workspace(browser, f"http://127.0.0.1:{server.server_port}/")
            settings_switch_geometry(browser, f"http://127.0.0.1:{server.server_port}/")
            settings_switch_motion(browser, f"http://127.0.0.1:{server.server_port}/")
            expressive_ranges(browser, f"http://127.0.0.1:{server.server_port}/")
            final_batch_ui(browser, f"http://127.0.0.1:{server.server_port}/")
            kinetic_features(browser, f"http://127.0.0.1:{server.server_port}/")
            lazy_screens(browser, f"http://127.0.0.1:{server.server_port}/")
            tutorial_match(browser, f"http://127.0.0.1:{server.server_port}/")
            menu(browser, f"http://127.0.0.1:{server.server_port}/")
        finally:
            browser.close()
            server.shutdown()

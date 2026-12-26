"""Exercise every guide cue, touch targets and the standalone bundle."""
from check import *

def feedback(browser,url,bundle=False):
    page=browser.new_page(has_touch=True,viewport={'width':390,'height':844},color_scheme='dark')
    errors=[]
    page.on('pageerror',lambda e: errors.append(e.stack))
    page.set_default_timeout(60000)
    page.goto(url)
    icons=page.evaluate('''async()=>Promise.all([...document.querySelectorAll('link[rel~=icon],link[rel=apple-touch-icon]')].map(async el=>{
      const image=new Image();image.src=el.href;await image.decode();return [image.naturalWidth,image.naturalHeight,el.href.startsWith("data:")];
    }))''')
    assert icons==[[n,n,bundle] for n in (32,64,180)],icons
    assert not page.locator('#academy').is_visible()
    page.tap('#rules-reference')
    page.tap('#advance')
    page.tap('#advance')
    keys=page.locator('.ga-menu [data-key]').evaluate_all("bs=>bs.map(b=>b.dataset.key).filter(k=>k!=='random')")
    assert len(keys)==30
    for key in keys:
        page.tap('[data-key="'+key+'"]')
        page.tap('.testfx')
        if key=='sleeper' and os.getenv('PF_SCREENSHOTS'):
            page.wait_for_timeout(300)
            page.screenshot(path='/tmp/demo.png')
        if not bundle:
            page.wait_for_function("""async key=>{
              const {sfx}=await import('./src/audio.js');
              const buf=sfx.cache.get(key);
              return sfx.ctx.state==='running' && buf && buf.numberOfChannels===1 &&
                buf.sampleRate<=24000 && buf.duration>.7 && !sfx.failed;
            }""",arg=key)
    page.tap('#leave')
    if not bundle:
        assert page.evaluate('''async()=>{
          const {sfx}=await import('./src/audio.js');
          if(sfx.preview)return false;
          const sound=document.getElementById('effects-on');
          sound.click();
          if(!sfx.muted||sfx.output.gain.value!==0||sfx.playPower('anchor'))return false;
          sound.click();
          const voice=sfx.playPower('anchor');
          if(!voice||voice.source.buffer!==sfx.cache.get('anchor'))return false;
          const volume=sfx.volume;
          sfx.volume=0;
          const muted=!sfx.playPower('freezer');
          sfx.volume=volume;
          return muted && !sfx.failed;
        }''')
    if bundle:
        page.tap('#single')
        page.tap('[data-setup-step="pen"]')
        if page.locator('#power-1').is_enabled():
            page.tap('#power-1-picker')
            page.locator('#choice-search').fill('Freezer')
            page.locator('#choice-items button').filter(has_text='Freezer').first.click()
        page.tap('[data-setup-step="arena"]')
        page.tap('#btn-roll-dice')
        page.wait_for_selector('#apply-place',state='visible')
        assert not errors,errors
        page.close()
        return
    assert page.evaluate("""async()=>{
        const {PEN_TYPES}=await import('./src/data/pens.js');
        const {model}=await import('./src/render/models.js');
        const {flourish}=await import('./src/render/mythic.js');
        const canvas=document.createElement('canvas');
        canvas.width=420;canvas.height=180;
        const c=canvas.getContext('2d'), frames=new Set();
        c.setTransform(2,0,0,2,210,90);
        for(const spec of Object.values(PEN_TYPES)){
            for(const tier of ['standard','epic','mythic']){
                c.clearRect(-105,-45,210,90);
                model({spec,tier},145,10,c);
                frames.add(canvas.toDataURL());
            }
            for(const win of [false,true]){
                c.clearRect(-105,-45,210,90);
                flourish(c,spec.index,.44,win);
                frames.add(canvas.toDataURL());
            }
        }
        return frames.size===80;
    }""")
    page.evaluate("""async()=>{
        const {game,view,config}=await import('./src/runtime.js');
        const {startPlacement}=await import('./src/game/placement.js');
        const {startNewMatch,beginTurn}=await import('./src/game/match.js');
        const {createPen}=await import('./src/game/roster.js');
        const {render}=await import('./src/render/scene.js');
        Object.assign(window,{game,view,config});
        config.humanCount=6;
        window.silenceTest=(key='silencer')=>{
         startNewMatch();startPlacement(1);
         const s=game.state;
         s.order=[1,2,3,4,5,6];Object.assign(s,{turn:1,phase:'aim',edit:null,round:2,remaining:new Set(s.order),hand:{1:key,2:'freezer',3:'timeturner',4:'shield',5:'melter',6:'sleeper'}});
         s.pens=s.order.map((id,i)=>createPen(id,180+310*(i%3),160+300*Math.floor(i/3),0));
         if(key==='telesoul')s.pens[1].x=383;
         beginTurn();render();
        };silenceTest();
    }""")
    def wait_cast():
        # The game commits the power at the end of its cinematic.
        page.wait_for_function("!game.state.cinematic && game.state.phase!=='power_cinematic'")
    def target(i):
        # Read target coordinates after the camera has reached the full desk.
        page.wait_for_function("game.state.phase==='select_target' && !view.playerCamera?.settling && Math.abs(view.scale-view.cameraLayout.frame.scale)<1e-5")
        x,y=page.evaluate("""async i=>{
            const {screenPoint}=await import('./src/render/projection.js');
            const p=game.state.pens[i],b=document.getElementById('game-canvas').getBoundingClientRect();
            const point=screenPoint(view,p.x,p.y);
            return [b.left+view.offsetX+point.x,b.top+view.offsetY+point.y];
        }""",i)
        page.touchscreen.tap(x,y)
    page.tap('#active-power-btn')
    board=page.locator('#game-canvas')
    for idx in [1,2,3,4,5,1]:
        board.press('n')
        assert page.evaluate('i=>game.keyboard.x===game.state.pens[i].x && game.keyboard.y===game.state.pens[i].y',idx),idx
    board.press('Escape')
    for single in [True,False]:
        page.evaluate('silenceTest()')
        page.tap('#active-power-btn')
        target(1)
        page.wait_for_selector('#cast-one',state='visible')
        if os.getenv('PF_SCREENSHOTS'):
            page.wait_for_timeout(220)
            page.screenshot(path='/tmp/pick.png')
        if single:
            page.tap('#cast-one')
        else:
            target(2)
        wait_cast()
        assert page.evaluate('game.state.pens.map(q=>q.silence)')==[0,2,0 if single else 2,0,0,0]
        assert page.is_hidden('#cast-one')
        page.wait_for_timeout(310)
        if os.getenv('PF_SCREENSHOTS'):
            page.screenshot(path='/tmp/muted.png')
    page.evaluate("silenceTest('infinity')")
    page.tap('#active-power-btn')
    wait_cast()
    assert page.locator('#flick-mode').inner_text()=='Hold position' and page.is_hidden('#gain')
    page.tap('#move-pen')
    page.tap('#undo-place')
    page.tap('#flick-mode')
    assert page.evaluate('game.state.turn===2 && !!game.state.pens[0].infinity')
    page.evaluate("silenceTest('puppet')")
    page.tap('#active-power-btn')
    target(1)
    wait_cast()
    page.evaluate("""async()=>{
        const {finishTurn}=await import('./src/game/match.js');
        const {shoot}=await import('./src/physics/motion.js');
        finishTurn();
        const q=game.state.pens[1];
        shoot(q,q,95,0);
    }""")
    assert page.evaluate("game.state.phase==='redirect'")
    page.wait_for_timeout(250)
    page.locator('#bend').press('End')
    assert page.evaluate('game.state.redirect.angle===45')
    if os.getenv('PF_SCREENSHOTS'):
        page.screenshot(path='/tmp/redirect.png')
    page.tap('#release-strings')
    assert page.evaluate("!game.state.redirect && !game.state.pens[1].strings")
    page.evaluate("silenceTest('blackhole')")
    page.tap('#active-power-btn')
    assert page.evaluate("game.state.phase==='gravity_pick'")
    board.press('Enter')
    wait_cast()
    assert page.evaluate("game.state.pens[0].used")
    page.evaluate("silenceTest('telesoul')")
    page.tap('#active-power-btn')
    target(1)
    page.tap('#bind-soul')
    wait_cast()
    assert page.evaluate("game.state.pens[0].host===2&&game.state.turn===2")
    assert page.evaluate("""async keys=>{
        const {cutIn,sceneMs,scenes}=await import('./src/render/cinematic.js');
        const {outlineField}=await import('./src/render/effects.js');
        const probe=document.createElement('canvas').getContext('2d');
        for(const radius of [50,100,180]){
          outlineField(probe,{left:{x:50,y:50},right:{x:110,y:130},radius});
          for(let x=-130;x<310;x+=4)for(let y=-130;y<320;y+=7){
            const distance=Math.min(Math.hypot(x-50,y-50),Math.hypot(x-110,y-130));
            if(Math.abs(distance-radius)>.3 && probe.isPointInPath(x,y)!==(distance<radius))return false;
          }
        }
        if(!keys.every(k=>typeof scenes[k]==="function")||new Set(keys.map(k=>scenes[k])).size!==keys.length)return false;
        const {glyphs,iconHTML}=await import('./src/ui/icons.js');
        if(new Set(keys.map(k=>glyphs[k]?.[1])).size!==keys.length||!keys.every(k=>iconHTML(k).includes('<svg')))return false;
        const canvas=document.createElement('canvas');
        canvas.width=480;canvas.height=260;
        const c=canvas.getContext('2d'),blank=canvas.toDataURL(),frames=new Set();
        for(const key of keys){
            for(const lean of [true,false]){
              for(const t of [.03,.19,.42,.65,.86,.98]){
                c.setTransform(1.2,0,0,.8,5,10);
                const before=c.getTransform().toString();
                cutIn(c,key,t*sceneMs,390,570,lean,false,false,true);
                if(c.getTransform().toString()!==before||c.globalAlpha!==1)return false;
              }
            }
            c.resetTransform(); c.clearRect(0,0,480,260);
            // Compare only illustrations. Different captions must not be enough to pass.
            cutIn(c,key,390,480,260,true,undefined,true);
            const first=canvas.toDataURL();
            frames.add(first);
            c.clearRect(0,0,480,260);
            cutIn(c,key,990,480,260,true,undefined,true);
            if(canvas.toDataURL()===first)return false;
            c.clearRect(0,0,480,260);
            cutIn(c,key,sceneMs+1,480,260);
            if(canvas.toDataURL()!==blank)return false;
        }
        // Captured casts carry an explicit count, including zero. Only a preview
        // with no resolved outcome should default to a fully charged glove.
        for(const lean of [false,true]){
            const glove=count=>{
                c.clearRect(0,0,480,260);
                cutIn(c,'ringstealer',sceneMs*.71,480,260,lean,count);
                return canvas.toDataURL();
            };
            if(new Set([0,1,2,3,4,5,6,7].map(glove)).size!==8||glove()!==glove(6))return false;
        }
        c.clearRect(0,0,480,260);
        cutIn(c,'pandora',sceneMs*.65,480,260,false,'cataclysm');
        const cataclysm=canvas.toDataURL();
        c.clearRect(0,0,480,260);
        cutIn(c,'pandora',sceneMs*.65,480,260,false);
        if (cataclysm===blank || cataclysm===canvas.toDataURL()) return false;
        c.clearRect(0,0,480,260);
        cutIn(c,'roulette',1100,480,260,false,true);
        const heads=canvas.toDataURL();
        c.clearRect(0,0,480,260);
        cutIn(c,'roulette',1100,480,260,false,false);
        return !frames.has(blank)&&frames.size===keys.length&&heads!==canvas.toDataURL();
    }""",keys)
    page.evaluate("""async()=>{
        const {result}=await import('./src/game/match.js');
        silenceTest();
        game.state.pens.slice(1).forEach(p=>{p.eliminated=true;p.fallProgress=1});
        result();
    }""")
    page.wait_for_selector('#overlay-result.victory .champion-emblem')
    assert page.locator('.victory-cup,.victory-wings').count()==0
    assert page.locator('#overlay-result').evaluate("el=>getComputedStyle(el,'::before').content==='none' && getComputedStyle(el,'::after').content==='none' && getComputedStyle(el).backgroundColor==='rgb(16, 17, 16)'")
    page.wait_for_selector('#victory-pen:visible')
    page.wait_for_timeout(1800)
    assert page.locator('#result-summary>div').count()>=2
    assert page.locator('#result-badge').inner_text().lower()=='victory'
    assert page.locator('.pf-reward-item .pf-symbol').count()>0
    assert page.locator('#result-title').evaluate("el=>getComputedStyle(el).color==='rgb(240, 242, 237)'")
    assert page.locator('#result-summary>div').first.evaluate("el=>getComputedStyle(el).borderRadius==='0px'")
    reward=page.locator('#result-progression')
    if reward.is_visible() and reward.get_attribute('data-reward-text'):
        assert reward.inner_text().startswith(reward.get_attribute('data-reward-text'))
    for w,h in [(390,844),(844,390),(575,505),(1440,900),(360,800),(932,430),(768,1024)]:
        page.set_viewport_size(dict(width=w,height=h))
        pen=page.locator('#victory-pen').bounding_box()
        assert pen and pen['width']>=130 and pen['height']>20,(w,h,'winning pen',pen)
        assert page.locator('#result-title').is_visible()
        for name in ['btn-replay','btn-play-again','btn-open-setup-from-result','btn-result-details']:
            rect=page.locator('#'+name).bounding_box()
            assert rect and 0<=rect['x']<=w-rect['width'] and 0<=rect['y']<=h-rect['height'],(w,h,name,rect)
            assert rect['height']>=44,(w,h,name,'touch target',rect)
        # Catch a phantom grid track or clipped action even if the overall
        # viewport assertion happens to pass while the arena is smaller.
        panel=page.locator('#result-panel').bounding_box()
        actions=page.locator('#result-panel>div:last-child').bounding_box()
        assert panel and actions and actions['y']+actions['height']<=panel['y']+panel['height']+1,(w,h,panel,actions)
    page.locator('#btn-result-details').click()
    assert page.locator('#result-details-dialog').is_visible()
    assert 'Final standings' in page.locator('#result-details-content').inner_text()
    assert 'Elimination order' in page.locator('#result-details-content').inner_text()
    assert 'First Crown' in page.locator('#result-details-content').inner_text()
    page.locator('#result-details-close').click()
    assert not page.locator('#result-details-dialog').is_visible()
    assert not errors,errors
    page.close()

if __name__=='__main__':
    root=Path(__file__).resolve().parents[1]
    with ThreadingHTTPServer(('127.0.0.1',0),partial(QuietHandler,directory=str(root))) as server,sync_playwright() as pw:
        Thread(target=server.serve_forever,daemon=True).start()
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'))
        try:
            feedback(browser,f'http://127.0.0.1:{server.server_port}/')
            feedback(browser,(root/'release/Pentemon-Afterglow.html').as_uri(),True)
            print('All 30 power previews, Web Audio, single and double touch selection and offline build passed.')
        finally:
            browser.close()
            server.shutdown()

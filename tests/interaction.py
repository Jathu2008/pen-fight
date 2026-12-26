from check import *
def interact(browser,url):
    page=browser.new_page(has_touch=True, viewport={'width':390,'height':844},color_scheme='dark')
    errors=[]
    page.on('pageerror',lambda e:errors.append(e.stack))
    page.set_default_timeout(60000)
    # This legacy suite asserts full-table framing; focus has its own test below.
    page.add_init_script("localStorage.setItem('pf.cameraMode','overview')")
    page.goto(url)
    page.wait_for_function("!document.querySelector('#pf-boot')")
    page.wait_for_timeout(550)
    assert page.evaluate("""async()=>{
        const {PEN_TYPES}=await import('./src/data/pens.js');
        const {drawPenMesh}=await import('./src/render/pen-mesh-renderer.js');
        const canvas=document.createElement('canvas');
        canvas.width=320;canvas.height=120;
        const c=canvas.getContext('2d');
        function frame(p, options){
            c.clearRect(0,0,320,120);c.save();c.translate(160,60);c.scale(1.8,1.8);
            drawPenMesh(c,p,{...options,gpu:false});c.restore();
            return canvas.toDataURL();
        }
        const blank=canvas.toDataURL();
        for (const low of [false,true]){
            const seen=new Set();
            for(const spec of Object.values(PEN_TYPES)) for(const tier of ['standard','epic','mythic'])
                for(const capless of [false,true]){
                    const p={spec,tier,capless}, pose={yaw:-0.3,low};
                    const image=frame(p,pose);
                    if(image===blank||seen.has(image)||image===frame(p,{...pose,roll:1.35})||
                        image===frame(p,{...pose,pitch:0.4,nx:1,ny:0,pivotX:25}))return false;
                    seen.add(image);
                }
        }
        return true;
    }""")
    # Explicit WebGL path: verify every model/edition/state renders actual pixels.
    assert page.evaluate("""async()=>{
        const {PEN_TYPES}=await import('./src/data/pens.js');
        const {drawPenMesh}=await import('./src/render/pen-mesh-renderer.js');
        const {gpuPenStats}=await import('./src/render/webgl-pen.js');
        const canvas=document.createElement('canvas');canvas.width=320;canvas.height=120;
        const c=canvas.getContext('2d'),blank=canvas.toDataURL();
        const before=gpuPenStats().draws;
        for(const spec of Object.values(PEN_TYPES))for(const tier of ['standard','epic','mythic'])for(const capless of [false,true]){
            const p={spec,tier,capless};
            c.clearRect(0,0,320,120);c.save();c.translate(160,60);c.scale(1.8,1.8);
            drawPenMesh(c,p,{yaw:.3,roll:.4,gpu:true,low:true});c.restore();
            if(canvas.toDataURL()===blank)return false;
        }
        const stats=gpuPenStats();
        return stats.available&&stats.draws-before===96&&stats.buffers<=48&&stats.bytes<=stats.budget;
    }""")
    # Transmission must react to the real backdrop rather than just a tint.
    assert page.evaluate("""async()=>{
        const {PEN_TYPES}=await import('./src/data/pens.js');
        const {drawPenMesh}=await import('./src/render/pen-mesh-renderer.js');
        const {gpuPenStats}=await import('./src/render/webgl-pen.js');
        const c=document.createElement('canvas');c.width=320;c.height=120;
        const ctx=c.getContext('2d'),p={spec:PEN_TYPES.spectre,tier:'mythic',capless:true};
        const before=gpuPenStats().refractions;
        const render=()=>{ctx.save();ctx.translate(160,60);ctx.scale(1.8,1.8);drawPenMesh(ctx,p,{gpu:true,yaw:0});ctx.restore()};
        render();const a=ctx.getImageData(0,0,320,120).data;
        let partial=0;for(let i=3;i<a.length;i+=4)if(a[i]>0&&a[i]<250)partial++;
        ctx.clearRect(0,0,320,120);ctx.fillStyle='#f00';ctx.fillRect(0,0,160,120);ctx.fillStyle='#00f';ctx.fillRect(160,0,160,120);render();
        const b=ctx.getImageData(0,0,320,120).data;
        ctx.clearRect(0,0,320,120);ctx.fillStyle='#00f';ctx.fillRect(0,0,160,120);ctx.fillStyle='#f00';ctx.fillRect(160,0,160,120);render();
        const d=ctx.getImageData(0,0,320,120).data;
        let changed=0;for(let i=0;i<a.length;i+=4)if(a[i+3]>20&&a[i+3]<245&&Math.abs(b[i]-d[i])>15)changed++;
        return gpuPenStats().refractions-before===3&&partial>10&&changed>10;
    }""")
    # Render every registered power in both environmental backends.
    assert page.evaluate("""async()=>{
        const {POWER_KEYS}=await import('./src/data/powers.js');
        const {paintScenery}=await import('./src/render/arena-scenery.js');
        const {gpuSceneryStats}=await import('./src/render/webgl-scenery.js');
        const canvas=document.createElement('canvas');canvas.width=160;canvas.height=100;
        const c=canvas.getContext('2d'),blank=canvas.toDataURL();
        const before=gpuSceneryStats().draws;
        for(const gpu of [false,true]){
          const seen=new Set();
          for(const key of [...POWER_KEYS,'cataclysm','block','return']){
            c.clearRect(0,0,160,100);
            paintScenery(c,160,100,{key,x:70,y:45},.43,{gpu,low:true});
            const result=canvas.toDataURL();
            if(result===blank||seen.has(result))return false;seen.add(result);
          }
        }
        const stats=gpuSceneryStats();
        return stats.available&&stats.draws-before===33&&stats.pixels<=256*256;
    }""")
    # Every power has a visible world-anchored GPU reveal, independent of old illustrations.
    assert page.evaluate("""async()=>{
        const {POWER_KEYS}=await import('./src/data/powers.js');
        const {paintManifest}=await import('./src/render/power-manifest.js');
        const {gpuSceneryStats}=await import('./src/render/webgl-scenery.js');
        const cv=document.createElement('canvas');cv.width=320;cv.height=200;
        const c=cv.getContext('2d'),blank=cv.toDataURL(),before=gpuSceneryStats().manifests;
        const v={DESK_W:320,DESK_H:200,renderer:'25d',tilt:Math.SQRT1_2,vertical:false,economy:true};
        for(const key of [...POWER_KEYS,'cataclysm','block','return']){
            c.clearRect(0,0,320,200);paintManifest(c,{key,x:160,y:120},.5,v);
            if(cv.toDataURL()===blank)return false;
        }
        return gpuSceneryStats().manifests-before===33;
    }""")
    # All original illustrations use the shared GPU compositor, full scene bounds.
    assert page.evaluate("""async()=>{
        const {POWER_KEYS}=await import('./src/data/powers.js');
        const {paintAnimePanel,animePanelLayout}=await import('./src/render/anime-panel.js');
        const {gpuSceneryStats}=await import('./src/render/webgl-scenery.js');
        const cv=document.createElement('canvas');cv.width=390;cv.height=600;
        const c=cv.getContext('2d'),blank=cv.toDataURL();
        const v={DESK_W:360,DESK_H:480,renderer:'25d',tilt:Math.SQRT1_2,vertical:false,economy:true,pixelRatio:1,scale:1,offsetX:15,offsetY:35,sceneWidth:390,sceneHeight:500};
        const e={key:'freezer',x:180,y:240},before=gpuSceneryStats().animeDraws;
        const box=animePanelLayout(v,390,600);
        if(box.w!==390||box.h!==500)return false;
        for(const key of POWER_KEYS){
            c.clearRect(0,0,390,600);
            if(!paintAnimePanel(c,{...e,key},.5,v)||cv.toDataURL()===blank||c.getImageData(195,250,1,1).data[3]!==255)return false;
        }
        if(gpuSceneryStats().animeDraws-before!==30)return false;
        c.clearRect(0,0,390,600);
        if(paintAnimePanel(c,e,.5,{...v,reduced:true})||cv.toDataURL()!==blank)return false;
        if(!paintAnimePanel(c,e,.5,{...v,renderer:'2d'})||cv.toDataURL()===blank)return false;
        if(c.getImageData(195,250,1,1).data[3]!==255)return false;
        return gpuSceneryStats().animeDraws-before===30;
    }""")
    # Direct arena GPU rendering bypasses per-pen Canvas compositing.
    assert page.evaluate("""async()=>{
        const {game,view,config}=await import('./src/runtime.js');
        const {startNewMatch}=await import('./src/game/match.js');
        const {createPen}=await import('./src/game/roster.js');
        const {render}=await import('./src/render/scene.js');
        const {resizeCanvas}=await import('./src/render/viewport.js');
        const {freeze}=await import('./src/game/loop.js');
        const {gpuSceneStats}=await import('./src/render/gpu-scene.js');
        const {gpuPenStats}=await import('./src/render/webgl-pen.js');
        const saved={...config};
        config.seatCount=4;config.humanCount=1;startNewMatch();freeze();
        game.state.phase='moving';game.state.pens=Array.from({length:4},(_,i)=>createPen(i+1,130+i*100,140+i*50,i*.3));
        game.state.casts=[];view.renderer='25d';resizeCanvas();freeze();
        const before=gpuSceneStats(),legacy=gpuPenStats().draws;
        render();const after=gpuSceneStats();
        const surface=document.getElementById('gpu-arena');
        const ok=surface?.style.display==='block'&&after.frames>before.frames&&after.penDraws-before.penDraws===4&&after.shadowDraws-before.shadowDraws===4&&after.litFrames>before.litFrames&&gpuPenStats().draws===legacy&&after.bytes<=16*1024*1024;
        const originalClock=game.clock;game.state.casts=[{key:'freezer',x:300,y:300,start:originalClock-600,duration:2100}];
        render();const powerLit=gpuSceneStats().activeLights===1;
        game.state.casts=[];
        const beforeImpact=gpuSceneStats().impactDraws;
        game.state.particles=[{x:300,y:300,size:5,angle:.5,life:.8,color:'#ffcc88',vx:0,vy:0,decay:.05}];
        render();const impactOk=gpuSceneStats().impactDraws-beforeImpact===1;game.state.particles=[];
        const originalElevation=view.elevation;
        let cameras=true;for(const angle of [35,60,90]){view.elevation=angle;resizeCanvas();freeze();render();cameras&&=Math.abs(view.tilt-Math.sin(angle*Math.PI/180))<1e-9;}
        view.elevation=originalElevation;resizeCanvas();freeze();
        // All thirty original illustrations, plus public outcome variants,
        // must take the native arena path without a Canvas anime upload.
        const {POWER_KEYS}=await import('./src/data/powers.js');
        const {beginGpuScene,finishGpuScene}=await import('./src/render/gpu-scene.js');
        const {paintAnimePanel}=await import('./src/render/anime-panel.js');
        const {prepareDesk}=await import('./src/render/desk.js');
        prepareDesk();const ctx=view.ctx,animeBefore=gpuSceneStats();
        let nativeOk=true;
        for(const event of [...POWER_KEYS.map(key=>({key})),{key:'pandora',stolen:'cataclysm'},{key:'roulette',stolen:false},{key:'ringstealer',heads:0}]){
            ctx.save();ctx.setTransform(view.pixelRatio,0,0,view.pixelRatio,0,0);
            if(!beginGpuScene(ctx,view)){ctx.restore();nativeOk=false;break;}
            const old=gpuSceneStats();
            paintAnimePanel(ctx,{...event,x:100,y:100},.53,view);
            const now=gpuSceneStats();
            nativeOk&&=now.nativeAnimeDraws-old.nativeAnimeDraws===1&&now.uploads===old.uploads;
            finishGpuScene();ctx.restore();
        }
        nativeOk&&=gpuSceneStats().nativeAnimeDraws-animeBefore.nativeAnimeDraws===33;
        view.renderer='2d';render();const fallback=surface?.style.display==='none';
        view.renderer='25d';Object.assign(config,saved);startNewMatch();resizeCanvas();
        return ok&&powerLit&&impactOk&&cameras&&nativeOk&&fallback;
    }""")
    def snap(name):
        if os.getenv('PF_SCREENSHOTS'):
            page.screenshot(path='/tmp/'+name+'.png')
    page.tap('#rules-reference')
    snap('guide')
    page.tap('#leave')
    page.wait_for_timeout(520)
    snap('lobby')
    page.tap('#open-config')
    page.wait_for_timeout(520)
    snap('setup')
    assert page.evaluate('document.documentElement.dataset.theme')=='dark'
    assert page.input_value('#renderer') == '25d'
    assert page.input_value('#cinematics') == 'hybrid'
    page.select_option('#cinematics','arena')
    page.select_option('#renderer','25d-cpu')
    assert page.input_value('#renderer') == '25d-cpu'
    page.select_option('#renderer','2d')
    page.select_option('#theme','light')
    page.reload()
    assert page.evaluate('document.documentElement.dataset.theme')=='light'
    assert page.input_value('#renderer') == '2d'
    assert page.input_value('#cinematics') == 'arena'
    page.evaluate("""()=>{const e=document.getElementById('cinematics');e.value='hybrid';e.dispatchEvent(new Event('change'))}""")
    page.evaluate("""async()=>{
    const {game,view,config}=await import('./src/runtime.js');
    const {startPlacement}=await import('./src/game/placement.js');
    const {startNewMatch}=await import('./src/game/match.js');
    const {step}=await import('./src/game/loop.js');
    const {snapshot}=await import('./src/ai/strategy.js');
    Object.assign(window,{game,view,config,startPlacement,startNewMatch,step,snapshot});
    document.getElementById('academy').close();
    const theme=document.getElementById('theme');theme.value='system';theme.dispatchEvent(new Event('change'));
    config.humanCount=1;view.economy=true;startNewMatch();startPlacement(1)
    }""")
    assert page.evaluate("""async()=>{
      let saved;
      await PenFightPreferences.connect({read:async()=>({theme:'dark'}),write:async p=>{saved=p.theme}});
      const el=document.getElementById('theme');
      if(el.value!=='dark')return false;
      el.value='system';el.dispatchEvent(new Event('change'));await new Promise(resolve=>setTimeout(resolve,5));
      await PenFightPreferences.connect(null);
      return saved==='system'
    }""")
    page.wait_for_timeout(350)
    snap('edit')
    page.select_option('#snap',label='15°')
    page.tap('#cw')
    assert int(page.input_value('#angle-value'))%15==0
    start=page.evaluate('[game.state.edit.degrees,game.state.edit.pt]')
    cdp=page.context.new_cdp_session(page)
    def touch(kind,pts):
        cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[{'x':x,'y':y,'id':i+1} for i,(x,y) in enumerate(pts)]})
    touch('touchStart',[(120,320),(200,320)])
    touch('touchMove',[(120,320),(120,400)])
    touch('touchEnd',[])
    end=page.evaluate('[game.state.edit.degrees,game.state.edit.pt]')
    assert (end[0]-start[0])%360==90 and start[1]==end[1],(start,end)
    page.select_option('#snap','0')
    box=page.locator('#cw').bounding_box()
    page.mouse.move(box['x']+12,box['y']+12)
    hold_start=page.evaluate('game.state.edit.degrees')
    page.mouse.down()
    try:
        page.wait_for_function('(game.state.edit.degrees-'+str(hold_start)+'+360)%360>15',timeout=5000)
    finally:
        page.mouse.up()
    page.tap('#apply-place')
    page.wait_for_selector('#flick-mode',state='visible')
    page.wait_for_timeout(450)
    snap('aim')
    # Real move-mode handlers: switch and immediately cancel, including a rapid reversal.
    assert page.evaluate("""()=>{
        const dock=document.getElementById('power-dock');
        const before=game.state.turn;
        document.getElementById('move-pen').click();
        if(game.state.phase!=='relocate'||!game.state.edit||document.getElementById('edit-box').hidden)return false;
        const enter=document.getElementById('edit-box').getAnimations().some(a=>a.playState==='running');
        document.getElementById('undo-place').click();
        const back=document.getElementById('move-mode').getAnimations().some(a=>a.playState==='running');
        return enter&&back&&game.state.phase==='aim'&&!game.state.edit&&game.state.turn===before&&!document.getElementById('move-mode').hidden;
    }""")
    page.wait_for_timeout(300)
    # The active intro uses the foreground canvas and does not create an escape window.
    assert page.evaluate("""async()=>{
        const {render}=await import('./src/render/scene.js');
        const s=game.state,before={phase:s.phase,cinematic:s.cinematic};
        try{
            s.phase='power_cinematic';s.cinematic={key:'melter',player:s.turn,start:game.clock-700};
            render();
            return !s.melter&&!document.getElementById('reaction-cinematic');
        }finally{Object.assign(s,before);render();}
    }""")
    board=page.locator('#game-canvas')
    board.press('Enter')
    for _ in range(3):
        board.press('Shift+ArrowRight')
    board.press('Escape')
    assert page.evaluate('!game.state.drag.active && !game.keyboard'), 'Cancelled aim left a stale cursor'
    board.press('Enter')
    assert page.evaluate("game.state.drag.id==='keys'"), 'Keyboard aim did not resume on the active pen'
    board.press('Escape')
    assert page.evaluate("""()=>{const m=document.querySelector('#material'),r=m.getBoundingClientRect(),face=m.querySelector('canvas').getBoundingClientRect(),c=document.querySelector('#game-canvas').getBoundingClientRect();return Math.abs(r.height-(view.vertical?view.DESK_W:view.DESK_H)*view.scale)<1 && Math.abs(r.width-(view.vertical?view.DESK_H:view.DESK_W)*view.scale)<1 && Math.abs(r.left-c.left-view.offsetX)<1 && Math.abs(r.top-c.top-view.offsetY)<1 && Math.abs(face.left-r.left)<1 && Math.abs(face.top-r.top)<1 && Math.abs(face.width-r.width)<1 && Math.abs(face.height-r.height)<1}""")
    # A locked Melter badge is not a live lava reaction. Exercise both paths deterministically.
    page.evaluate("""()=>{
        const state=game.state,p=state.pens.find(q=>q.player===2);
        const before={assignedPower:p.assignedPower,powersLocked:p.powersLocked,melter:state.melter};
        const chip=document.querySelector('#roster-bar [data-player="2"]'),dialog=document.getElementById('inspect');
        const read=()=>document.getElementById('readout').textContent;
        try{
            p.assignedPower='melter';p.powersLocked=true;state.melter=null;
            chip.click();
            if(!read().includes('Powers and traits locked until round 2'))throw Error('Missing locked Melter status');
            dialog.close();
            p.powersLocked=false;state.melter={targets:[{player:p.player}],end:game.clock+2500};
            chip.click();
            if(!read().includes('Lava · 2.5 s'))throw Error('Missing active lava countdown');
        }finally{
            if(dialog.open)dialog.close();
            p.assignedPower=before.assignedPower;p.powersLocked=before.powersLocked;state.melter=before.melter;
        }
    }""")
    page.tap('#roster-bar [data-player="2"]')
    assert page.locator('#inspect').is_visible()
    snap('inspect')
    page.tap('#inspect button')
    x,y=page.evaluate("""()=>{const g=document.getElementById('gain');g.value=20;g.dispatchEvent(new Event('input'));const p=game.state.pens[0],rect=document.getElementById('game-canvas').getBoundingClientRect();return [rect.x+view.offsetX+view.scale*(view.vertical?view.DESK_H-p.y:p.x),rect.y+view.offsetY+view.scale*(view.vertical?p.x:p.y)]}""")
    before=page.evaluate('[game.state.turn,game.state.revision,game.state.round,game.state.pens[0].x,game.state.pens[0].y]')
    for method in ['return','second','tap']:
        touch('touchStart',[(x,y)])
        assert page.inner_text('#touch-aim')=='Release to cancel'
        if method!='tap':
            touch('touchMove',[(x+76,y)])
            page.wait_for_function('game.state.drag.cancel===false')
            if method=='return':
                touch('touchMove',[(x+15,y+19)])
                page.wait_for_function('game.state.drag.cancel===true')
                snap('safe')
                touch('touchMove',[(x+31,y)])
                assert page.inner_text('#touch-aim')=='Release to cancel'
            else:
                touch('touchStart',[(x+76,y),(x-56,y+35)])
                assert not page.evaluate('game.state.drag.active')
        touch('touchEnd',[])
        assert page.is_hidden('#touch-aim')
        assert page.evaluate("game.state.phase==='aim' && !game.state.drag.active")
        assert before==page.evaluate('[game.state.turn,game.state.revision,game.state.round,game.state.pens[0].x,game.state.pens[0].y]')
    for mouse in [False,True]:
        if mouse:
            page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+45,y)
        else:
            touch('touchStart',[(x,y)]);touch('touchMove',[(x+45,y)])
        assert abs(page.evaluate('Math.hypot(game.state.drag.currX-game.state.drag.grabWorldX,game.state.drag.currY-game.state.drag.grabWorldY)*view.scale')-(9 if mouse else 3.4))<.4
        if mouse:page.mouse.up()
        else:touch('touchCancel',[])
    page.evaluate('config.humanCount=1;startNewMatch();startPlacement(1)')
    page.tap('#apply-place')
    page.wait_for_function("game.state.phase==='aim' && !game.state.edit && !game.state.drag.active")
    page.wait_for_timeout(350)
    x,y=page.evaluate('''async()=>{const {screenPoint}=await import('./src/render/projection.js');const p=game.state.pens[0],r=document.getElementById('game-canvas').getBoundingClientRect(),q=screenPoint(view,p.x,p.y);return [r.x+view.offsetX+q.x,r.y+view.offsetY+q.y]}''')
    direction=1 if x<195 else -1
    touch('touchStart',[(x,y)])
    page.wait_for_function('game.state.drag.active && game.state.drag.cancel')
    touch('touchMove',[(x+direction*75,y)])
    page.wait_for_function('game.state.drag.active && game.state.drag.cancel===false')
    touch('touchMove',[(x+direction*12,y)])
    page.wait_for_function('game.state.drag.active && game.state.drag.cancel')
    touch('touchMove',[(x+direction*42,y)])
    page.wait_for_function('game.state.drag.cancel===false')
    touch('touchEnd',[])
    assert page.evaluate("game.state.phase!=='aim' && !game.state.drag.active")
    # The projected preview uses the same world coordinates and screen-sized touch ring.
    page.evaluate("""()=>{const angle=document.getElementById('camera-elevation');angle.value='60';angle.dispatchEvent(new Event('change'));const el=document.getElementById('renderer');el.value='25d';el.dispatchEvent(new Event('change'));config.humanCount=1;startNewMatch();startPlacement(1)}""")
    page.tap('#apply-place')
    page.wait_for_selector('#flick-mode',state='visible')
    page.wait_for_function("game.state.phase==='aim' && !game.state.edit && !game.state.drag.active")
    # Wait for the actual painted geometry, not a fixed delay on slow software GPUs.
    # Preserve every original alignment assertion and report measured bounds on failure.
    aligned="""()=>{const m=document.querySelector('#material'),r=m?.getBoundingClientRect(),face=m?.querySelector('canvas')?.getBoundingClientRect();return !!(r&&face&&view.renderer==='25d'&&view.tilt<1&&Math.abs(r.height-(view.vertical?view.DESK_W:view.DESK_H)*view.scale*view.tilt)<1&&Math.abs(face.height-r.height)<1&&Math.abs(face.width-r.width)<1&&Math.abs(face.top-r.top)<1&&Math.abs(face.left-r.left)<1)}"""
    try:
        page.wait_for_function(aligned,timeout=10000)
    except Exception:
        print('Projected desk diagnostic:', page.evaluate("""()=>{const m=document.querySelector('#material'),f=m?.querySelector('canvas'),rect=e=>e?.getBoundingClientRect().toJSON();return {renderer:view.renderer,elevation:view.elevation,tilt:view.tilt,scale:view.scale,vertical:view.vertical,expectedH:(view.vertical?view.DESK_W:view.DESK_H)*view.scale*view.tilt,expectedW:(view.vertical?view.DESK_H:view.DESK_W)*view.scale,material:rect(m),face:rect(f),canvas:rect(document.getElementById('game-canvas')),dirty:game.projectionDirty,paused:game.paused,phase:game.state.phase,materialStyle:m?.style.cssText,faceStyle:f?.style.cssText}}"""),flush=True)
        raise
    assert page.evaluate(aligned)
    x,y=page.evaluate("""async()=>{const {screenPoint}=await import('./src/render/projection.js');const p=game.state.pens[0],q=screenPoint(view,p.x,p.y),r=document.getElementById('game-canvas').getBoundingClientRect();return [r.x+view.offsetX+q.x,r.y+view.offsetY+q.y]}""")
    touch('touchStart',[(x,y)])
    page.wait_for_function('game.state.drag.active && game.state.drag.cancel')
    touch('touchMove',[(x,y+55)])
    page.wait_for_function('game.state.drag.active && !game.state.drag.cancel')
    touch('touchMove',[(x,y+10)])
    page.wait_for_function('game.state.drag.cancel')
    touch('touchEnd',[])
    assert page.evaluate("game.state.phase==='aim' && !game.state.drag.active")
    page.evaluate("""()=>{const el=document.getElementById('renderer');el.value='2d';el.dispatchEvent(new Event('change'))}""")
    assert page.evaluate("view.tilt===1 && localStorage.getItem('pf.renderer')==='2d'")
    # A single touch must not confirm the next human's placement as well.
    page.evaluate('config.humanCount=6;startNewMatch();startPlacement(1)')
    page.tap('#apply-place')
    page.wait_for_timeout(400)
    assert page.evaluate('game.state.pens.length===1 && game.state.placementPlayer===2')
    page.locator('#apply-place').press('Enter')
    assert page.evaluate('game.state.pens.length===2 && game.state.placementPlayer===3')
    page.evaluate("""async()=>{
    const {freeze}=await import('./src/game/loop.js');
    config.humanCount=0;config.aiDifficulty='grandmaster';startNewMatch();startPlacement(1);freeze();
    game.state.pens[1].invisibleTurns=2;
    game.state.pens[2].bank.push({key:'secret'});
    const data=snapshot();
    if(data.pens.some(q=>q.player===2)||JSON.stringify(data).includes('secret')||'randomState' in data)throw Error('hidden data leaked');
    game.clock=game.state.due;step();
    }""")
    page.wait_for_function("game.state.phase==='ai_lineup'||game.state.phase==='ai_move'")
    assert page.workers and page.workers[0].evaluate("typeof onmessage")== 'function'
    assert not errors,errors
    print('Theme, twist, continuous rotation, mouse and touch gain, inspection, privacy and worker passed.')
def camera_acceptance(browser, url):
    page=browser.new_page(has_touch=True,viewport={'width':390,'height':844},reduced_motion='no-preference')
    errors=[]
    page.on('pageerror',lambda error:errors.append(error.stack))
    try:
        page.goto(url)
        page.wait_for_function("!document.querySelector('#pf-boot')")
        page.wait_for_selector('#practice',state='visible')
        page.evaluate("""async()=>{
          const {game,view}=await import('./src/runtime.js');
          const {practice}=await import('./src/game/practice.js');
          const {freeze}=await import('./src/game/loop.js');
          const {resizeCanvas,requestCameraElevation,stepCamera}=await import('./src/render/viewport.js');
          const {screenPoint}=await import('./src/render/projection.js');
          const {toDesk}=await import('./src/ui/input.js');
          const {render}=await import('./src/render/scene.js');
          Object.assign(window,{game,view,practice,freeze,resizeCanvas,requestCameraElevation,stepCamera,screenPoint,toDesk,render});
          practice('freezer');freeze();game.paused=true;
        }""")
        for width,height in [(1920,1080),(1828,955),(1536,864),(1366,768),(1280,720),(1024,768),(768,1024),(430,932),(390,844),(360,800),(844,390)]:
            page.set_viewport_size({'width':width,'height':height})
            assert page.evaluate("""()=>{
              const cv=document.getElementById('game-canvas');
              for(const renderer of ['2d','25d-cpu','25d'])for(const elevation of [35,45,60,75,90])for(const zoom of [.75,.85,.95,1]){
                Object.assign(view,{renderer,elevation,cameraZoom:zoom,cameraTransition:null});resizeCanvas();
                const rect=cv.getBoundingClientRect();
                for(const [x,y] of [[0,0],[view.DESK_W,0],[0,view.DESK_H],[view.DESK_W,view.DESK_H],[view.DESK_W/2,view.DESK_H/2]]){
                  const s=screenPoint(view,x,y),px=view.offsetX+s.x,py=view.offsetY+s.y;
                  if(px<-.01||py<-.01||px>rect.width+.01||py>rect.height+.01)return false;
                  const p=toDesk({clientX:rect.left+px,clientY:rect.top+py});
                  if(Math.hypot(p.x-x,p.y-y)>1e-6)return false;
                }
              }
              return true;
            }"""), (width,height,'actual viewport fit and pointer inverse')
        # Exercise mid-transition, retargeting and reduced-motion without a physics tick.
        assert page.evaluate("""()=>{
          view.renderer='25d-cpu';view.elevation=60;view.reduced=false;resizeCanvas();
          requestCameraElevation(35);stepCamera(0);stepCamera(160);
          const current=view.cameraTransition?.current;if(!(current>35&&current<60))return false;
          requestCameraElevation(75);stepCamera(200);if(Math.abs(view.cameraTransition.current-current)>1e-6)return false;
          stepCamera(520);if(view.cameraTransition||Math.abs(view.tilt-Math.sin(75*Math.PI/180))>1e-6)return false;
          view.reduced=true;requestCameraElevation(90);return !view.cameraTransition&&view.tilt===1;
        }""")
        # The same real pointer capture and drag path must work at each elevation.
        page.set_viewport_size({'width':1280,'height':720})
        for renderer in ['2d','25d-cpu','25d']:
            for angle in [35,45,60,75,90]:
                x,y=page.evaluate("""([renderer,elevation])=>{
                  view.renderer=renderer;view.elevation=elevation;view.cameraZoom=1;view.cameraTransition=null;game.paused=false;resizeCanvas();freeze();render();
                  const p=game.state.pens[0],q=screenPoint(view,p.x,p.y),r=document.getElementById('game-canvas').getBoundingClientRect();
                  return [r.left+view.offsetX+q.x,r.top+view.offsetY+q.y];
                }""",[renderer,angle])
                page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+35,y)
                assert page.evaluate('game.state.drag.active && game.state.drag.aim'),(renderer,angle,'pointer capture')
                page.locator('#game-canvas').press('Escape');page.mouse.up()
                assert page.evaluate("!game.state.drag.active && game.state.phase==='aim'"),(renderer,angle,'cancelled without firing')
        assert not errors,errors
        print('Camera viewport matrix, interruptible transitions and real mouse cancellation passed.')
    finally:
        page.close()

def tactical_acceptance(browser,url):
    page=browser.new_page(has_touch=True,viewport={'width':390,'height':844})
    errors=[]
    page.on('pageerror',lambda e:errors.append(e.stack))
    try:
        page.goto(url)
        page.wait_for_function("!document.querySelector('#pf-boot')")
        page.wait_for_timeout(600)
        page.evaluate("""async()=>{
          const {game}=await import('./src/runtime.js');
          const {practice}=await import('./src/game/practice.js');
          const {updateHUD}=await import('./src/ui/hud.js');
          const {usePower,options,cancelAction}=await import('./src/game/powers.js');
          Object.assign(window,{game,updateHUD,usePower,options,cancelAction});
          practice('silencer');
          const p=game.state.pens[0];p.used=true;p.bank=[{key:'silencer',weak:true,originKind:'ringstealer',originSeat:4}];
          Object.assign(p,{x:350,y:400,angle:0});
          Object.assign(game.state.pens[1],{x:480,y:400,angle:0});
          Object.assign(game.state.pens[2],{x:1100,y:700,angle:0});
          Object.assign(game.state.pens[3],{x:1150,y:780,angle:0});
          updateHUD();
        }""")
        page.locator('#ability-preview-toggle').click()
        assert page.locator('#ability-preview-info').is_visible()
        assert 'Weak variant' in page.locator('#ability-preview-info').inner_text()
        assert page.locator('#roster-bar [data-player="2"]').get_attribute('data-target')=='eligible'
        assert page.locator('#roster-bar [data-player="3"]').get_attribute('data-target')=='excluded'
        page.evaluate('cancelAction();usePower(options()[0])')
        assert page.evaluate("game.state.phase==='select_target' && game.state.pens[0].bank.length===1")
        page.locator('#btn-cancel-action').click()
        assert page.evaluate("game.state.phase==='aim' && game.state.pens[0].bank.length===1")
        page.locator('#match-feed-open').click()
        assert page.locator('#match-feed-dialog').is_visible()
        assert page.locator('#match-feed-list li').count()>0
        page.locator('#match-feed-close').click()
        for w,h in [(360,800),(844,390),(1440,900)]:
            page.set_viewport_size({'width':w,'height':h})
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1 && document.documentElement.scrollHeight<=innerHeight+1"),(w,h,'no document scroll')
        assert not errors,errors
        print('Tactical preview, eligible and excluded targets, cancellation and match feed passed.')
    finally:
        page.close()

def player_camera_acceptance(browser,url):
    page=browser.new_page(viewport={'width':1280,'height':720},has_touch=True)
    errors=[]
    page.on('pageerror',lambda e:errors.append(e.stack))
    try:
        page.goto(url)
        page.wait_for_function("!document.querySelector('#pf-boot')")
        page.evaluate("""async()=>{
          const {game,view}=await import('./src/runtime.js');
          const {practice}=await import('./src/game/practice.js');
          const {freeze}=await import('./src/game/loop.js');
          const {resizeCanvas,stepPlayerCamera,setCameraMode}=await import('./src/render/viewport.js');
          const {screenPoint}=await import('./src/render/projection.js');
          const {render}=await import('./src/render/scene.js');
          const {toDesk,cancelDrag}=await import('./src/ui/input.js');
          Object.assign(window,{game,view,freeze,resizeCanvas,stepPlayerCamera,setCameraMode,screenPoint,render,toDesk,cancelDrag});
          // A deterministic, noncompetitive fixture with one human seat.
          practice('freezer');freeze();
          game.paused=true;game.state.practice=false;game.state.pens.forEach(p=>p.isCPU=p.player!==1);
          game.keyboard=null;view.renderer='25d-cpu';view.reduced=true;
          document.getElementById('practice-tools').hidden=true;
          setCameraMode('overview');resizeCanvas();render();
        }""")
        baseline=page.evaluate("view.scale")
        page.locator('#camera-toggle').click()
        focused=page.evaluate("""()=>{
          stepPlayerCamera(performance.now());render();
          const p=game.state.pens[0],q=screenPoint(view,p.x,p.y),r=document.getElementById('game-canvas').getBoundingClientRect();
          const inverse=toDesk({clientX:r.left+view.offsetX+q.x,clientY:r.top+view.offsetY+q.y});
          return {mode:view.cameraMode,seat:view.playerCamera?.seat,tilt:view.cameraLayout.fit.tilt,renderTilt:view.tilt,
            scale:view.scale,offsetX:view.offsetX,offsetY:view.offsetY,
            finite:[view.scale,view.offsetX,view.offsetY,view.projectedW,view.projectedH,inverse.x,inverse.y].every(Number.isFinite),
            error:Math.hypot(inverse.x-p.x,inverse.y-p.y)};
        }""")
        assert focused['mode']=='focus' and focused['seat']==1 and focused['finite'],focused
        assert focused['tilt']==focused['renderTilt'] and 0<focused['tilt']<=1,focused
        assert focused['error']<1e-6,focused
        assert page.evaluate('view.scale')>baseline*1.5
        # CPU turns and their shots follow the same active seat.
        assert page.evaluate("""()=>{
          game.state.turn=2;game.state.phase='ai_thinking';stepPlayerCamera(200);
          return view.playerCamera.seat===2;
        }""")
        # Targeting and timed reactions get an immediate full-board view.
        assert page.evaluate("""()=>{
          game.state.phase='select_target';stepPlayerCamera(300);
          return Math.abs(view.scale-view.cameraLayout.frame.scale)<1e-9;
        }""")
        # Re-establish an aim frame and verify that an active drag freezes it.
        lock=page.evaluate("""()=>{
          game.state.turn=1;game.state.phase='aim';stepPlayerCamera(400);render();
          const prev=[view.scale,view.offsetX,view.offsetY];
          // The fixture is paused, so a manually toggled flag would never
          // receive an animation frame. Use the real drag cleanup path.
          game.state.drag={active:true,id:'keys'};stepPlayerCamera(500);
          const locked=document.getElementById('camera-toggle').disabled;
          const stationary=prev.every((x,i)=>x===[view.scale,view.offsetX,view.offsetY][i]);
          cancelDrag();
          return {locked,stationary,unlocked:!document.getElementById('camera-toggle').disabled,dragEnded:!game.state.drag.active};
        }""")
        assert all(lock.values()),lock
        page.locator('#camera-toggle').click()
        assert page.evaluate("view.cameraMode==='overview' && Math.abs(view.scale-view.cameraLayout.frame.scale)<1e-9")
        assert page.evaluate("localStorage.getItem('pf.cameraMode')")== 'overview'
        page.set_viewport_size({'width':390,'height':844})
        motion=page.evaluate("""()=>{
          view.reduced=false;document.documentElement.dataset.motionSpeed='balanced';
          resizeCanvas();
          let t=1000;
          const advance=n=>{for(let i=0;i<n;i++)stepPlayerCamera(t+=16);return view.scale};
          const base=advance(1);
          setCameraMode('focus');
          const first=advance(1),full=advance(70);
          const before=[view.offsetX,view.offsetY];
          game.state.turn=4;game.state.phase='ai_thinking';
          const distance=()=>Math.hypot(view.offsetX-before[0],view.offsetY-before[1]);
          advance(1);const pan=distance();
          advance(70);const after=distance();
          setCameraMode('overview');
          const mid=advance(6);
          setCameraMode('focus');
          const continuous=view.scale===mid,back=advance(70);
          setCameraMode('overview');advance(70);
          const button=document.getElementById('camera-toggle');
          return {
            closer:full>2*base && first>base && first<full,
            tracked:pan>0 && pan<after,
            reversed:mid>base && mid<full && continuous && Math.abs(back-full)<1e-6,
            settled:!view.playerCamera.settling && Math.abs(view.scale-base)<1e-6,
            accessible:!!button.closest('.match-utilities') && button.getBoundingClientRect().height>=44
          };
        }""")
        assert all(motion.values()),motion
        assert not errors,errors
        print('Active turn focus, mobile zoom, interrupted transitions, inverse mapping and input lock passed.')
    finally:
        page.close()

if __name__ == "__main__":
    root = Path(__file__).resolve().parents[1]
    handler = partial(QuietHandler, directory=str(root))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"),args=["--enable-unsafe-swiftshader","--use-angle=swiftshader"])
        try:
            camera_acceptance(browser, f"http://127.0.0.1:{server.server_port}/")
            player_camera_acceptance(browser, f"http://127.0.0.1:{server.server_port}/")
            tactical_acceptance(browser, f"http://127.0.0.1:{server.server_port}/")
            interact(browser, f"http://127.0.0.1:{server.server_port}/")
        finally:
            browser.close()
            server.shutdown()

"""Measure real game render calls, texture generation/cache reuse and JS heap.
Run: python tests/performance.py [checkout path].
Headless Chromium CPU throttling is a reproducible proxy, not mobile GPU FPS.
"""
from benchmark import os, sys, sync_playwright, serve
import json

def run(root):
    os.chdir(root)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"),args=["--disable-gpu"])
        page=browser.new_page(viewport={"width":390,"height":844},device_scale_factor=2,has_touch=True)
        errors=[]
        page.on("pageerror",lambda e:errors.append(str(e)))
        page.goto(serve()+'?perf=1')
        cdp=page.context.new_cdp_session(page)
        cdp.send("Emulation.setCPUThrottlingRate",{"rate":4})
        cdp.send("Performance.enable")
        result=page.evaluate("""async()=>{
            const {game,view,config}=await import('./src/runtime.js');
            const {startNewMatch}=await import('./src/game/match.js');
            const {freeze}=await import('./src/game/loop.js');
            const {createPen}=await import('./src/game/roster.js');
            const {render}=await import('./src/render/scene.js');
            const {resizeCanvas}=await import('./src/render/viewport.js');
            const {prepareDesk,deskCacheStats}=await import('./src/render/desk.js');
            const {makeSurface,randomStream}=await import('./src/physics/terrain.js');
            const {surfaces}=await import('./src/data/desks.js');
            const stats=a=>{a.sort((x,y)=>x-y);return {median_ms:a[Math.floor(a.length*.5)],p95_ms:a[Math.min(a.length-1,Math.floor(a.length*.95))],over_33ms:a.filter(x=>x>33.3).length,samples:a.length}};
            Math.random=randomStream(8172);
            const out=[];
            for(const count of [4,8,12]){
                config.mode=count===12?'team-paired':'classic';config.seatCount=count;config.humanCount=1;view.economy=true;
                startNewMatch();freeze();document.body.classList.remove('lobby');document.getElementById('home').hidden=true;
                const s=game.state;s.phase='moving';s.due=null;s.round=2;s.turn=1;
                s.pens=Array.from({length:count},(_,i)=>createPen(i+1,130+(i%4)*220,140+Math.floor(i/4)*200,i*.4));
                s.surface=makeSurface(surfaces[2],42);resizeCanvas();freeze();
                let t=performance.now();prepareDesk();const cold=performance.now()-t,first=view.cache;
                view.cache=null;t=performance.now();prepareDesk();const warm=performance.now()-t;
                const reused=first===view.cache;
                const times=[];
                for(let i=0;i<100;i++){
                    s.pens.forEach((p,k)=>{p.angle=i*.02+k*.4;p.x=130+(k%4)*220+Math.sin(i*.04+k)*12;});
                    t=performance.now();render();if(i>=20)times.push(performance.now()-t);
                }
                const baseline=globalThis.PentemonPerformance.snapshot().stages;globalThis.PentemonPerformance.reset();
                const effectTimes=[];s.casts=[{key:'polarity',x:s.pens[0].x,y:s.pens[0].y,angle:0,length:145,player:1,start:game.clock,duration:2100}];
                for(let i=0;i<16;i++){game.clock=s.casts[0].start+300+i*30;t=performance.now();render();effectTimes.push(performance.now()-t);}
                const effects=globalThis.PentemonPerformance.snapshot().stages;globalThis.PentemonPerformance.reset();
                out.push({players:count,texture_cold_ms:cold,texture_warm_ms:warm,cache_reused:reused,draw:stats(times),effects:stats(effectTimes),stages:baseline,effect_stages:effects,cache:deskCacheStats?deskCacheStats():null});
            }
            return out;
        }""")
        heap=cdp.send("Runtime.getHeapUsage")
        assert not errors,errors
        assert all(row["cache_reused"] for row in result),result
        assert all(row["cache"]["bytes"]<=row["cache"]["budget"] for row in result),result
        print(json.dumps({"results":result,"js_heap_used_bytes":heap["usedSize"],"scope":"4x CPU-throttled Chromium, draw-call CPU time only"},indent=2))
        browser.close()
if __name__=="__main__":
    run(os.path.abspath(sys.argv[1]) if len(sys.argv)>1 else os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

"""Run once per source tree. Measure warmed CPU-side simulation and draw calls."""
from benchmark import os, sys, sync_playwright, serve
import statistics
def run(root):
    os.chdir(root)
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--disable-gpu'])
        p=b.new_page(viewport={'width':390,'height':844},device_scale_factor=2,has_touch=True)
        p.goto(serve())
        p.click('#leave')
        p.context.new_cdp_session(p).send('Emulation.setCPUThrottlingRate',{'rate':4})
        data=p.evaluate("""async()=>{
        const {game,config,view}=await import('./src/runtime.js');
        const {startNewMatch}=await import('./src/game/match.js');
        const {startPlacement}=await import('./src/game/placement.js');
        const {freeze}=await import('./src/game/loop.js');
        const {randomStream}=await import('./src/physics/terrain.js');
        const {render}=await import('./src/render/scene.js');
        const {integrate}=await import('./src/physics/motion.js');
        config.humanCount=0;view.economy=true;Math.random=randomStream(7331);
        startNewMatch();startPlacement(1);freeze();
        const s=game.state;s.phase='moving';s.due=null;s.round=2;
        const times=[];
        for(let i=0;i<130;i++){
        s.pens.forEach((p,k)=>Object.assign(p,{x:180+(k%3)*350,y:190+Math.floor(k/3)*300,vx:10,vy:3,angle:.03*i,omega:.045}));
        const t=performance.now();integrate(s);integrate(s);render();
        if(i>=10)times.push(performance.now()-t);
        }return times}""")
        print(root,statistics.median(data),sorted(data)[113],sum(i>50 for i in data),flush=True)
        b.close()
if __name__=='__main__':
    for root in sys.argv[1:] or [os.path.dirname(os.path.dirname(os.path.abspath(__file__)))]:
        run(root)

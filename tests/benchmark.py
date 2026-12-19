import os,sys,threading,http.server
from playwright.sync_api import sync_playwright
class H(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
def serve():
 s=http.server.ThreadingHTTPServer(('127.0.0.1',0),H);threading.Thread(target=s.serve_forever,daemon=True).start()
 return f'http://127.0.0.1:{s.server_port}/'
if __name__=='__main__':
 os.chdir(sys.argv[1] if len(sys.argv)>1 else os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox','--disable-gpu'])
  p=b.new_page(viewport={'width':390,'height':844},device_scale_factor=2,has_touch=True)
  p.on('pageerror',lambda e:print(e.stack))
  p.goto(serve());p.click('#leave',timeout=4000)
  p.context.new_cdp_session(p).send('Emulation.setCPUThrottlingRate',{'rate':4})
  print(p.evaluate("""async()=>{
 const {game,config,view}=await import('./src/runtime.js'), {startNewMatch}=await import('./src/game/match.js'),{startPlacement}=await import('./src/game/placement.js'),{step,freeze}=await import('./src/game/loop.js'),{randomStream}=await import('./src/physics/terrain.js'),{render}=await import('./src/render/scene.js')
 config.humanCount=0;config.aiDifficulty='hard';view.economy=true;const start=[],ai=[],paint=[];
 for(let i=0;i<12;i++){Math.random=randomStream(5434+i);let t=performance.now();startNewMatch();freeze();start.push(performance.now()-t);startPlacement(1);let s=game.state;
 for(let n=0;n<3;n++){t=performance.now();render();paint.push(performance.now()-t)}
 game.clock=s.due;t=performance.now();step();ai.push(performance.now()-t);freeze()}
 const stats=a=>[a.sort((a,b)=>a-b)[Math.floor(a.length*.5)],a[Math.floor(a.length*.95)],a.filter(x=>x>50).length];
 return {startup:stats(start),decision:stats(ai),draw:stats(paint)}
 }"""))

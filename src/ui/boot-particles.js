// Fixed-duration intro. This exact script is inlined in index.html, so animation
// and timer have no network dependency. Main application modules load concurrently.
(()=>{
 const boot=document.getElementById('pf-boot'),canvas=document.getElementById('pf-boot-particles'),root=document.documentElement;
 if(!boot||!canvas)return;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let savedReduced=false;try{savedReduced=JSON.parse(localStorage.getItem('pf.play')||'{}').reduced===true;}catch{}
 const quiet=reduced.matches||savedReduced;
 const INTRO_MS=2200,QUIET_MS=400,duration=quiet?QUIET_MS:INTRO_MS;
 const points=[[316,95,210],[316,112,210],[333,112,210],[299,129,210],[316,129,210],[333,129,210],[350,129,210],[469,129,30],[129,146,30],[146,146,30],[163,146,30],[180,146,30],[197,146,30],[265,146,210],[282,146,210],[299,146,210],[316,146,210],[333,146,210],[350,146,210],[367,146,210],[384,146,210],[435,146,30],[452,146,30],[469,146,152],[486,146,30],[129,163,30],[146,163,252],[163,163,252],[180,163,252],[197,163,30],[214,163,30],[231,163,30],[282,163,210],[299,163,210],[316,163,210],[333,163,210],[350,163,210],[367,163,210],[401,163,30],[418,163,30],[435,163,152],[452,163,152],[469,163,152],[486,163,152],[503,163,30],[129,180,30],[146,180,30],[163,180,252],[180,180,252],[197,180,252],[214,180,150],[231,180,30],[248,180,30],[299,180,210],[316,180,210],[333,180,210],[384,180,30],[401,180,30],[418,180,251],[435,180,251],[452,180,152],[469,180,152],[486,180,105],[503,180,152],[146,197,30],[163,197,252],[180,197,252],[197,197,150],[214,197,150],[231,197,225],[248,197,30],[265,197,30],[316,197,210],[333,197,210],[367,197,30],[384,197,30],[401,197,251],[418,197,251],[435,197,152],[452,197,152],[469,197,105],[486,197,105],[503,197,30],[146,214,30],[163,214,252],[180,214,150],[197,214,150],[214,214,150],[231,214,225],[248,214,225],[265,214,30],[282,214,30],[316,214,210],[350,214,30],[367,214,30],[384,214,152],[401,214,251],[418,214,152],[435,214,152],[452,214,105],[469,214,105],[486,214,105],[503,214,30],[146,231,30],[163,231,30],[180,231,84],[197,231,84],[214,231,150],[231,231,150],[248,231,225],[265,231,225],[282,231,150],[299,231,30],[333,231,30],[350,231,30],[367,231,218],[384,231,30],[401,231,152],[418,231,152],[435,231,105],[452,231,105],[469,231,105],[486,231,30],[163,248,30],[180,248,30],[197,248,84],[214,248,84],[231,248,150],[248,248,150],[265,248,225],[282,248,225],[299,248,150],[316,248,30],[333,248,30],[350,248,218],[367,248,218],[384,248,218],[401,248,30],[418,248,105],[435,248,105],[452,248,105],[469,248,30],[180,265,30],[197,265,30],[214,265,84],[231,265,84],[248,265,150],[265,265,150],[282,265,225],[299,265,30],[316,265,30],[333,265,218],[350,265,251],[367,265,218],[384,265,218],[401,265,105],[418,265,30],[435,265,105],[452,265,30],[197,282,30],[214,282,30],[231,282,84],[248,282,84],[265,282,150],[282,282,30],[299,282,30],[316,282,218],[333,282,251],[350,282,218],[367,282,218],[384,282,105],[401,282,105],[418,282,105],[435,282,30],[214,299,30],[231,299,30],[248,299,84],[265,299,30],[282,299,30],[299,299,251],[316,299,251],[333,299,218],[350,299,218],[367,299,105],[384,299,105],[401,299,105],[418,299,30],[231,316,30],[248,316,30],[265,316,30],[282,316,251],[299,316,251],[316,316,218],[333,316,218],[350,316,105],[367,316,105],[384,316,30],[401,316,30],[231,333,30],[248,333,218],[265,333,251],[282,333,251],[299,333,218],[316,333,218],[333,333,105],[350,333,105],[367,333,30],[384,333,30],[401,333,30],[418,333,30],[214,350,30],[231,350,218],[248,350,251],[265,350,251],[282,350,218],[299,350,218],[316,350,105],[333,350,105],[350,350,30],[367,350,30],[384,350,225],[401,350,150],[418,350,30],[435,350,30],[197,367,30],[214,367,218],[231,367,251],[248,367,251],[265,367,218],[282,367,218],[299,367,105],[316,367,105],[333,367,30],[350,367,30],[367,367,150],[384,367,150],[401,367,150],[418,367,30],[435,367,133],[452,367,30],[180,384,30],[197,384,218],[214,384,251],[231,384,251],[248,384,218],[265,384,218],[282,384,105],[299,384,105],[316,384,30],[333,384,30],[350,384,84],[367,384,84],[384,384,150],[401,384,30],[418,384,133],[435,384,225],[452,384,133],[469,384,30],[163,401,30],[180,401,218],[197,401,251],[214,401,251],[231,401,218],[248,401,105],[265,401,105],[282,401,105],[299,401,30],[316,401,30],[333,401,30],[350,401,84],[367,401,84],[384,401,30],[401,401,30],[418,401,133],[435,401,133],[452,401,225],[469,401,133],[486,401,30],[146,418,30],[163,418,252],[180,418,218],[197,418,251],[214,418,218],[231,418,105],[248,418,105],[265,418,105],[282,418,30],[299,418,30],[350,418,30],[367,418,30],[384,418,30],[401,418,84],[418,418,133],[435,418,133],[452,418,133],[469,418,225],[486,418,219],[503,418,30],[146,435,30],[163,435,252],[180,435,252],[197,435,218],[214,435,105],[231,435,105],[248,435,105],[265,435,30],[282,435,30],[367,435,30],[384,435,84],[401,435,84],[418,435,84],[435,435,133],[452,435,133],[469,435,133],[486,435,219],[503,435,30],[146,452,30],[163,452,252],[180,452,252],[197,452,218],[214,452,105],[231,452,105],[248,452,30],[265,452,30],[384,452,30],[401,452,84],[418,452,84],[435,452,84],[452,452,133],[469,452,219],[486,452,219],[503,452,219],[520,452,30],[129,469,30],[146,469,252],[163,469,252],[180,469,252],[197,469,252],[214,469,218],[231,469,30],[248,469,30],[401,469,30],[418,469,84],[435,469,219],[452,469,219],[469,469,219],[486,469,219],[503,469,219],[520,469,219],[537,469,219],[129,486,30],[146,486,252],[163,486,30],[180,486,30],[197,486,30],[214,486,30],[418,486,30],[435,486,30],[452,486,84],[469,486,219],[486,486,219],[503,486,219],[129,503,30],[146,503,30],[452,503,30],[469,503,30],[486,503,219],[503,503,219],[486,520,219]];
 const ctx=canvas.getContext('2d'),logo=boot.querySelector('.pf-boot-logo'),pending=document.getElementById('pf-startup-pending'),retry=document.getElementById('boot-retry');
 let frame=0,timer=0,started=false,finished=false,start=0,retryTimer=0;
 const clamp=v=>Math.max(0,Math.min(1,v));
 const ease=v=>v*v*(3-2*v);
 const seed=(n)=>{let v=Math.sin(n*78.233+19.17)*43758.5453;return v-Math.floor(v);};
 // Each dot starts at zero opacity and zero radius. Births are staggered;
 // only after appearing do they drift toward their sampled logo coordinate.
 const particles=points.map(([x,y,lum],i)=>{
  const a=seed(i*7+1)*Math.PI*2,r=20+seed(i*7+2)*52;
  return {x:x/10,y:y/10,sx:32+Math.cos(a)*r,sy:32+Math.sin(a)*r,birth:90+seed(i*7+3)*480,travel:630+seed(i*7+4)*340,shade:.46+.54*lum/255,r:.50+seed(i*7+5)*.19};
 });
 const theme=getComputedStyle(root).getPropertyValue('--action').trim()||(root.dataset.theme==='dark'?'#c0e8b7':'#41663d');
 function draw(now){
  if(finished||!ctx)return;
  const t=Math.max(0,now-start);ctx.clearRect(0,0,168,168);
  for(const p of particles){
   const age=t-p.birth;if(age<=0)continue;
   const birth=ease(clamp(age/240)),q=1-Math.pow(1-clamp((age-100)/p.travel),3);
   const x=84+(p.sx+(p.x-p.sx)*q-32)*1.72,y=84+(p.sy+(p.y-p.sy)*q-32)*1.72;
   ctx.globalAlpha=birth*p.shade;ctx.fillStyle=theme;ctx.beginPath();ctx.arc(x,y,p.r*1.72*birth,0,Math.PI*2);ctx.fill();
  }
  ctx.globalAlpha=1;
  if(t<1600&&!document.hidden&&!reduced.matches)frame=requestAnimationFrame(draw);else frame=0;
 }
 function syncPending(){
  if(!finished)return;
  const waiting=root.dataset.appReady!=='true';
  pending.hidden=!waiting;
  clearTimeout(retryTimer);
  if(!waiting){retry.hidden=true;root.removeAttribute('data-startup-pending');}
  else{root.dataset.startupPending='true';retryTimer=setTimeout(()=>{if(root.dataset.appReady!=='true'){document.getElementById('pf-startup-message').textContent='Still connecting. You can reload if the interface has not responded.';retry.hidden=false;}},8000);}
 }
 function finish(){
  if(finished)return;finished=true;clearTimeout(timer);if(frame)cancelAnimationFrame(frame);
  boot.remove();root.dataset.introFinished='true';root.dataset.introElapsed=String(Math.round(performance.now()-start));
  document.dispatchEvent(new Event('pf-intro-end'));syncPending();
 }
 function begin(now){
  if(started||finished)return;started=true;start=now;
  root.dataset.introDuration=String(duration);root.dataset.introStarted='true';
  boot.style.setProperty('--pf-intro-duration',duration+'ms');boot.dataset.started='true';
  if(quiet||!ctx){canvas.hidden=true;logo.hidden=false;boot.dataset.quiet='true';}
  else{logo.hidden=true;canvas.hidden=false;draw(now);}
  timer=setTimeout(finish,duration);
 }
 retry?.addEventListener('click',()=>location.reload());
 document.addEventListener('pf-app-ready',syncPending);
 // Use the first available paint clock, not network/load readiness. In a hidden
 // tab, timers remain best-effort and no particle work is performed.
 if(document.hidden)begin(performance.now());else requestAnimationFrame(begin);
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&frame){cancelAnimationFrame(frame);frame=0;}else if(!document.hidden&&started&&!finished&&!quiet&&ctx&&!frame)draw(performance.now());});
 reduced.addEventListener('change',()=>{if(reduced.matches&&!finished){if(frame)cancelAnimationFrame(frame);frame=0;canvas.hidden=true;logo.hidden=false;boot.dataset.quiet='true';}});
})();

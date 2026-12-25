import {motionDuration} from './kinetic-tokens.js';
// Sample the actual installed logo. Finite one-shot animation; never delays readiness.
export function initBootParticles(){
 const boot=document.getElementById('pf-boot'),canvas=document.getElementById('pf-boot-particles'),logo=boot?.querySelector('.pf-boot-logo');
 if(!boot||!canvas||!logo||document.hidden||document.body.classList.contains('reduced')||matchMedia('(prefers-reduced-motion: reduce)').matches||!motionDuration(600))return;
 const ctx=canvas.getContext('2d');if(!ctx)return;let frame=0,observer=null,finished=false;
 const motionQuery=matchMedia('(prefers-reduced-motion: reduce)');const stop=()=>{if(finished)return;finished=true;if(frame)cancelAnimationFrame(frame);observer?.disconnect();document.removeEventListener('visibilitychange',hide);motionQuery.removeEventListener('change',stop);canvas.hidden=true;logo.style.removeProperty('visibility');};
 const hide=()=>{if(document.hidden)stop();};document.addEventListener('visibilitychange',hide);motionQuery.addEventListener('change',stop);
 observer=new MutationObserver(()=>{if(!boot.isConnected||boot.classList.contains('pf-boot-ready'))stop();});observer.observe(boot,{attributes:true,attributeFilter:['class']});
 const image=new Image();image.onerror=stop;image.onload=()=>{
  if(finished||!boot.isConnected||boot.classList.contains('pf-boot-ready'))return stop();
  ctx.drawImage(image,0,0,112,112);let data;try{data=ctx.getImageData(0,0,112,112).data;}catch{return stop();}
  const dots=[];for(let y=2;y<112;y+=5)for(let x=2;x<112;x+=5){const i=(y*112+x)*4;if(data[i+3]<90)continue;const lum=.2126*data[i]+.7152*data[i+1]+.0722*data[i+2];const a=((x*31+y*17)%360)*Math.PI/180,d=28+((x*13+y*7)%45);dots.push({x,y,sx:56+Math.cos(a)*d,sy:56+Math.sin(a)*d,lum});}
  canvas.hidden=false;logo.style.visibility='hidden';const begin=performance.now(),duration=motionDuration(650);
  function draw(now){if(finished||document.hidden||!boot.isConnected||boot.classList.contains('pf-boot-ready'))return stop();const t=Math.min(1,(now-begin)/Math.max(1,duration));ctx.clearRect(0,0,112,112);const ink=getComputedStyle(document.documentElement).getPropertyValue('--action').trim()||'#c0e8b7';for(const p of dots){const q=1-Math.pow(1-t,3);ctx.globalAlpha=.22+p.lum/255*.78;ctx.fillStyle=ink;ctx.beginPath();ctx.arc(p.sx+(p.x-p.sx)*q,p.sy+(p.y-p.sy)*q,1.5,0,Math.PI*2);ctx.fill();}ctx.globalAlpha=1;if(t<1)frame=requestAnimationFrame(draw);else frame=0;}
  frame=requestAnimationFrame(draw);
 };image.src=logo.querySelector('image')?.getAttribute('href')||'./assets/pentemon.svg';
}

initBootParticles();

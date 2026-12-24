// Home-only GSAP choreography and footer routing.
import {motionDuration} from './kinetic-tokens.js';
export function initPentemonHome(){
 const home=document.getElementById('home');if(!home)return;
 let visible=false,timeline=null;
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 const canAnimate=()=>!motion.matches&&!document.body.classList.contains('reduced')&&document.documentElement.dataset.motionSpeed!=='instant'&&!document.hidden;
 const targets=()=>[...home.querySelectorAll('.word > *, .game-menu > button')];
 function cancel(){if(!timeline)return;timeline.kill();timeline=null;for(const el of targets()){el.style.removeProperty('opacity');el.style.removeProperty('transform');}}
 function refresh(){
  const next=document.body.classList.contains('lobby')&&!home.hidden&&home.getClientRects().length>0&&!document.hidden;
  if(!next||!canAnimate()){cancel();visible=next;return;}
  if(visible)return;visible=true;const gsap=globalThis.gsap;if(!gsap)return;
  const elements=targets();
  timeline=gsap.timeline({onComplete:()=>{timeline=null;}});
  timeline.fromTo(elements,{opacity:.76,y:10},{opacity:1,y:0,duration:motionDuration(520)/1000,stagger:Math.min(.045,motionDuration(320)/1000/Math.max(1,elements.length)),ease:'power3.out',clearProps:'opacity,transform'});
 }
 const observer=new MutationObserver(refresh);observer.observe(home,{attributes:true,attributeFilter:['hidden','class']});observer.observe(document.body,{attributes:true,attributeFilter:['class']});observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-motion-speed']});
 document.addEventListener('visibilitychange',refresh);motion.addEventListener('change',refresh);
 home.addEventListener('click',event=>{
  const link=event.target.closest('[data-home-target]');if(!link)return;const button=document.getElementById(link.dataset.homeTarget);
  event.preventDefault();if(!button||button.disabled)return;button.click();
  if(link.dataset.homeCollection==='true')document.getElementById('progress-tab-pens')?.click();
 });
 refresh();
}

// Home-only GSAP choreography and footer routing.
import {motionDuration} from './kinetic-tokens.js';
export function initPentemonHome(){
 const home=document.getElementById('home');if(!home)return;
 let visible=false,timeline=null;
 const title=home.querySelector('#wordmark');if(title&&!title.querySelector('span')){const label=title.textContent;title.replaceChildren(...Array.from(label,c=>{const s=document.createElement('span');s.textContent=c;s.setAttribute('aria-hidden','true');return s;}));}
 const art=home.querySelector('.home-art'),menu=home.querySelector('.game-menu');
 const previews={single:'01 / SOLO · BATTLE THE CPU', 'private-rooms':'02 / ONLINE · PLAY WITH FRIENDS',practice:'03 / LAB · EXPERIMENT FREELY','progress-open':'04 / CAREER · TRACK PROGRESS',learn:'05 / TRAINING · LEARN BY PLAYING','open-config':'06 / OPTIONS · MAKE IT YOURS'};
 function preview(e){const b=e.target.closest('button');if(!art||!b||b.disabled||!previews[b.id])return;art.dataset.preview=previews[b.id];art.dataset.previewMode=b.id;}
 function clearPreview(){if(!art)return;delete art.dataset.preview;delete art.dataset.previewMode;}
 for(const event of ['pointerover','focusin','pointerdown'])menu?.addEventListener(event,preview,{passive:true});
 menu?.addEventListener('pointerleave',clearPreview);menu?.addEventListener('focusout',e=>{if(!menu.contains(e.relatedTarget))clearPreview();});
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 const canAnimate=()=>!motion.matches&&!document.body.classList.contains('reduced')&&document.documentElement.dataset.motionSpeed!=='instant'&&!document.hidden;
 const targets=()=>[...home.querySelectorAll('#wordmark > span, .home-tagline, .game-menu > button')];
 function cancel(){if(!timeline)return;timeline.kill();timeline=null;for(const el of targets()){el.style.removeProperty('opacity');el.style.removeProperty('transform');}}
 function refresh(){
  const next=document.body.classList.contains('lobby')&&!home.hidden&&home.getClientRects().length>0&&!document.hidden;
  if(!next||!canAnimate()){cancel();clearPreview();visible=next;return;}
  if(visible)return;visible=true;const gsap=globalThis.gsap;if(!gsap)return;
  const elements=targets();
  timeline=gsap.timeline({onComplete:()=>{timeline=null;}});
  timeline.fromTo(elements,{opacity:.42,y:9},{opacity:1,y:0,duration:motionDuration(480)/1000,stagger:Math.min(.055,motionDuration(440)/1000/Math.max(1,elements.length)),ease:'power3.out',clearProps:'opacity,transform'});
 }
 const observer=new MutationObserver(refresh);observer.observe(home,{attributes:true,attributeFilter:['hidden','class']});observer.observe(document.body,{attributes:true,attributeFilter:['class']});observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-motion-speed']});
 document.addEventListener('visibilitychange',refresh);motion.addEventListener('change',refresh);
 home.addEventListener('click',event=>{
  const link=event.target.closest('[data-home-target]');if(!link)return;const button=document.getElementById(link.dataset.homeTarget);
  event.preventDefault();if(!button||button.disabled)return;button.click();
 });
 refresh();
}

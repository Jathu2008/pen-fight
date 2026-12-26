// Home-only GSAP choreography and footer routing.
import {motionDuration} from './kinetic-tokens.js';
import {initHomeEasterEggs} from './home-easter-eggs.js';
export function initPentemonHome(){
 const home=document.getElementById('home');if(!home)return;
 let timeline=null,entered=false;
 // Keep the wordmark a single text run: native font kerning and shaping are essential.
 const title=home.querySelector('#wordmark');
 const art=home.querySelector('.home-art'),menu=home.querySelector('.game-menu');
 const previews={single:'01 / SOLO · BATTLE THE CPU', 'private-rooms':'02 / ONLINE · PLAY WITH FRIENDS',practice:'03 / LAB · EXPERIMENT FREELY','progress-open':'05 / CAREER · TRACK PROGRESS',learn:'04 / TRAINING · LEARN BY PLAYING','open-config':'06 / OPTIONS · MAKE IT YOURS'};
 function preview(e){const b=e.target.closest('button');if(!art||!b||b.disabled||!previews[b.id])return;if(art.dataset.previewMode===b.id)return;art.dataset.preview=previews[b.id];art.dataset.previewMode=b.id;}
 function clearPreview(){if(!art)return;delete art.dataset.preview;delete art.dataset.previewMode;}
 for(const event of ['pointerover','focusin','pointerdown'])menu?.addEventListener(event,preview,{passive:true});
 menu?.addEventListener('pointerleave',()=>{if(menu.contains(document.activeElement))preview({target:document.activeElement});else clearPreview();});menu?.addEventListener('focusout',e=>{if(!menu.contains(e.relatedTarget))clearPreview();});
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 const canAnimate=()=>!motion.matches&&!document.body.classList.contains('reduced')&&document.documentElement.dataset.motionSpeed!=='instant'&&!document.hidden;
 const targets=()=>[...home.querySelectorAll('.home-tagline, .game-menu > button')];
 function cancel(){if(!timeline)return;timeline.kill();timeline=null;for(const el of [title,...targets()]){if(!el)continue;el.style.removeProperty('opacity');el.style.removeProperty('transform');el.style.removeProperty('clip-path');}}
 function refresh(){
  const next=document.body.classList.contains('lobby')&&!home.hidden&&home.getClientRects().length>0&&!document.hidden;
  if(!next){cancel();clearPreview();return;}
  const hovered=menu?.querySelector('button:hover');if(hovered)preview({target:hovered});else if(menu?.contains(document.activeElement))preview({target:document.activeElement});
  if(!canAnimate()){cancel();entered=true;return;}
  if(entered)return;
  entered=true;const gsap=globalThis.gsap;if(!gsap)return;
  const elements=targets();
  timeline=gsap.timeline({onComplete:()=>{timeline=null;}});
  if(title)timeline.fromTo(title,{clipPath:'inset(0 100% 0 0)',opacity:.7},{clipPath:'inset(0 0% 0 0)',opacity:1,duration:motionDuration(540)/1000,ease:'power3.out',clearProps:'clipPath,opacity'},0);
  timeline.fromTo(elements,{opacity:.65},{opacity:1,duration:motionDuration(420)/1000,stagger:Math.min(.055,motionDuration(300)/1000/Math.max(1,elements.length)),ease:'power3.out',clearProps:'opacity'},motionDuration(100)/1000);
 }
 const observer=new MutationObserver(refresh);observer.observe(home,{attributes:true,attributeFilter:['hidden','class']});observer.observe(document.body,{attributes:true,attributeFilter:['class']});observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-motion-speed']});
 document.addEventListener('visibilitychange',refresh);motion.addEventListener('change',refresh);
 home.addEventListener('click',event=>{
  const link=event.target.closest('[data-home-target]');if(!link)return;const button=document.getElementById(link.dataset.homeTarget);
  event.preventDefault();if(!button||button.disabled)return;button.click();
 });
 refresh();initHomeEasterEggs(home);
}

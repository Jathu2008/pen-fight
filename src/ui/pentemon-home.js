import {profileMotion} from './performance.js';
// Home-only GSAP choreography and footer routing.
import {motionDuration} from './kinetic-tokens.js';
import {initHomeEasterEggs} from './home-easter-eggs.js';
export function initPentemonHome(){
 const home=document.getElementById('home');if(!home)return;
 let timeline=null,entered=false;
 // Keep the wordmark a single text run: native font kerning and shaping are essential.
 const title=home.querySelector('#wordmark');
 const art=home.querySelector('.home-art'),menu=home.querySelector('.game-menu');
 const previews={single:'01 / SOLO · BATTLE THE CPU', 'private-rooms':'02 / ONLINE · PLAY WITH FRIENDS',practice:'03 / LAB · EXPERIMENT FREELY','progress-open':'04 / CAREER · TRACK PROGRESS','open-config':'05 / OPTIONS · MAKE IT YOURS'};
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
  // The app may be ready before the splash, or the splash may already be gone.
  // Only consume the first entrance when the player can actually see it.
  if(entered||document.getElementById('pf-boot'))return;
  entered=true;const gsap=globalThis.gsap;if(!gsap)return;
  profileMotion('menu');
  const elements=targets();
  timeline=gsap.timeline({onComplete:()=>{timeline=null;}});
  if(title)timeline.fromTo(title,{clipPath:'inset(0 100% 0 0)',opacity:.7},{clipPath:'inset(0 0% 0 0)',opacity:1,duration:motionDuration(700)/1000,ease:'power1.inOut',clearProps:'clipPath,opacity'},0);
  timeline.from(elements,{opacity:.35,duration:motionDuration(460)/1000,stagger:motionDuration(65)/1000,ease:'power2.out',clearProps:'opacity'},motionDuration(120)/1000);
 }
 const observer=new MutationObserver(refresh);observer.observe(home,{attributes:true,attributeFilter:['hidden','class']});observer.observe(document.body,{attributes:true,attributeFilter:['class']});observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-motion-speed']});
 if(document.getElementById('pf-boot'))document.addEventListener('pf-intro-end',refresh,{once:true});
 document.addEventListener('visibilitychange',refresh);motion.addEventListener('change',refresh);
 home.addEventListener('click',event=>{
  const link=event.target.closest('[data-home-target]');if(!link)return;const button=document.getElementById(link.dataset.homeTarget);
  event.preventDefault();if(!button||button.disabled)return;button.click();
 });
 refresh();initHomeEasterEggs(home);
}

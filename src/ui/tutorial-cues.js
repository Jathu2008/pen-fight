// Noninteractive diagrams and completion milestones; the match engine owns every outcome.
const gestures={place:'place',move:'move',flick:'flick',penalty:'flick',power:'target',team:'target',win:'flick'};
const shapes={place:'<path d="M12 29h70v-1H12zM39 8v15m-5-5 5 5 5-5"/><rect class="cue-pen" x="28" y="27" width="24" height="5" rx="2"/>',move:'<rect x="11" y="20" width="24" height="5" rx="2" opacity=".4"/><path d="M33 22h36m-5-5 5 5-5 5" stroke-dasharray="3 3"/><rect class="cue-pen" x="63" y="20" width="24" height="5" rx="2"/>',flick:'<rect x="43" y="10" width="5" height="26" rx="2"/><path d="M43 23H15m5-5-5 5 5 5" stroke-dasharray="3 3"/><circle class="cue-finger" cx="43" cy="23" r="6"/><path d="M51 23h28m-5-5 5 5-5 5"/>',target:'<circle cx="48" cy="23" r="17" stroke-dasharray="3 4"/><circle class="cue-finger" cx="48" cy="23" r="6"/><path d="M48 8v7m0 16v7m-15-15h7m16 0h7"/>'};
export function paintTutorialCue(panel,id,index,total,status){if(!panel)return;panel.dataset.lesson=id;panel.dataset.outcome=status||'active';const milestones=panel.querySelector('#tutorial-milestones'),cue=panel.querySelector('#tutorial-gesture');if(milestones){milestones.replaceChildren(...Array.from({length:total},(_,i)=>{const s=document.createElement('span');s.dataset.state=i<index||i===index&&status==='success'?'complete':i===index?'current':'pending';return s;}));}if(cue){cue.dataset.gesture=gestures[id]||'place';cue.innerHTML=status==='success'?'<svg viewBox="0 0 96 46" fill="none" stroke="currentColor" stroke-width="2"><path d="m34 23 9 9 20-20"/></svg>':'<svg viewBox="0 0 96 46" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+shapes[cue.dataset.gesture]+'</svg>';} }
export function clearTutorialCue(panel){if(!panel)return;delete panel.dataset.lesson;delete panel.dataset.outcome;}

const ghosts=new WeakMap();
const canMove=()=>!document.hidden&&!document.body.classList.contains('reduced')&&document.documentElement.dataset.motionSpeed!=='instant'&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
const mobile=()=>matchMedia('(pointer:coarse), (max-width:640px)').matches;
const touchShapes={
 place:'<rect x="28" y="23" width="38" height="6" rx="3"/><path class="ghost-rotate" d="M22 18a26 14 0 0 1 52 0m-8-3 8 3-4-7"/><circle class="ghost-touch" cx="47" cy="26" r="7"/>',
 move:'<rect x="12" y="23" width="26" height="6" rx="3" opacity=".4"/><path d="M33 26h36m-5-5 5 5-5 5" stroke-dasharray="3 3"/><circle class="ghost-touch ghost-move" cx="25" cy="26" r="7"/>',
 flick:'<rect x="44" y="10" width="6" height="32" rx="3"/><path d="M47 26H15m5-5-5 5 5 5" stroke-dasharray="3 3"/><path d="M53 26h28m-6-6 6 6-6 6"/><circle class="ghost-touch ghost-flick" cx="47" cy="26" r="7"/>',
 target:'<circle cx="48" cy="26" r="17" stroke-dasharray="3 3"/><circle class="ghost-touch" cx="48" cy="26" r="7"/><path d="M48 4v6m0 32v6M26 26h6m32 0h6"/>'};
export function showArenaGhost(panel,id,status){
 const host=document.getElementById('tutorial-arena-ghost'),arena=document.getElementById('arena-container');if(!host||!arena)return;
 ghosts.get(host)?.();host.hidden=true;
 if(status||!mobile())return;
 if(!canMove())return;
 const kind=gestures[id]||'place';host.innerHTML='<svg viewBox="0 0 96 52" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+touchShapes[kind]+'</svg><span>'+({place:'Drag · rotate · confirm',move:'Drag to relocate',flick:'Pull back · release',target:'Tap an eligible pen'}[kind])+'</span>';
 host.hidden=false;let timeout=0;
 const hide=()=>{clearTimeout(timeout);host.hidden=true;arena.removeEventListener('pointerdown',hide,true);document.removeEventListener('visibilitychange',visibility);observer.disconnect();ghosts.delete(host);};
 const visibility=()=>{if(document.hidden)hide();};const observer=new MutationObserver(()=>{if(panel.hidden||!document.body.classList.contains('tutorial-match'))hide();});
 observer.observe(panel,{attributes:true,attributeFilter:['hidden']});observer.observe(document.body,{attributes:true,attributeFilter:['class']});
 arena.addEventListener('pointerdown',hide,{capture:true,passive:true});document.addEventListener('visibilitychange',visibility);timeout=setTimeout(hide,3600);ghosts.set(host,hide);
}
export function dismissArenaGhost(){const host=document.getElementById('tutorial-arena-ghost');if(host){ghosts.get(host)?.();host.hidden=true;}}
const transitions=new WeakMap();
export function transitionTutorialCopy(panel,update){
 const copy=panel.querySelector('.tutorial-copy');const prior=transitions.get(panel);prior?.();if(!copy||panel.hidden||!canMove()||!copy.animate){update();return;}
 const old=copy.getBoundingClientRect(),parent=panel.getBoundingClientRect(),snapshot=copy.cloneNode(true);
 snapshot.className='tutorial-copy pf-tutorial-outgoing';snapshot.setAttribute('aria-hidden','true');snapshot.inert=true;for(const n of snapshot.querySelectorAll('[id]'))n.removeAttribute('id');for(const n of snapshot.querySelectorAll('[role],[aria-live]')){n.removeAttribute('role');n.removeAttribute('aria-live');}
 Object.assign(snapshot.style,{position:'absolute',left:(old.left-parent.left)+'px',top:(old.top-parent.top)+'px',width:old.width+'px',height:old.height+'px',margin:'0',pointerEvents:'none'});panel.append(snapshot);
 update();const out=snapshot.animate([{opacity:1,transform:'translateY(0)'},{opacity:0,transform:'translateY(-5px)'}],{duration:120,easing:'ease-out'});const incoming=copy.animate([{opacity:0,transform:'translateY(4px)'},{opacity:1,transform:'translateY(0)'}],{duration:180,delay:100,fill:'backwards',easing:'ease-out'});
 const cancel=()=>{out.cancel();incoming.cancel();snapshot.remove();transitions.delete(panel);};out.onfinish=()=>snapshot.remove();incoming.onfinish=()=>{snapshot.remove();transitions.delete(panel);};transitions.set(panel,cancel);
}
export function cancelTutorialTransition(panel){transitions.get(panel)?.();}

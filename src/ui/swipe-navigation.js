// Only explicit setup navigation/ruler strips opt in. Never listen on the arena.
export function swipeDirection(dx,dy){return Math.abs(dx)>=32&&Math.abs(dx)>Math.abs(dy)*1.45?(dx<0?1:-1):0;}
export function bindSwipe(host,select){
 if(!host)return;let start=null,suppressUntil=0;
 const reset=()=>{start=null;delete host.dataset.swiping;host.style.removeProperty('--swipe-offset');};
 host.addEventListener('pointerdown',e=>{if(e.pointerType!=='touch'||!e.isPrimary)return;start={id:e.pointerId,x:e.clientX,y:e.clientY};},{passive:true});
 host.addEventListener('pointermove',e=>{if(!start||e.pointerId!==start.id)return;const dx=e.clientX-start.x,dy=e.clientY-start.y;if(Math.abs(dy)>18&&Math.abs(dy)>Math.abs(dx)){reset();return;}if(Math.abs(dx)>9&&Math.abs(dx)>Math.abs(dy)*1.45){host.dataset.swiping='true';host.style.setProperty('--swipe-offset',Math.max(-12,Math.min(12,dx*.2))+'px');}},{passive:true});
 window.addEventListener('pointerup',e=>{if(!start||e.pointerId!==start.id)return;const d=swipeDirection(e.clientX-start.x,e.clientY-start.y);reset();if(d){suppressUntil=performance.now()+450;select(d);}},{passive:true});
 window.addEventListener('pointercancel',e=>{if(start?.id===e.pointerId)reset();},{passive:true});
 host.addEventListener('click',e=>{if(e.detail>0&&performance.now()<suppressUntil){e.preventDefault();e.stopImmediatePropagation();suppressUntil=0;}},true);
}

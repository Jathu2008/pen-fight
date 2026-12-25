const SELECTOR='#settings input[type=range],#power-dock input[type=range],#playback input[type=range],#kinetic-lab input[type=range],#academy input[type=range]';
export function syncRange(input){
 if(!input?.matches?.(SELECTOR))return;
 const min=Number(input.min||0),max=Number(input.max||100),value=input.valueAsNumber;
 const pct=Number.isFinite(value)&&max>min?Math.max(0,Math.min(100,(value-min)/(max-min)*100)):0;
 const next=pct.toFixed(4)+'%';
 if(input.style.getPropertyValue('--pf-range-value')!==next)input.style.setProperty('--pf-range-value',next);
 input.classList.add('pf-expressive-range');
}
export function initExpressiveRanges(){
 const syncAll=root=>root.querySelectorAll(SELECTOR).forEach(syncRange);
 syncAll(document);
 for(const kind of ['input','change','focusin','pointerdown'])document.addEventListener(kind,event=>syncRange(event.target),true);
 const guide=document.getElementById('ga-body');if(guide)new MutationObserver(()=>syncAll(guide)).observe(guide,{childList:true,subtree:true});
 for(const id of ['settings','kinetic-lab','academy','playback']){const node=document.getElementById(id);if(node)new MutationObserver(()=>syncAll(node)).observe(node,{attributes:true,attributeFilter:['open','hidden']});}
}

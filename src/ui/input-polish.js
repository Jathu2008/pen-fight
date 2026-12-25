// Input modality is presentation-only; no preventDefault, blur, or event interception.
export function initInputPolish(){
 const root=document.documentElement;
 const set=value=>{if(root.dataset.pfInput!==value)root.dataset.pfInput=value;};
 document.addEventListener('pointerdown',e=>set(e.pointerType==='touch'?'touch':'pointer'),{capture:true,passive:true});
 document.addEventListener('keydown',e=>{if(!e.metaKey&&!e.ctrlKey&&!e.altKey&& !['Shift','Control','Alt','Meta'].includes(e.key))set('keyboard');},true);
 // A real mouse movement after touch on a hybrid device re-enables hover.
 document.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'&&root.dataset.pfInput==='touch')set('pointer');},{capture:true,passive:true});
}

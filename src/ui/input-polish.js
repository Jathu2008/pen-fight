// Preserve editable selection and keyboard focus while preventing accidental app-chrome selection.
export function initInputPolish(){
 const root=document.documentElement;
 const selectable=node=>{const el=node?.nodeType===1?node:node?.parentElement;return !!el&&(el.isContentEditable||!!el.closest('textarea,input:not([type=range],[type=checkbox],[type=radio],[type=button],[type=submit],[type=reset],[type=file],[type=color]),[data-selectable]'));};
 document.addEventListener('selectstart',e=>{if(!selectable(e.target))e.preventDefault();},{capture:true});
 // Some mobile browsers may still create a selection after a long press.
 document.addEventListener('selectionchange',()=>{const s=window.getSelection();if(s&&!s.isCollapsed&&(!selectable(s.anchorNode)||!selectable(s.focusNode)))s.removeAllRanges();});
 const set=value=>{if(root.dataset.pfInput!==value)root.dataset.pfInput=value;};
 document.addEventListener('pointerdown',e=>set(e.pointerType==='touch'?'touch':'pointer'),{capture:true,passive:true});
 document.addEventListener('keydown',e=>{if(!e.metaKey&&!e.ctrlKey&&!e.altKey&& !['Shift','Control','Alt','Meta'].includes(e.key))set('keyboard');},true);
 // A real mouse movement after touch on a hybrid device re-enables hover.
 document.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'&&root.dataset.pfInput==='touch')set('pointer');},{capture:true,passive:true});
}

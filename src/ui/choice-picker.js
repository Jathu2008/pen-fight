import {symbol} from './symbols.js';
import {installSandboxPicker} from './decorative-fx.js';
import {POWER_META} from '../data/powers.js';
import {iconHTML} from './icons.js';
import {powerKind} from './kinetic-ui.js';
// A searchable, keyboard-friendly Material-style picker. The native select remains
// the single source of truth, including existing cloud preset and room handlers.
let dialog,active=null,returnFocus=null;
function ensure(){
 if(dialog)return dialog;
 dialog=document.createElement('dialog');dialog.id='choice-dialog';dialog.setAttribute('aria-labelledby','choice-title');
 dialog.innerHTML='<div class="choice-sheet"><div class="choice-heading"><h2 id="choice-title"></h2><button id="choice-close" type="button" aria-label="Close selection"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="m6 6 12 12M18 6 6 18"/></svg></button></div><input id="choice-search" type="search" placeholder="Search…" aria-label="Search choices" autocomplete="off"><div id="choice-filters" role="group" aria-label="Power category" hidden></div><div id="choice-items" role="group" aria-label="Available choices"></div><p id="choice-empty" hidden>No matching choices.</p></div>';
 document.body.append(dialog);installSandboxPicker(dialog);
 dialog.querySelector('#choice-close').onclick=()=>dialog.close();
 dialog.addEventListener('close',()=>{const focus=returnFocus;active=null;returnFocus=null;if(focus?.isConnected)focus.focus({preventScroll:true});});
 dialog.addEventListener('keydown',e=>e.stopPropagation());
 dialog.querySelector('#choice-search').oninput=render;
 return dialog;
}
function render(){
 if(!active)return;const {select,detail}=active,q=dialog.querySelector('#choice-search').value.trim().toLowerCase(),list=dialog.querySelector('#choice-items');list.replaceChildren();list.scrollTop=0;
 for(const o of select.options){if(o.hidden||o.disabled)continue;const description=detail?.(o.value)||'',kindLabel=POWER_META[o.value]?powerKind(o.value):'';if(active.kind&&kindLabel!==active.kind)continue;if(q&&!(o.textContent+' '+description+' '+kindLabel).toLowerCase().includes(q))continue;
 const b=document.createElement('button');b.type='button';b.className='choice-item';if(kindLabel)b.dataset.powerKind=kindLabel;b.setAttribute('aria-pressed',String(o.value===select.value));const text=document.createElement('span');text.className='choice-copy';const title=document.createElement('strong');title.textContent=o.textContent;text.append(title);if(description){const sub=document.createElement('small');sub.textContent=description;text.append(sub);}if(POWER_META[o.value]){const symbol=document.createElement('span');symbol.className='kinetic-power-icon';symbol.innerHTML=iconHTML(o.value);b.append(symbol);const kind=document.createElement('small');kind.className='kinetic-kind';kind.textContent=powerKind(o.value);text.append(kind);}b.append(text);const mark=document.createElement('span');mark.className='choice-mark';mark.setAttribute('aria-hidden','true');if(o.value===select.value)mark.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 4 4L19 6"/></svg>';b.append(mark);
 b.onclick=()=>{if(select.disabled||o.disabled)return;select.value=o.value;select.dispatchEvent(new Event('change',{bubbles:true}));dialog.close();};list.append(b);
 }
 dialog.querySelector('#choice-empty').hidden=!!list.childElementCount;
}
export function attachPicker(select,label,detail){
 if(!select)return null;if(select._choicePicker)return select._choicePicker;
 const b=document.createElement('button');b.type='button';b.className='choice-trigger';b.setAttribute('aria-haspopup','dialog');b.setAttribute('aria-label',label);if(select.id)b.id=select.id+'-picker';
 select.classList.add('picker-native');select.tabIndex=-1;select.setAttribute('aria-hidden','true');select.after(b);
 function sync(){const text=select.selectedOptions[0]?.textContent||'Choose…';b.replaceChildren();const title=document.createElement('span');title.textContent=text;const arrow=document.createElement('span');arrow.append(symbol(select.disabled?'lock':'down'));arrow.setAttribute('aria-hidden','true');b.append(title,arrow);b.disabled=select.disabled;b.setAttribute('aria-label',label+': '+text);}
 b.onclick=()=>{if(select.disabled)return;ensure();dialog.dataset.sandbox=String(select.id==='practice-power'&&document.getElementById('practice-tools')?.dataset.mode==='experiment');dialog.dataset.choiceType=select.id==='power-1'?'starting-power':'other';active={select,detail,kind:''};const filters=dialog.querySelector('#choice-filters');const kinds=[...new Set([...select.options].filter(o=>!o.hidden&&!o.disabled&&POWER_META[o.value]).map(o=>powerKind(o.value)))];filters.hidden=kinds.length<2;filters.replaceChildren(...['',...kinds].map(kind=>{const x=document.createElement('button');x.type='button';x.textContent=kind||'All powers';x.setAttribute('aria-pressed',String(!kind));x.onclick=()=>{active.kind=kind;for(const item of filters.children)item.setAttribute('aria-pressed',String(item===x));render();};return x;}));returnFocus=b;dialog.querySelector('#choice-title').textContent=label;dialog.querySelector('#choice-search').value='';render();dialog.showModal();dialog.querySelector('#choice-search').focus();};
 select.addEventListener('change',sync);const observer=new MutationObserver(sync);observer.observe(select,{childList:true,subtree:true,attributes:true,attributeFilter:['disabled','hidden']});select._choicePicker={sync,button:b};sync();return select._choicePicker;
}
export function syncPicker(select){select?._choicePicker?.sync();}

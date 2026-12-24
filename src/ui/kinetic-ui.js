// Shared menu-only inspection and appearance controls. No game RNG, physics or
// network state is mutated; previewing an edition never unlocks or equips it.
import {$,view,game} from '../runtime.js';
import {PEN_TYPES,traits} from '../data/pens.js';
import {artifacts} from '../render/pen-artifacts.js';
import {finishFor,finishes,opticalProfile} from '../render/pen-materials.js';
import {paintPenShowcase} from '../render/pen-showcase.js';
import {definitions} from '../abilities/definitions.js';
import {requestMotionFrame,cancelMotionFrame} from './motion-clock.js';
import {MOTION,boundedScale,backgroundLevel,motionDuration} from './kinetic-tokens.js';
import {environments} from './kinetic-design.js';
import {exhibition} from '../render/artifact-environments.js';
import {POWER_KEYS,POWER_META} from '../data/powers.js';
import {paintScenery} from '../render/arena-scenery.js';
const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
const tiers=['standard','epic','mythic'];
const lore={
 speed:'A comet forged into a writing instrument, built for the first decisive launch.',normal:'A balanced axis around which every duel begins.',heavy:'A monolith of dark armor, unwavering when the arena trembles.',jotter:'A crown that answers victory with a surge of momentum.',safari:'A spectral veil that slips between hostile enchantments.',glyde:'A miniature celestial mechanism that steadies rotation.',white:'An auroral prism carrying the glow of a completed relocation.',gold:'A moonlit blade whose first cut strikes with precision.',mesh:'A protective aegis for the defender at the edge.',reynolds:'A shimmering lens hiding the intent of its next move.',ten:'An astrolabe that rewards a delicate, controlled touch.',silver:'A sceptre whose power endures into the final contest.',spectre:'A spectral vessel that glides through the currents of the desk.',requiem:'A bell that echoes after a surviving impact.',akuru:'An ancient heartwood relic that endures after losing its cap.',nova:'A starforge that rekindles a spark when a penalty descends.'};
export function powerKind(key){if(!definitions[key])return 'Random allocation';if(key==='puppet')return 'Reactive · redirect';if(definitions[key].target==='passive')return 'Passive · automatic';return 'Active · own turn';}
function previewModel(id,tier,capless=false){return {spec:PEN_TYPES[id],tier,capless,player:1,colorPrimary:'#b9a5f5',colorAccent:'#9bd8cc',colorDark:'#302b46'};}
function paint(canvas,id,tier,capless,yaw,roll=0,elevation=43,progress=1,options={}){
 if(!canvas||!PEN_TYPES[id]||!canvas.getClientRects().length)return;
 const c=canvas.getContext('2d');c.clearRect(0,0,canvas.width,canvas.height);if(canvas.id==='ki-model'||canvas.id==='kf-model'||canvas.id==='profile-artifact-preview')exhibition(c,id,tier);
 paintPenShowcase(c,previewModel(id,tier,capless),progress,false,{yaw,roll,elevation,...options});
}
function bindOrbit(canvas,read,draw){
 let pointer=null,frame=0;
 const schedule=()=>{if(!frame)frame=requestMotionFrame(()=>{frame=0;draw();});};
 canvas.addEventListener('pointerdown',e=>{if(e.button!==0||!e.isPrimary)return;pointer={id:e.pointerId,x:e.clientX};canvas.setPointerCapture?.(e.pointerId);});
 canvas.addEventListener('pointermove',e=>{if(pointer?.id!==e.pointerId)return;const state=read();state.yaw+=(e.clientX-pointer.x)*.012;pointer.x=e.clientX;schedule();});
 const end=e=>{if(pointer?.id===e.pointerId)pointer=null;};canvas.addEventListener('pointerup',end);canvas.addEventListener('pointercancel',end);
 return schedule;
}
let inspector,inspection,inspectFrame=0,inspectionMetadata='';
export function openArtifact(id,tier='standard'){
 if(!PEN_TYPES[id])return;
 if(!inspector){
  inspector=make('dialog','kinetic-inspector');inspector.id='kinetic-inspector';inspector.innerHTML='<div class="ki-head"><div><small>ARTIFACT ARCHIVE</small><h2 id="ki-name"></h2></div><button type="button" id="ki-close">Close</button></div><div class="ki-stage"><canvas id="ki-model" width="720" height="250"></canvas></div><div class="ki-editions" role="group" aria-label="Preview edition"><button data-edition="standard" type="button">Standard</button><button data-edition="epic" type="button">Epic</button><button data-edition="mythic" type="button">Mythic</button></div><div class="ki-controls"><label>Orbit <input id="ki-orbit" type="range" min="0" max="360" value="0"></label><label>Axial roll <input id="ki-roll" type="range" min="0" max="360" value="0"></label><label>Camera <input id="ki-camera" type="range" min="35" max="90" value="43"></label><label>Capless <input id="ki-cap" type="checkbox"></label><label>Studio light <input id="ki-light" type="range" min="0" max="360" value="235"></label><label>Compare trait <select id="ki-compare"></select></label></div><p id="ki-environment" class="kinetic-kind"></p><p id="ki-trait"></p><p id="ki-comparison"></p><div id="ki-material" class="ki-metrics"></div><p id="ki-lore"></p><small>Cosmetic preview only. No unlocks or gameplay statistics change.</small>';
  document.body.append(inspector);$('ki-close').onclick=()=>inspector.close();inspector.addEventListener('close',()=>{if(inspectFrame)cancelMotionFrame(inspectFrame);inspectFrame=0;});for(const [id,spec] of Object.entries(PEN_TYPES))$('ki-compare').add(new Option(spec.name,id));$('ki-compare').onchange=()=>drawInspection();
  for(const b of inspector.querySelectorAll('[data-edition]'))b.onclick=()=>{const previous=finishes[finishFor(inspection.id,inspection.tier,'body')].slice(0,2);inspection.tier=b.dataset.edition;drawInspection(true,previous);};
  for(const id of ['ki-orbit','ki-roll','ki-camera','ki-cap','ki-light'])$(id).oninput=()=>{inspection.yaw=Number($('ki-orbit').value)*Math.PI/180;inspection.roll=Number($('ki-roll').value)*Math.PI/180;inspection.elevation=Number($('ki-camera').value);inspection.capless=$('ki-cap').checked;inspection.lightAngle=Number($('ki-light').value);drawInspection();};
  bindOrbit($('ki-model'),()=>inspection,()=>{$('ki-orbit').value=String(Math.round(((inspection.yaw*180/Math.PI)%360+360)%360));drawInspection();});
 }
 inspection={id,tier:tiers.includes(tier)?tier:'standard',yaw:-.12,roll:0,elevation:43,capless:false,lightAngle:235};
 $('ki-orbit').value='0';$('ki-roll').value='0';$('ki-camera').value='43';$('ki-cap').checked=false;$('ki-light').value='235';$('ki-compare').value=id==='normal'?'speed':'normal';
 if(!inspector.open)inspector.showModal();drawInspection();
}
function drawInspection(animate=false,finishFrom=null){
 if(inspectFrame)cancelMotionFrame(inspectFrame);inspectFrame=0;
 const p=inspection;if(!p||!inspector.open)return;
 const metaKey=[p.id,p.tier,$('ki-compare').value].join('/');
 if(metaKey!==inspectionMetadata){inspectionMetadata=metaKey;
 const a=artifacts[p.id],spec=PEN_TYPES[p.id],finish=finishFor(p.id,p.tier,'body'),[rough,metal]=finishes[finish],[trans,ior]=opticalProfile(p.id,p.tier,'body');
 $('ki-name').textContent=p.tier==='mythic'?a.name:spec.name+' · '+p.tier;
 inspector.style.setProperty('--artifact-color','#'+a.core.toString(16).padStart(6,'0'));
 $('ki-environment').textContent=environments[p.id];$('ki-trait').textContent=traits[p.id].join(' · ');const compare=$('ki-compare').value;$('ki-comparison').textContent=PEN_TYPES[compare].name+': '+traits[compare].join(' · ');$('ki-lore').textContent=p.tier==='mythic'?lore[p.id]:'Preview the finish and cap geometry. Select Mythic to explore its artifact identity.';
 for(const b of inspector.querySelectorAll('[data-edition]'))b.setAttribute('aria-pressed',String(b.dataset.edition===p.tier));
 const metrics=$('ki-material');metrics.replaceChildren();for(const [k,v] of [['Finish',finish],['Roughness',Math.round(rough*100)+'%'],['Metallic',Math.round(metal*100)+'%'],['Transmission',Math.round(trans*100)+'%'],['Index',ior.toFixed(2)]]){const m=make('div');m.append(make('small','',k),make('strong','',v));metrics.append(m);}}
 const canvas=$('ki-model'),duration=motionDuration(650);
 const draw=t=>paint(canvas,p.id,p.tier,p.capless,p.yaw,p.roll,p.elevation,1,{lightAngle:p.lightAngle,finishFrom,finishMix:t});
 if(!animate||view.reduced||!duration){draw(1);return;}
 const start=performance.now();function frame(now){inspectFrame=0;if(!inspector.open||document.hidden)return;const t=Math.min(1,(now-start)/duration),u=t*t*(3-2*t);draw(u);if(t<1)inspectFrame=requestMotionFrame(frame);}
 inspectFrame=requestMotionFrame(frame);
}
function homeShowcase(){
 const cover=$('cover');if(!cover)return;
 const hero=make('div','kinetic-feature');hero.innerHTML='<div class="kf-head"><small>FEATURED MYTHIC</small><button type="button" id="kf-next" aria-label="Next featured artifact">↻</button></div><canvas id="kf-model" width="720" height="205" aria-label="Featured artifact preview"></canvas><div class="kf-foot"><div><strong id="kf-name"></strong><small id="kf-trait"></small></div><div class="kf-actions"><button type="button" id="kf-gallery">Gallery</button><button type="button" id="kf-inspect">Inspect →</button></div></div>';cover.append(hero);
 const ids=Object.keys(artifacts);let i=ids.indexOf('nova');if(i<0)i=0;const pose={yaw:-.22};let lastPaint='';
 function draw(){if($('home').hidden||!document.body.classList.contains('lobby')||document.hidden)return;const id=ids[i],a=artifacts[id],stamp=[id,pose.yaw,view.renderer,view.economy].join('/');if(lastPaint===stamp)return;lastPaint=stamp;hero.style.setProperty('--artifact-color','#'+a.core.toString(16).padStart(6,'0'));$('kf-name').textContent=a.name;$('kf-trait').textContent=traits[id][0];paint($('kf-model'),id,'mythic',false,pose.yaw);}
 $('kf-next').onclick=()=>{i=(i+1)%ids.length;pose.yaw=-.22;draw();cover.dispatchEvent(new CustomEvent('kinetic-morph',{bubbles:true,detail:{index:i}}));};$('kf-inspect').onclick=()=>openArtifact(ids[i],'mythic');$('kf-gallery').onclick=()=>{$('progress-open').dataset.openTab='pens';$('progress-open').click();};bindOrbit($('kf-model'),()=>pose,draw);
 const observer=new MutationObserver(()=>{if(!$('home').hidden&&document.body.classList.contains('lobby'))draw();});observer.observe($('home'),{attributes:true,attributeFilter:['hidden']});observer.observe(document.body,{attributes:true,attributeFilter:['class']});document.addEventListener('visibilitychange',()=>{if(!document.hidden)draw();});$('settings').addEventListener('close',draw);draw();
}
function localPref(key,fallback){try{return localStorage.getItem('pf.kinetic.'+key)??fallback;}catch{return fallback;}}
function savePref(key,value){try{localStorage.setItem('pf.kinetic.'+key,String(value));}catch{}}
function settings(){
 const root=document.documentElement,dialog=$('settings');
 const speed=$('motion-speed'),scale=$('ui-scale'),bg=$('background-intensity');
 function apply(){const m=Object.hasOwn(MOTION,speed.value)?speed.value:'balanced',s=boundedScale(scale.value),b=backgroundLevel(bg.value);root.dataset.motionSpeed=m;root.dataset.backgroundIntensity=b;root.style.setProperty('--kinetic-motion',String(MOTION[m]));root.style.setProperty('--kinetic-ui',String(s/100));for(const [k,v] of [['motion',m],['scale',s],['background',b]])savePref(k,v);}
 speed.value=localPref('motion','balanced');scale.value=String(boundedScale(localPref('scale',100)));bg.value=backgroundLevel(localPref('background','normal'));speed.onchange=scale.onchange=bg.onchange=apply;apply();
 const nav=$('settings-nav');for(const b of nav.querySelectorAll('button'))b.onclick=()=>{for(const k of nav.querySelectorAll('button'))k.setAttribute('aria-pressed',String(k===b));for(const section of dialog.querySelectorAll('.settings-group'))section.hidden=b.dataset.section!=='all'&&section.id!==b.dataset.section;preview();};
 function preview(){if(!dialog.open)return;paint($('settings-pen-preview'),'nova','mythic',false,-.22,0,view.elevation||45,1,{lightAngle:view.lighting==='classic'?235:190});}
 dialog.addEventListener('change',preview);new MutationObserver(preview).observe(dialog,{attributes:true,attributeFilter:['open']});
}
function initLabPreview(){
 const dialog=$('kinetic-lab');if(!dialog)return;const canvas=$('kl-model'),effect=$('kl-effect'),model=$('kl-model-select'),tier=$('kl-edition');
 for(const [id,spec] of Object.entries(PEN_TYPES))model.add(new Option(spec.name,id));for(const k of POWER_KEYS)effect.add(new Option(POWER_META[k].name,k));
 const draw=()=>{if(!dialog.open)return;const c=canvas.getContext('2d');c.clearRect(0,0,canvas.width,canvas.height);paintScenery(c,canvas.width,canvas.height,{key:effect.value,x:canvas.width*.5,y:canvas.height*.5},Number($('kl-phase').value)/100,{gpu:view.renderer==='25d',low:view.economy});paintPenShowcase(c,previewModel(model.value,tier.value,$('kl-cap').checked),1,false,{lightAngle:Number($('kl-light').value)});$('kl-detail').textContent=traits[model.value].join(' · ')+' · '+finishFor(model.value,tier.value,'body');};
 $('practice-visuals').onclick=()=>{model.value=$('practice-model').value;tier.value=$('practice-edition').value;effect.value=$('practice-power').value;dialog.showModal();draw();};
 $('kl-close').onclick=()=>dialog.close();dialog.addEventListener('input',draw);dialog.addEventListener('change',draw);
}
export function initKineticUI(){
 homeShowcase();settings();initLabPreview();
 const favorite=$('profile-artifact');for(const [id,spec] of Object.entries(PEN_TYPES))favorite.add(new Option(spec.name,id));const stored=localPref('showcase','nova');favorite.value=PEN_TYPES[stored]?stored:'nova';const showFavorite=()=>{savePref('showcase',favorite.value);paint($('profile-artifact-preview'),favorite.value,'mythic',false,-.22);$('profile-artifact-name').textContent=artifacts[favorite.value].name;};favorite.onchange=showFavorite;new MutationObserver(()=>{if($('account-dialog').open&&$('profile-artifact-preview').getClientRects().length)showFavorite();}).observe($('account-dialog'),{attributes:true,attributeFilter:['open']});new MutationObserver(()=>{if($('account-dialog').open&&!$('account-profile').hidden&&!$('account-panel-profile').hidden)showFavorite();}).observe($('account-profile'),{attributes:true,attributeFilter:['hidden']});new MutationObserver(()=>{if($('account-dialog').open&&!$('account-panel-profile').hidden)showFavorite();}).observe($('account-panel-profile'),{attributes:true,attributeFilter:['hidden']});
 $('pen-inspect').onclick=()=>{const tier=[...$('editions').children].find(b=>b.getAttribute('aria-pressed')==='true')?.dataset.tier||'standard';openArtifact($('select-p1-pen').value,tier);};
 $('roster-toggle').onclick=()=>{const strip=document.querySelector('.initiative-strip'),collapsed=strip.classList.toggle('kinetic-collapsed');$('roster-toggle').setAttribute('aria-expanded',String(!collapsed));$('roster-toggle').textContent=collapsed?'Show roster':'Hide roster';};
 // Touch glow is brief and does not move or intercept any control.
 const home=$('home');home.addEventListener('pointerdown',e=>{const b=e.target.closest('.game-menu>button');if(!b||e.pointerType!=='touch'||view.reduced)return;const r=b.getBoundingClientRect();b.style.setProperty('--pf-glow-x',e.clientX-r.left+'px');b.style.setProperty('--pf-glow-y',e.clientY-r.top+'px');b.classList.add('kinetic-touch');},{passive:true});
 home.addEventListener('pointerup',()=>home.querySelectorAll('.kinetic-touch').forEach(b=>b.classList.remove('kinetic-touch')),{passive:true});home.addEventListener('pointercancel',()=>home.querySelectorAll('.kinetic-touch').forEach(b=>b.classList.remove('kinetic-touch')),{passive:true});
 $('boot-stage').textContent='Interface ready';$('boot-progress').value=3;
}

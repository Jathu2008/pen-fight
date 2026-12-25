// Illustrative, never used by match placement or physics.
import {validCount,teamMode,teamFor} from '../game/modes.js';
export const FORMATION_COLORS=Object.freeze(['#86b77c','#7b9ec9','#d39b70','#b79bcf','#71b5b3','#d6c36b']);
export function formation(mode,count){if(!validCount(mode,count,true))return [];const team=teamMode(mode);return Array.from({length:count},(_,i)=>{const a=2*Math.PI*i/count-Math.PI/2;return {id:i+1,team:teamFor(mode,i+1),x:150+103*Math.cos(a),y:62+39*Math.sin(a),angle:a*180/Math.PI+90,color:team?FORMATION_COLORS[Math.floor(i/2)]:i===0?'var(--action)':'var(--secondary)'};});}
const NS='http://www.w3.org/2000/svg';
const motion=()=>!document.hidden&&!document.body.classList.contains('reduced')&&document.documentElement.dataset.motionSpeed!=='instant'&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
function svgNode(tag,attrs={}){const node=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);return node;}
export function paintFormation(svg,caption,mode,count){
 if(!svg||!caption)return;const key=mode+'/'+count;if(svg.dataset.key===key)return;svg.dataset.key=key;
 const points=formation(mode,count),team=teamMode(mode);
 if(!svg.querySelector('.formation-base')){
  svg.replaceChildren(svgNode('rect',{class:'formation-base',x:21,y:9,width:258,height:106,rx:5,fill:'var(--surface)',stroke:'var(--border)'}),svgNode('g',{class:'formation-links'}),svgNode('g',{class:'formation-pens'}),svgNode('text',{class:'formation-label',x:150,y:66,'text-anchor':'middle',fill:'var(--text)','font-size':10,'font-family':'monospace'}));
 }
 const host=svg.querySelector('.formation-pens'),links=svg.querySelector('.formation-links');
 const ids=new Set(points.map(p=>String(p.id)));
 for(const node of [...host.children])if(!ids.has(node.dataset.seat))node.remove();
 const animations=motion()&&svg.getClientRects().length>0;
 for(const p of points){
  let node=host.querySelector('[data-seat="'+p.id+'"]');const fresh=!node;
  if(fresh){node=svgNode('g',{class:'formation-pen','data-seat':p.id});const pen=svgNode('g',{class:'formation-pen-body'});pen.append(svgNode('rect',{x:-3.5,y:-11,width:7,height:22,rx:2}),svgNode('path',{d:'M-3 11 L0 15 L3 11',fill:'var(--secondary)'}));node.append(pen,svgNode('circle',{r:8,fill:'none'}));host.append(node);}
  const pen=node.firstElementChild;pen.firstElementChild.setAttribute('fill',p.color);node.lastElementChild.setAttribute('stroke',p.id===1?'var(--action)':'none');
  const target='translate('+p.x+'px,'+p.y+'px)',angle='rotate('+p.angle+'deg)';
  const old=animations&&!fresh?getComputedStyle(node).transform:'none',oldAngle=animations&&!fresh?getComputedStyle(pen).transform:'none';
  for(const a of [...node.getAnimations(),...pen.getAnimations()])a.cancel();
  node.style.transform=target;pen.style.transform=angle;
  if(animations&&node.animate){if(fresh)node.animate([{opacity:0,transform:'translate(150px,62px)'},{opacity:1,transform:target}],{duration:320,easing:'cubic-bezier(.22,1,.36,1)'});else if(old!=='none'){node.animate([{transform:old},{transform:target}],{duration:320,easing:'cubic-bezier(.22,1,.36,1)'});if(oldAngle!=='none')pen.animate([{transform:oldAngle},{transform:angle}],{duration:320,easing:'cubic-bezier(.22,1,.36,1)'});}}
 }
 links.replaceChildren(...(team?points.filter(p=>p.id%2).map(p=>{const q=points[p.id];return svgNode('path',{d:'M'+p.x+' '+p.y+' L'+q.x+' '+q.y,stroke:p.color,'stroke-dasharray':'3 3',opacity:.65});}):[]));
 if(animations&&links.animate){for(const a of links.getAnimations())a.cancel();links.animate([{opacity:0},{opacity:1}],{duration:320,easing:'ease-out'});}
 svg.querySelector('.formation-label').textContent=team?count/2+' TEAMS':count+' PENS';
 svg.setAttribute('aria-label',count+' pens'+(team?', '+count/2+' teams of two':'')+', illustrative layout only');
 caption.textContent='1 human · '+(count-1)+' CPU'+(team?' · paired colours identify teams':'')+' · illustrative layout';
}
export function bindRulerKeys(group){group.addEventListener('keydown',e=>{if(!['ArrowRight','ArrowLeft','ArrowUp','ArrowDown','Home','End'].includes(e.key))return;const buttons=[...group.querySelectorAll('button:not(:disabled)')],i=buttons.indexOf(e.target);if(i<0)return;e.preventDefault();const next=e.key==='Home'?0:e.key==='End'?buttons.length-1:Math.max(0,Math.min(buttons.length-1,i+(['ArrowRight','ArrowDown'].includes(e.key)?1:-1)));buttons[next].click();buttons[next].focus({preventScroll:true});});}

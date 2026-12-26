import {palettes} from './palettes.js';
// Cloud data contains only preferences and a bounded solo preset, never room tokens.
const allowed=(v,list,fallback)=>list.includes(v)?v:fallback;
const ratio=(v,fallback)=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=1?v:fallback;
export function cleanSettings(raw={}){
 if(!raw||typeof raw!=='object')raw={};
 const p=raw.play||{}, volumes=p.volumes||{}, s=raw.solo||{};
 const str=(v,max=32)=>typeof v==='string'&&v.length<=max?v:'';
 return {palette:allowed(raw.palette,palettes,undefined),theme:allowed(raw.theme,['system','light','dark'],'system'),play:{quality:allowed(p.quality,['auto','high','low'],'auto'),reduced:typeof p.reduced==='boolean'?p.reduced:false,muted:typeof p.muted==='boolean'?p.muted:false,volume:ratio(p.volume,.8),volumes:{gameplay:ratio(volumes.gameplay,1),cinematics:ratio(volumes.cinematics,1),ui:ratio(volumes.ui,1)}},solo:{mode:str(s.mode),seats:str(s.seats),pen:str(s.pen),power:str(s.power),difficulty:str(s.difficulty),desk:str(s.desk),tier:str(s.tier)}};
}
export const cleanName=(v)=>[...String(v||'').trim().normalize('NFC')].slice(0,24).join('')||'Player';
export function safeAvatar(v){
 if(typeof v!=='string'||v.length>18000)return null;
 if(/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v))return v;
 try{const u=new URL(v);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&/(^|\.)googleusercontent\.com$/.test(u.hostname)?u.href:null;}catch{return null;}
}

export function passwordRating(value){const p=String(value||'');if(!p)return 0;if(p.length<8)return 1;return Math.min(4,2+Number(p.length>=12)+Number(p.length>=16));}
export function cleanPresetName(value){return [...String(value||'').trim().normalize('NFC')].slice(0,32).join('');}
export function cleanPresetRow(row){const slot=Number(row?.slot),name=cleanPresetName(row?.name);if(!Number.isInteger(slot)||slot<1||slot>5||!name)return null;return {slot,name,preset:cleanSettings({solo:row.preset}).solo};}

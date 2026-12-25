// All data is presentation-only. No private targets, hidden positions or gameplay RNG.
import {outcomeIntensity} from './cast-outcome.js';
import {publicScenery,scenery,sceneryKey,envelope} from './power-scenery.js';
import {deskPoint} from './projection.js';
export const lightProfiles=Object.freeze({
 rain:{ambient:.88,tint:[.79,.92,1],key:[-.55,-.42],reflect:.72},
 night:{ambient:.64,tint:[1,.76,.48],key:[-.65,-.45],reflect:.28},
 walnut:{ambient:.87,tint:[1,.88,.73],key:[-.48,-.60],reflect:.25},
 classroom:{ambient:.94,tint:[1,.96,.85],key:[-.40,-.55],reflect:.18},
 worn:{ambient:.89,tint:[1,.90,.79],key:[-.46,-.52],reflect:.14},
 oak:{ambient:.93,tint:[1,.93,.82],key:[-.42,-.64],reflect:.27},
 formica:{ambient:.91,tint:[.86,1,.91],key:[-.47,-.48],reflect:.31},
 glass:{ambient:.94,tint:[.77,.97,1],key:[-.52,-.5],reflect:.85},
 exam:{ambient:.97,tint:[1,.96,.86],key:[-.34,-.58],reflect:.16},
 mat:{ambient:.87,tint:[.83,1,.92],key:[-.45,-.52],reflect:.08},
 lab:{ambient:.92,tint:[.84,.91,1],key:[-.48,-.45],reflect:.44},
 planks:{ambient:1,tint:[1,.92,.72],key:[-.70,-.4],reflect:.12}
});
const rgb=s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16)/255);
export function lightingFrame(state,clock,v){
 const profile=lightProfiles[state?.surface?.kind]||lightProfiles.formica;
 const disabled=v.lighting==='classic',low=!!v.economy;
 const active=disabled||v.reduced?[]:publicScenery(state?.casts||[],clock).slice(-(low?1:2));
 const lights=active.map(e=>{
  const theme=scenery[sceneryKey(e)],t=(clock-e.start)/e.duration;
  return {x:e.x/v.DESK_W,y:e.y/v.DESK_H,color:rgb(theme[2]),strength:envelope(t)*.85*(e.weak?.58:1)*outcomeIntensity(e)};
 });
 const key=v.vertical?[-profile.key[1],profile.key[0]]:profile.key;
 return {ambient:disabled?1:profile.ambient,tint:disabled?[1,1,1]:profile.tint,
  key:disabled?[-.45,-.61]:key,reflect:disabled?0:profile.reflect,lights,low,disabled};
}
// In world-relative UV. The shader uses the same attenuation function.
export function lightAt(frame,x,y){
 const out=[0,0,0];
 for(const l of frame.lights){const d=(x-l.x)**2+(y-l.y)**2,a=l.strength/(1+14*d);for(let i=0;i<3;i++)out[i]+=l.color[i]*a;}
 return out;
}
export function penLighting(frame,v,t){
 const d=v.pixelRatio||1,p=deskPoint(v,t.e/d-v.offsetX,t.f/d-v.offsetY);
 return {uv:[p.x/v.DESK_W,p.y/v.DESK_H],power:lightAt(frame,p.x/v.DESK_W,p.y/v.DESK_H)};
}

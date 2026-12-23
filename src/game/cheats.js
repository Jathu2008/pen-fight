// Session-only Experimentation presets. Never persist, sync, or send to a room.
// Only allowlisted values are accepted, not arbitrary commands or code execution.
export const CHEAT_CODES=Object.freeze([
 ['FOURPLAY','Four-pen arena',{count:4}],
 ['SIXPACK','Six-pen arena',{count:6}],
 ['FULLHOUSE','Ten-pen arena',{count:10}],
 ['MIRROR','Every pen has the selected starting power',{powers:'mirror'}],
 ['CLONES','Every pen uses your selected model',{models:'mirror'}],
 ['HOTSEAT','Manually control every pen',{control:'manual'}],
 ['BOSSMODE','Use the existing Hard CPU difficulty',{difficulty:'expert'}],
 ['MYTHIC','Preview Mythic pen editions for this experiment',{tier:'mythic'}],
 ['NIGHTSHIFT','Play on the existing night study desk',{surface:'night'}],
 ['RESET','Clear all sandbox modifiers',null]
].map(([code,description,patch])=>Object.freeze({code,description,patch:patch?Object.freeze(patch):null})));
const defaults=Object.freeze({count:10,powers:'varied',models:'varied',control:'cpu',difficulty:'hard',tier:null,surface:null});
let settings={...defaults};
export function cheatSettings(){return {...settings};}
export function activeCheats(){return CHEAT_CODES.filter(c=>c.patch&&Object.entries(c.patch).every(([k,v])=>settings[k]===v&&defaults[k]!==v)).map(c=>c.code);}
export function applyCheat(input){
 if(typeof input!=='string'||input.length>64)return null;
 const code=input.trim().toUpperCase(),entry=CHEAT_CODES.find(c=>c.code===code);
 if(!entry)return null;
 settings=entry.patch?{...settings,...entry.patch}:{...defaults};return entry;
}
export function experimentPlan(key,model,types,powers,options=cheatSettings()){
 const count=[4,6,10].includes(options.count)?options.count:10;
 const ids=Array.from({length:count},(_,i)=>i+1),rivals=powers.filter(k=>k!==key);
 const models=[model,...types.filter(k=>k!==model).slice(0,count-1)];
 return {ids,models:options.models==='mirror'?ids.map(()=>model):models,
 hand:Object.fromEntries(ids.map((id,i)=>[id,i===0||options.powers==='mirror'?key:rivals[(i-1)%rivals.length]])),
 manual:options.control==='manual',difficulty:options.difficulty==='expert'?'expert':'hard',
 tier:options.tier==='mythic'?'mythic':null,surface:options.surface==='night'?'night':null};
}

const allowed=new Set(['ping','sync','role','select','ready','settings','start','rematch','restart','transfer-host','kick','place','relocate','return','flick','cast','bind','hold','bend','escape','lab-start','lab-reset','lab-end','lab-manual','lab-step','lab-turn','lab-edit','lab-cataclysm']);
const integer=n=>Number.isSafeInteger(n)&&n>=0;
const finite=n=>typeof n==='number'&&Number.isFinite(n);
export function validEnvelope(cmd){
 if(!cmd||typeof cmd!=='object'||Array.isArray(cmd)||typeof cmd.type!=='string'||!allowed.has(cmd.type))return false;
 if(Object.keys(cmd).length>16||Object.keys(cmd).some(k=>['__proto__','prototype','constructor'].includes(k)))return false;
 if(cmd.matchId!==undefined&&(typeof cmd.matchId!=='string'||!(/^[a-f0-9]{8}$/).test(cmd.matchId)))return false;
 if(cmd.seq!==undefined&&!integer(cmd.seq))return false;
 if(cmd.reactionId!==undefined&&!integer(cmd.reactionId))return false;
 for(const key of ['x','y','angle','strength','offset','lateral','degrees'])if(cmd[key]!==undefined&&!finite(cmd[key]))return false;
 if(['transfer-host','kick'].includes(cmd.type)&&(typeof cmd.target!=='string'||!/^[a-f0-9]{32}$/.test(cmd.target)))return false;
 if(cmd.type==='cast'){
   if(!integer(cmd.slot)||cmd.slot>31||typeof cmd.area!=='boolean'||!Array.isArray(cmd.ids)||cmd.ids.length>2||cmd.ids.some(id=>!integer(id)||id<1||id>12)||new Set(cmd.ids).size!==cmd.ids.length||!Array.isArray(cmd.moves)||cmd.moves.length>2)return false;
   if(cmd.moves.some(x=>!x||typeof x!=='object'||Array.isArray(x)||Object.keys(x).some(k=>!['id','x','y'].includes(k))||!finite(x.x)||!finite(x.y)||(x.id!==undefined&&(!integer(x.id)||x.id<1||x.id>12))))return false;
 }
 return true;
}
export function syncAllowed(a,now){if(Number.isFinite(a.lastSync)&&now-a.lastSync<1000)return false;a.lastSync=now;return true;}

// Experimentation only. No persistent storage or competitive match state.
export const MAX_CHECKPOINTS=6;
export function sandboxSpeed(state,network){return !network&&state?.experiment&&[.25,.5,1].includes(state.sandboxSpeed)?state.sandboxSpeed:1;}
export function stableCheckpoint(s){return !!(s?.experiment&&!s.network&&s.phase==='aim'&&!s.drag?.active&&!s.edit&&!s.controlledPlayer&&!s.pendingPower&&!s.pens.some(p=>!p.eliminated&&(p.tip||Math.hypot(p.vx||0,p.vy||0)>.01||Math.abs(p.omega||0)>.01)));}
export function saveCheckpoint(history,state,clock){
 if(!stableCheckpoint(state))return false;
 const copy=structuredClone(state);copy.particles=[];copy.fxBolts=[];copy.casts=[];copy.drag={active:false};copy.messages=[];copy.toastUntil=0;
 history.push({state:copy,clock});if(history.length>MAX_CHECKPOINTS)history.shift();return true;
}
export function takeCheckpoint(history){return history.pop()||null;}

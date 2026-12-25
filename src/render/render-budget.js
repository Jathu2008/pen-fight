// Conservative visual culling: no game-state or hitbox mutation.
// Falling, tipping, relocating, active cinematics and non-finite poses are never culled.
export function visibleInFrame(p,view,screen){
 if(p.eliminated||p.tip||p.visualLift||p.entrance!=null||!Number.isFinite(screen.x)||!Number.isFinite(screen.y))return true;
 const pad=Math.max(72,(p.spec.length+24)*view.scale+Math.hypot(p.vx||0,p.vy||0)*view.scale*4);
 const x=screen.x+view.offsetX,y=screen.y+view.offsetY;
 return x>=-pad&&x<=view.sceneWidth+pad&&y>=-pad&&y<=view.sceneHeight+pad;
}
export function timingTier({load=0,slow=0,fast=0},ms,low,online,lean){
 const average=load?.92*load+.08*ms:ms;
 const next={load:average,slow:average>(online?22:24)?slow+1:0,fast:average<18?fast+1:0};
 return {...next,change:!low&&next.slow>(online?12:18)?true:low&&!lean&&next.fast>180?false:null};
}

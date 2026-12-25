// Network presentation only: capped playback, sampled simulation time, never authoritative physics.
export const motionMs=ticks=>Math.min(3000,Math.max(120,(ticks||0)*1000/120));
export const angleLerp=(a,b,u)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*u;
export function sampleAt(frames,ticks,progress){
 if(!frames?.length)return null;
 const n=frames.length-1,t=Array.isArray(ticks)&&ticks.length===frames.length?ticks:null;
 const target=Math.max(0,Math.min(1,progress))*(t?t[n]:n);
 let i=0;while(i<n-1&&(t?t[i+1]:i+1)<=target)i++;
 const a=t?t[i]:i,b=t?t[Math.min(i+1,n)]:Math.min(i+1,n);
 return {a:frames[i],b:frames[Math.min(i+1,n)],u:b>a?Math.max(0,Math.min(1,(target-a)/(b-a))):1};
}
export function samplePen(p,a,b,u){
 if(!a||!b)return;
 // Invisible and elimination boundaries are discrete. No interpolation through the desk.
 const near=u>=1?b:a;
 if(near[0]==null){p.invisibleTurns=1;return;}
 p.invisibleTurns=0;
 const sameEpoch=a.length>10&&b.length>10?a[10]===b[10]:Math.hypot(b[0]-a[0],b[1]-a[1])<400;
 const continuous=a[0]!=null&&b[0]!=null&&!a[3]&&sameEpoch;
 const mix=(i)=>continuous&&Number.isFinite(a[i])&&Number.isFinite(b[i])?a[i]+(b[i]-a[i])*u:near[i];
 p.x=mix(0);p.y=mix(1);p.angle=continuous?a[2]+(b[2]-a[2])*u:near[2];
 const out=!!near[3],fall=out&&!p.eliminated;
 if(fall){p.fallProgress=0;p.fall={vx:near[4]??p.vx??0,vy:near[5]??p.vy??0,spin:near[6]??p.omega??0};}
 if(!out)p.fallProgress=0;p.eliminated=out;
 if(near.length>=10){
   p.vx=mix(4);p.vy=mix(5);p.omega=mix(6);p.rollAngle=mix(7);p.capless=!!near[8];
   const tip=near[9];p.tip=tip?{x:tip[0],y:tip[1],nx:tip[2],ny:tip[3],pitch:tip[4],rate:tip[5]}:null;
   if(continuous&&a[9]&&b[9])for(const [i,key] of ['x','y','nx','ny','pitch','rate'].entries())p.tip[key]=a[9][i]+(b[9][i]-a[9][i])*u;
 }
 return fall;
}
export function liveCasts(casts,clock){return(casts||[]).filter(f=>clock-f.start<f.duration||clock<(f.showUntil||0)).slice(-64);}
export function newCast(f,clock,reduced,serial){return {...f,start:clock,duration:f.mastery?(reduced?650:1050):reduced?950:f.to?2520:2100,turnSerial:serial,...(f.radius?{showUntil:clock+2700}:{})};}

export function visualAction(last,seq){return !!last&&(last.actionSeq===undefined||last.actionSeq===seq);}
export function queueSnapshot(pending,incoming,matchId,seq){const m=incoming?.roomValue?.match;if(!incoming?.connected||m?.id!==matchId||m.reaction||m.cinematic||m.seq!==seq+1)return null;if(pending&&Number(pending.roomValue.revision||0)>Number(incoming.roomValue.revision||0))return pending;return incoming;}

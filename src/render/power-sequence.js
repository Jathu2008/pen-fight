// Pure presentation clock. No queues that can delay simulation or expire late.
// The first 360 ms is a short spatial reveal, then the board remains visible.
export function powerSequence(event,clock,busy=false,anime=false){
 const age=clock-event.start,duration=event.duration;
 if(!(duration>0)||age<0||age>=duration)return null;
 const animeMs=anime?Math.min(1050,duration*.5):0;
 const offset=anime&&!busy?Math.min(650,duration*.31):0;
 const intro=Math.min(360,duration*.24);
 const lead=Math.max(0,Math.min(1,(age-offset)/intro));
 const groundStart=busy?0:offset+intro*.56;
 const release=Math.max(0,Math.min(1,(age-(anime?groundStart:intro))/(duration-(anime?groundStart:intro))));
 return {intro:lead,arena:release,manifest:age>=offset&&age<offset+intro&&!busy,
  anime:animeMs>0&&age<animeMs?age/animeMs:null,
  // If an immediate input interrupts the reveal, let scenery show immediately.
  scenery:busy?Math.max(release,Math.min(.24,age/duration)):release,
  title:age<Math.min(1000,duration)*.92&&!busy};
}
export function actionBusy(s,keyboard=false){
 return !!(s.drag?.active||s.edit||keyboard||['moving','ai_move','ai_lineup','melter_escape','select_target','gravity_pick','collab_move','redirect','placement'].includes(s.phase));
}
// Spatial choreography families. Visual geometry has no collision or range.
const families=[
  0,1,2,3,4,5,5,6,3,7,0,6,7,3,0,0,2,7,5,4,5,2,3,4,1,7,2,1,2,2,0,7,5
];
export function manifestationFamily(mode){return families[mode]??0;}
export function spatialPoint(i,count,t,mode){
 const family=manifestationFamily(mode),u=i/count,phase=u*Math.PI*2;
 const speed=(mode%5)*.13+1,a=phase+t*speed*2.3;
 const wave=Math.sin(Math.PI*t),j=((i*73+19)%97)/97;
 let r=22+100*t,z=8+52*wave*(.4+.6*j),theta=a;
 if(family===1){r=28+74*(1-t)+18*Math.sin(phase*3);theta=phase-t*5;z=12+38*wave*j;}
 if(family===2){r=36+36*(i%3);theta=phase+t*(mode%2?-3:3);z=7+23*(i%3)*wave;}
 if(family===3){theta=phase*.35+(i%2)*Math.PI; r=24+104*t*j;z=14+60*wave*Math.abs(Math.sin(phase*3));}
 if(family===4){r=32+55*j;theta=phase+t*.5;z=8+82*t*j;}
 if(family===5){r=16+58*j;theta=phase+t*4;z=12+68*t+14*Math.sin(phase*2);}
 if(family===6){r=25+78*j;theta=phase;z=10+38*wave*j;}
 if(family===7){r=45+18*(i%3);theta=phase+t*1.1;z=8+55*wave*Math.sin(Math.PI*u);}
 return [r*Math.cos(theta),r*Math.sin(theta),z];
}

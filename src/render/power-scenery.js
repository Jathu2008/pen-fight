// Cosmetic motifs, independent of power ranges, target selection and simulation.
// [shader mode, CSS base, highlight, density, travel]. Every power has its own motif.
export const scenery=Object.freeze({
 phoenix:[0,'#541b23','#ffbc68',12,1], infinity:[1,'#222d75','#a4c6ff',8,-1],
 rewind:[2,'#51304e','#ffe4ab',14,-1], puppet:[3,'#502039','#ffb4d4',9,1],
 zero:[4,'#1a5066','#b4fff1',9,1], reaper:[5,'#1e3333','#acdf91',7,-1],
 exchange:[6,'#45315d','#ffe2a8',9,1], erasure:[7,'#324b5b','#e9fcff',11,-1],
 dimension:[8,'#221a55','#99dcff',6,1], pandora:[9,'#692a50','#ffdf8d',7,1],
 berserker:[10,'#641f24','#ff9763',8,1], silencer:[11,'#344253','#ffb7ad',10,-1],
 freezer:[12,'#285a91','#e0fcff',12,1], thunder:[13,'#644128','#ffe479',8,1],
 thunderburst:[14,'#3b407e','#d4edff',11,1], melter:[15,'#6a251e','#ffbb59',7,1],
 timeturner:[16,'#594027','#ffda8d',12,-1], shield:[17,'#2d4c70','#b6faff',10,1],
 invisible:[18,'#1f4d4d','#a7ffe2',7,-1], sleeper:[19,'#403965','#f8dfba',7,1],
 telesoul:[20,'#462563','#d6b7ff',9,1], ringstealer:[21,'#4b284e','#ffdc91',9,-1],
 headstealer:[22,'#642938','#ffd09e',7,1], collaboration:[23,'#2a5e53','#fff0b7',8,1],
 polarity:[24,'#47355e','#ffcfa3',10,1], anchor:[25,'#254b64','#c2ffed',8,-1],
 hypnosis:[26,'#642246','#ffb5e0',10,1], blackhole:[27,'#21192f','#ffc078',9,-1],
 borrowed:[28,'#32555a','#ffbc85',12,1], roulette:[29,'#593044','#ffe38e',8,1],
 cataclysm:[30,'#451b37','#fff0b2',12,1], block:[31,'#23465d','#c4faff',8,1],
 return:[32,'#28545a','#b8ffec',7,1],
});
export function publicScenery(events,clock){
 return events.filter(e=>!e.to&&!e.mastery&&scenery[e.key]&&Number.isFinite(e.x)&&Number.isFinite(e.y)&&e.duration>0&&clock>=e.start&&clock-e.start<e.duration).slice(-2);
}
export function sceneryKey(e){return e.key==='pandora'&&e.stolen==='cataclysm'?'cataclysm':e.key;}
export function envelope(t){return Math.sin(Math.PI*Math.max(0,Math.min(1,t)))**.8;}
export function motif(mode,x,y,t,density,travel){
 const r=Math.hypot(x,y),a=Math.atan2(y,x),u=t*travel;
 // Continuous patterns with distinct spatial topology and timing.
 switch(mode){
 case 0:return Math.sin(12*x+4*Math.sin(8*y-u*7)+u*12);
 case 1:return Math.sin(19*Math.log(1+r*4)-u*7);
 case 2:return Math.cos(a*12+u*9)*Math.sin(r*20+u*5);
 case 3:return Math.sin(x*19+Math.sin(y*4+u*4)*3);
 case 4:return Math.cos(x*11-u*4)*Math.cos(y*11+u*3);
 case 5:return Math.sin(a*3-r*9+u*5);
 case 6:return Math.cos(a*5+r*14-u*8);
 case 7:return Math.cos(Math.floor(y*18)*2.4+Math.floor(x*14)+u*8);
 case 8:return Math.cos((x+y)*17+Math.sin((x-y)*9)*2-u*6);
 case 9:return Math.cos(x*15-u*5)*Math.sin(y*15+u*3);
 case 10:return Math.sin((x-y)*16+Math.sin(y*8)*2-u*10);
 case 11:return Math.cos(y*25+u*6)*Math.cos(x*5);
 case 12:return Math.cos(a*6)*Math.cos(r*23-u*4);
 case 13:return Math.sin(x*21+Math.sin(y*13+u*8)*4);
 case 14:return Math.cos(r*31-u*17)*Math.cos(a*7);
 case 15:return Math.sin(x*13+Math.sin(y*15-u*4)*2)*Math.cos(y*9);
 case 16:return Math.cos(a*12+u*5)*Math.cos(r*27-u*4);
 case 17:return Math.cos(x*17)*Math.cos((x*.5+y*.866)*17)*Math.cos((x*.5-y*.866)*17);
 case 18:return Math.sin(y*15+Math.sin(x*5-u*5)*2);
 case 19:return Math.cos(x*10+Math.sin(y*8+u*2))*Math.cos(y*10);
 case 20:return Math.cos(a*4-r*19-u*8);
 case 21:return Math.sin(r*24+Math.cos(a*4)*2+u*8);
 case 22:return Math.cos((x+y*.6)*24-u*10);
 case 23:return Math.cos((x+y)*15-u*6)*Math.cos((x-y)*15+u*6);
 case 24:return Math.sin(a*2+r*23-u*11);
 case 25:return Math.cos(x*20)*Math.sin(y*12+u*4);
 case 26:return Math.cos(a*4+r*20-u*7);
 case 27:return Math.sin(a*6+Math.log(1+r*9)*14-u*10);
 case 28:return Math.cos(a*12-u*12)*Math.cos(r*16-u*7);
 case 29:return Math.cos(a*8+u*9)*Math.cos(r*13);
 case 30:return Math.sin(r*35-u*20)*Math.cos(a*9+u*4);
 case 31:return Math.cos(x*19)*Math.cos(y*19);
 case 32:return Math.sin(r*23-u*10)*Math.cos(a*3);
 default:return 0;
 }
}

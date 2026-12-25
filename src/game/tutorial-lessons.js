// Guided scenarios are local practice fixtures, never competitive rules.
export const LESSONS=Object.freeze([
 {id:'place',title:'Place your pen',instruction:'Choose a clear spot on the desk. Rotate your pen, then confirm its placement.',success:'Your pen is on the desk. Positioning is your first decision.',round:1},
 {id:'move',title:'Relocate',instruction:'Select Move pen, choose a new safe position, and confirm. Relocation uses your move for this turn.',success:'Relocation completed. You have used your turn without flicking.',round:1},
 {id:'flick',title:'Make a safe flick',instruction:'Grab the middle of your pen, pull back a short distance, then release. Stay on the table. Longer pulls give stronger flicks.',success:'You completed a safe flick. During Round 1, focus on positioning.',round:1},
 {id:'penalty',title:'Discover the Round 1 rule',instruction:'Your rival is beside the edge. Pull your pen away from that rival and release a firm flick toward it. In Round 1, knocking a rival off eliminates YOU instead.',success:'The rival returned and your pen was eliminated. That is the actual Round 1 penalty.',round:1},
 {id:'power',title:'Use a power',instruction:'Round 2 unlocks powers and traits. Preview the range of your weak Silencer, activate it, then choose the highlighted nearby rival.',success:'The rival is silenced and your stored charge was consumed. A rejected target would keep your charge.',round:2},
 {id:'team',title:'Share a team power',instruction:'You are P2. Your teammate P1 holds Sleeper. Activate Sleeper from the shared inventory and select an opponent, not your teammate.',success:'P2 spent P1’s charge. Teammates share powers and passive charges, and cannot eliminate one another.',round:2},
 {id:'win',title:'Win the match',instruction:'Only one rival remains, near the edge. Knock it off and keep your own pen on the desk. If both fall together, the final blow decides the winner.',success:'You won through the real match rules. You are ready to play.',round:2}
]);
// Completion derives exclusively from committed engine state, not button clicks.
export function lessonResult(id,s,initial){
 const p=s.pens.find(q=>q.player===initial.seat),r=s.pens.find(q=>q.player===initial.rival);
 const settled=s.phase!=='moving'&&!s.edit&&!s.drag?.active&&!s.pens.some(q=>q.eliminated&&q.fallProgress<1);
 const ended=s.phase==='match_over'||s.turnSerial>initial.serial;
 if(id==='place')return p&&s.phase==='aim'?'success':null;
 if(id==='move')return settled&&ended?(p&&!p.eliminated&&Math.hypot(p.x-initial.x,p.y-initial.y)>10&&s.tutorialAction==='relocate'?'success':'retry'):null;
 if(id==='flick')return settled&&ended?(p&&!p.eliminated&&s.tutorialAction==='flick'?'success':'retry'):null;
 if(id==='penalty')return settled&&ended?(p?.eliminated&&r&&!r.eliminated&&s.tutorialPenalty===initial.seat?'success':'retry'):null;
 if(id==='power')return p&&r?.silence>0&&!p.bank.some(q=>q.key==='silencer')?'success':settled&&ended?'retry':null;
 if(id==='team')return s.pens.find(q=>q.player===1)?.used&&r?.sleepRounds>0?'success':settled&&ended?'retry':null;
 if(id==='win')return settled&&s.phase==='match_over'?(s.winner?.player===initial.seat?'success':'retry'):settled&&ended?'retry':null;
 return null;
}

// Same local game engine, no rendering/audio. One deterministic seed for each
// valid mode × seat count × surface × difficulty; sharded for reproducibility.
const args=process.argv.slice(2);
process.argv=[process.execPath,import.meta.filename,'0','0'];
await import('./balance.mjs');
const {game,config,view}=await import('../src/runtime.js');
const {startNewMatch}=await import('../src/game/match.js');
const {startPlacement}=await import('../src/game/placement.js');
const {step}=await import('../src/game/loop.js');
const {surfaces}=await import('../src/data/desks.js');
const {POWER_KEYS}=await import('../src/data/powers.js');
const {types}=await import('../src/game/roster.js');
const {minds}=await import('../src/ai/strategy.js');
const {MODES,validCount,shuffleMode,teamMode,lastSide}=await import('../src/game/modes.js');
const {randomStream,makeSurface}=await import('../src/physics/terrain.js');
const {sfx}=await import('../src/audio.js');
const levels=['hard','expert','grandmaster'];
const cases=[];
for(const mode of MODES)for(let n=2;n<=12;n++)if(validCount(mode,n,true))
 for(const desk of surfaces)for(const level of levels)cases.push({mode,n,desk,level});
const pilot=args[0]==='pilot';
const shard=Number(args[pilot?1:0]||0),stride=Number(args[pilot?2:1]||1);
const plan=pilot?Array.from({length:48},(_,i)=>({mode:'classic',n:4,desk:surfaces[i%12],level:'hard'})):cases;
const perm=(pool,rand)=>{const a=[...pool];for(let j=a.length-1;j>0;j--){const k=Math.floor(rand()*(j+1));[a[j],a[k]]=[a[k],a[j]];}return a;};
sfx.muted=true;config.humanCount=0;globalThis.PF_SYNC=true;view.economy=pilot;
for(let i=shard;i<plan.length;i+=stride){
 const {mode,n,desk,level}=plan[i],seed=(pilot?942531:825103)+i*997;
 Math.random=randomStream(seed);config.mode=mode;config.seatCount=n;config.aiDifficulty=level;
 game.state={surface:makeSurface(desk,seed),drag:{},phase:'dice_roll'};
 startNewMatch(true);const s=game.state;
 const assign=randomStream(seed^0x338b1);
 s.order=shuffleMode(s.order,mode,assign);
 const models=perm(types,assign),powers=perm(POWER_KEYS,assign);
 // Cyclic pilot draft balances exposure; full sweep independent seeded draft.
 for(const [j,id] of s.order.entries()){s.models[id-1]=pilot?types[(i*4+j)%types.length]:models[j];s.hand[id]=pilot?POWER_KEYS[(i*4+j)%POWER_KEYS.length]:powers[j];}
 const original={...s.hand},rounds=[];let lastRound=0,ticks=0,error=null;
 try{startPlacement(s.order[0]);while(s.phase!=='match_over'&&ticks++<75000){
  if(s.round>=2&&s.round!==lastRound){lastRound=s.round;rounds.push({round:s.round,rows:s.pens.filter(p=>!p.eliminated).map(p=>[p.player,p.assignedPower])});}
  if(s.due!==null)game.clock=s.due;step();
 }}catch(e){error=String(e.stack||e);}
 const winner=s.winner,live=s.pens.filter(p=>!p.eliminated);
 const ok=!error&&s.phase==='match_over'&&s.pens.length===n&&lastSide(s.pens)&&s.pens.every(p=>[p.x,p.y,p.angle,p.vx,p.vy,p.omega].every(Number.isFinite));
 const rows=s.order.map((id,j)=>{const p=s.pens.find(q=>q.player===id);return {id,power:original[id],model:s.models[id-1],style:minds.get(id)?.name,seat:j+1,win:!!winner&&(teamMode(mode)?p?.team===winner.team:id===winner.player),kos:p?.knockouts||0};});
 console.log(JSON.stringify({i,seed,mode,n,desk:desk.kind,level,ok,error,draw:!winner,round:s.round,ticks,rows,rounds:mode==='chaos'?rounds:[]}));
}

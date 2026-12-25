// Exercise the real controller with a deliberately small DOM/renderer port.
// This test does not simulate the browser renderer or Cloudflare.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as timeline from '../src/network/timeline.js';
import {project,hydrate,shotCommand,boardDigest} from '../src/network/presentation.js';
export function runControllerHarness(source,assert,projection,timeline){
 let checks=0;const ok=(v,msg)=>{assert.ok(v,msg);checks++;},eq=(a,b,msg)=>{assert.deepEqual(a,b,msg);checks++;};
 const nodes=new Map();function $(id){if(!nodes.has(id))nodes.set(id,{hidden:false,textContent:'',classList:{add(){},remove(){},toggle(){}},focus(){},close(){this.open=false;}});return nodes.get(id);}
 const game={state:{phase:'dice_roll',drag:{active:false}},clock:0,paused:false,accumulator:0};
 const view={reduced:true,DESK_W:1440,DESK_H:900},center={x:720,y:450},sent=[],lobby=[],canvas={focus(){}};
 let localStarts=0,results=0,leaves=0,edits=0,flickSounds=0,summary=null;
 let timer=()=>{},wall=Date.now();const clock={now:()=>wall};
 const bindings={$,canvas,center,game,view,MAX_PULL:140,MIN_PULL:1.4,...projection,...timeline,createPredictor:()=>({warm(){},start(){},clear(){},pose(){return null;},active(){return false;}}),spawnSparks(){},clearMatchStats(){summary=null;},showMatchStats(row,xp){summary={row,xp};},Date:clock,document:{body:{dataset:{},classList:{add(){},remove(){}}}},
  startNewMatch(){localStarts++;game.state={phase:'dice_roll',drag:{active:false}};},
  startEdit(kind,p){edits++;game.state.edit={p,pt:{x:700,y:450},degrees:0};game.state.phase=kind;},
  cancelDrag(){game.state.drag={active:false};},banner(){},hideBanner(){},updateHUD(){},updateBar(){},showToast(){},resizeCanvas(){},wake(){},freeze(){},showResult(){results++;},resetFilm(){},sfx:{init(){},playPower(){},playFlick(){flickSounds++;},playWin(){},playFall(){},playClack(){}},
  setInterval:fn=>{timer=fn;return 1;},clearInterval:()=>{}};
 const create=new Function(...Object.keys(bindings),source.replace(/^import .*?;\n/gm,'').replace('export function','function')+'\nreturn createNetworkController;')(...Object.values(bindings));
 const api=create(cmd=>{sent.push(cmd);return true;},{onLeave(){leaves++;},onLobby(v){lobby.push(v);}});
 const p=(id,player)=>({player,ownerId:id,name:id,model:'normal',tier:'standard',placed:true,eliminated:false,x:player*300,y:450,angle:0,assignedPower:'freezer'});
 let room={code:'ABC234',serverTime:Date.now(),hostId:'a',members:[{id:'a'},{id:'b'}],match:{id:'deadbeef',powered:true,bounds:{w:1440,h:900},round:2,phase:'placement',turn:1,seq:1,settings:{desk:'rain'},due:null,pens:[{...p('a',1),placed:false},p('b',2)],inventory:[]}};
 function update(extra={}){room={...room,match:{...room.match,seq:room.match.seq+1,...extra}};api.apply(room,'a',true);}
 api.apply(room,'a',true);eq(game.network,api,'shared network controller');eq(lobby,[false],'close lobby without closing transport');eq(edits,1,'original placement editor');eq(game.state.pens.length,1,'unplaced excluded');
 ok(api.canInput(),'own placement');ok(api.action('place',{x:700,y:450,angle:0}),'send placement');eq(sent.at(-1),{type:'place',matchId:'deadbeef',seq:1,x:700,y:450,angle:0},'validated command shape');ok(!api.action('place',{x:800,y:450,angle:0}),'duplicate blocked');eq(game.state.pens.length,1,'not locally applied');
 update({phase:'aim',turn:2,pens:[p('a',1),p(null,2)],due:wall+100});ok(!api.canAct(),'CPU turn');
 wall+=3000;timer();eq(sent.at(-1).type,'sync','overdue CPU watchdog sends resync');const count=sent.length;timer();eq(sent.length,count,'resync rate limited');ok(!api.shoot(game.state.pens[1],{x:600,y:450},60,0),'remote flick blocked');
 update({turn:1,active:2,limit:.5,canBind:true,due:null});const idleSent=sent.length;wall+=100000;timer();eq(sent.length,idleSent,'no resync for unlimited human turn');ok(api.canAct(),'local control of rival');ok(api.shoot(game.state.pens[1],{x:620,y:453},70,0),'controlled flick');eq(sent.at(-1).lateral,3,'lateral offset');eq(sent.at(-1).strength,50,'strength');eq(flickSounds,1,'flick feedback before authoritative reply');eq(game.state.pens[1].x,600,'no speculative motion');
 api.offline();ok(!api.canInput(),'offline blocks commands');api.apply(room,'a',true);ok(api.canInput(),'same revision reconnect restores input');
 update({phase:'reaction',reaction:{id:9,kind:'puppet',caster:1,victim:2,max:45,shot:{angle:0,strength:50,offset:0},end:Date.now()+10000}});
 ok(!api.redirect(2,30,true),'wrong caster');ok(!api.redirect(1,46,true),'invalid bend');ok(api.redirect(1,30,true),'authorized bend');eq(sent.at(-1).reactionId,9,'reaction identity');
 update({reaction:{id:10,kind:'melter',caster:2,targets:[{player:1,x:300,y:450,r:100}],end:Date.now()+3000}});ok(api.selectable(game.state.pens[0]),'own lava target');ok(!api.selectable(game.state.pens[1]),'other target blocked');ok(api.action('escape',{x:100,y:100}),'escape sent');eq(sent.at(-1).reactionId,10,'escape reaction ID');
 view.reduced=false;update({phase:'aim',reaction:null,turn:1,active:1,last:{type:'flick',ticks:120,frameTicks:[0,120],frames:[[[300,450,0,0,1,0,0,0,0,null],[600,450,0,0,0,0,0,0,0,null]],[[400,450,0,0,0,0,0,0,0,null],[600,450,0,0,0,0,0,0,0,null]]]}});eq(game.state.phase,'moving','clip begins');eq(game.state.pens[0].x,300,'first sample immediately visible');ok(!api.canAct(),'no input during clip');game.clock+=500;api.step();eq(game.state.pens[0].x,350,'sample interpolated');const oldRoom=room;update({last:{type:'hold',actionSeq:room.match.seq+1}});eq(game.state.phase,'moving','one snapshot queued during clip');api.apply(oldRoom,'a',true);eq(game.state.phase,'moving','old acknowledgement cannot drop queued state');game.clock+=500;api.step();eq(game.state.phase,'aim','returns authoritative phase');ok(api.action('hold'),'next action sent');eq(sent.at(-1).seq,room.match.seq,'queued authoritative revision retained');api.error('test rejection');
 // Losing connectivity while another update is queued must not reopen input.
 update({last:{type:'flick',ticks:120,frameTicks:[0,120],frames:[[[300,450,0,0,1,0,0,0,0,null],[600,450,0,0,0,0,0,0,0,null]],[[400,450,0,0,0,0,0,0,0,null],[600,450,0,0,0,0,0,0,0,null]]]}});
 eq(game.state.phase,'moving','second clip begins');
 update({last:{type:'hold',actionSeq:room.match.seq+1}});
 api.offline();game.clock+=1000;api.step();ok(!api.canAct(),'queued clip cannot restore connection after disconnect');
 api.apply(room,'a',true);ok(api.canAct(),'fresh authenticated update restores input');
 update({last:{type:'flick',ticks:120,frameTicks:[0,120],frames:[[[300,450,0,0,1,0,0,0,0,null],[600,450,0,0,0,0,0,0,0,null]],[[400,450,0,0,0,0,0,0,0,null],[600,450,0,0,0,0,0,0,0,null]]]}});eq(game.state.phase,'moving','clip before same-sequence reconnect');api.offline();api.apply(room,'a',true);ok(api.canAct(),'same-sequence reconnect discards incomplete animation and restores authoritative aim');
 view.reduced=true;
 update({phase:'over',reaction:null,turn:null,active:null,winner:1,due:null,last:null,results:[{player:1,rank:1,eliminations:1}]});eq(results,1,'original result');eq(summary,{row:{player:1,rank:1,eliminations:1},xp:0},'server summary does not grant client account XP');api.rematch();eq(sent.at(-1),{type:'restart',matchId:'deadbeef'},'host rematch');
 api.apply({...room,members:[...room.members,{id:'watch',spectator:true}]},'watch',true);ok(!api.canInput(),'spectator cannot input');ok(!api.action('hold'),'spectator cannot act');api.rematch();eq(leaves,1,'spectator leaves without rematch');
 api.apply({...room,match:null},'a',true);eq(localStarts,1,'returns to local home');eq(game.network,null,'local controller restored');api.leave();eq(leaves,2,'leave callback');
 return checks;
}
const source=readFileSync(new URL('../src/network/controller.js',import.meta.url),'utf8');
console.log('Unified controller:',runControllerHarness(source,assert,{project,hydrate,shotCommand,boardDigest},timeline),'assertions passed');

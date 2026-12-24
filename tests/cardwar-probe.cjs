const assert=require('node:assert/strict');
const src=require('fs').readFileSync(require.resolve('../arena_pvp.js'),'utf8');
const probe=src.slice(src.indexOf('  const arenaRevision'),src.indexOf('  function snapshotCardWarBattle'));
const cfg={cwProbe:true,cwPredictEnemy:true}, state={}, w={GameGlobalYDXZ:{CardWarModel:{point:100}}};
let poll, stored;
const localStorage={getItem:()=>stored,setItem:(_,v)=>stored=v};
function init(){
  return Function('cfg','state','w','localStorage','setInterval','clearInterval','log',probe+
    'return {beginProbe,settleProbe,samples,probeGroups,summary:()=>measureProbe(samples)}')(cfg,state,w,localStorage,f=>poll=f,()=>poll=null,()=>{});
}
const t=init();
const bm={_gameStartTime:8,turnCount:1,_phase:4};
const hand=[1,2,3].map(uid=>({uid,id:uid===3?20:10,checkIsMagic:()=>uid===3}));
const moves=hand.map(({uid})=>({uid,row:0,col:1,posIsSelf:uid===3}));
t.beginProbe(bm,hand,moves);
t.beginProbe(bm,null,null);
poll();
assert.equal(t.summary().turns,0);
bm._phase=5;
bm.otherReadyRecordDataList=moves.slice().reverse();
poll();
assert.equal(t.summary().exact,1);
t.beginProbe(bm,hand,moves);
assert.equal(poll,null);
bm.turnCount++;
t.beginProbe(bm,hand,[moves[0],moves[2]]);
bm.otherReadyRecordDataList=[moves[1],{...moves[2],posIsSelf:false}];
poll();
bm.turnCount++;
t.beginProbe(bm,hand,[]);
bm.turnCount++;
poll();
t.beginProbe(bm,hand,null);
poll();
t.settleProbe(8,true,{point:111,myLastPoint:77});
assert.deepEqual(init().summary(),{games:1,turns:2,missed:2,exact:1,cards:6,hits:4,units:3,unitHits:2,spells:2,spellHits:1,settled:1,wins:1,points:11,scored:1});
cfg.cwProbe=false;
bm.turnCount++;
t.beginProbe(bm,hand,moves);
assert.equal(poll,null);
console.log('PASS cardwar probe');

cfg.cwProbe=true; cfg.cwWeiV2=true;
const match={_gameStartTime:9,turnCount:1,_selfCamp:3,_otherCamp:1,_phase:5,selfCost:6,
  selfHandCardDataList:[{...hand[0],cost:4}],selfReadyRecordDataList:[moves[0]],
  otherReadyRecordDataList:moves,getBattleRecordDataList:()=>[{type:2,cardId:20}]};
const actions={_showingActionList:[],_showActionQueue:[[{_type:5,targetData:{uid:2,id:10,hp:0},damage:8}]]};
w.CardWarBattleActionManager={ins:()=>actions};
t.beginProbe(match,hand,moves);
poll(); match._phase=6; poll(); poll(); match._phase=7; poll();
const game=t.samples.at(-1), round=game.rounds[0];
assert.equal(round.remaining,2);
assert.equal(round.events.length,1);
assert.equal(round.battle.enemy[0].event,'阵亡');
t.settleProbe(9,false,{point:100,_isFight:true});
assert.equal(game.delta,undefined);
t.settleProbe(9,false,{point:97,_isFight:false});
assert.equal(game.delta,-3);
assert.equal(t.probeGroups(t.samples)['魏V2 对 蜀'].averagePoints,-3);
console.log('PASS combat events and settled score');

assert.equal(game.metrics.used,4);
assert.equal(game.metrics.budget,6);
assert.equal(game.metrics.passes,0);
assert.equal(game.metrics.observed,1);
assert.equal(game.metrics.out,2);
assert.equal(game.metrics.averageLeft,0);

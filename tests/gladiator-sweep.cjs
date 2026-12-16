const fs=require('fs'),a=require('node:assert/strict'),src=fs.readFileSync('starter.js','utf8').replace(/\r/g,'');
const helper=src.slice(src.indexOf('  async function pushGladiators'),src.indexOf('  var DAILY_TASK_CATALOG'));
const start=src.indexOf('id: "onekey_sweep_auto"');
const task=src.slice(start,src.indexOf('\n    }\n  ];',start));
let boss,used,events,winThrough,unknown,timeout;
const rows={};
for(let id=14;id<=18;id++)rows[id]={id,monsterId:id,unlockLevel:10,sweepCost:[0,0,0,0,0],sweepCostType:1};
const g={actorModel:{actorID:1},Config:{KnightsWildBossConfig:rows},OpenBoxModel:{getPlayerLv:()=>211,getItemCountById:k=>k===-11?used:0},OneKeySweepModel:{Rpc(){}},OpenBoxFieldBossModel:{getFieldBossStatu:r=>r.id===boss-1?3:0},CkFightingModel:{sendFight(type,id,m,i,gm,cb,fail){
 a.equal(type,102);a.equal(Number(id),boss);events.push(boss);
 if(timeout)return fail({});
 if(unknown)return cb({win:true});
 if(boss<=winThrough){boss++;cb({win:true})}else cb({win:false});
}}};
const noop=()=>{},env={window:{GameGlobalYDXZ:g},dailyTaskStillAlive:()=>true,wildBossInfo:()=>({id:boss}),wildBossMaxId:()=>18,wildBossConfigOf:(_,id)=>rows[id],createWildBossEnemyModel:()=>({}),wildBossRequestRunning:false,battleLayerActive:()=>false,updateDailyRowBadge:noop,sleep:async()=>{},rpcSucceeded:()=>true,addLog:noop,setDailyStopReason:noop,errorText:String,responseMessage:()=>'',gameRpc:async(sm,tag,{params})=>{a.equal(tag,10202);events.push('sweep '+(boss-1)+' x'+params[1][0]);return {}}};
const run=Function(...Object.keys(env),helper+';return ({'+task+'}).run')(...Object.values(env));
async function check(limit,spent,expected){boss=15;used=spent;events=[];winThrough=limit;await run(g,1);a.deepEqual(events,expected)}
(async()=>{
 await check(16,0,[15,16,17,17,'sweep 16 x5']);
 await check(18,5,[15,16,17,18]);
 await check(18,2,[15,16,17,18,'sweep 18 x3']);
 unknown=true;await check(18,0,[15]);timeout=true;await check(18,0,[15]);
 console.log('PASS advance before sweep, defeat, no attempts left, partial, stale and rejected');
})();

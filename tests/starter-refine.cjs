const fs=require('fs'),assert=require('node:assert/strict'),src=fs.readFileSync('starter.js','utf8');
const part=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
const code=part('  function equippedEquipmentConfig','  var mainLogRenderTimer')+
 part('  async function runEquipAutoRefine','  // E8:')+
 part('  async function keepHighPowerEquipment','  function findMissingSupremeInOpenList');
function setup(n,stones,mode=''){
 const slots={},items={},tiers={},sent=[],locks={},worn=[];
 for(let i=1;i<=12;i++){
   slots[i]={id:i,uid:i,type:i,refineMap:{a:0}};
   items[i]={quality:i<=n?10:9,subtype:i};
 }
 for(let k=0;k<20;k++)tiers[k]={cost:[{id:14600000,count:1}]};
 const ob={getItemCountById:()=>stones,getEquipByPart:i=>slots[i],updateEquipByPart:(i,v)=>slots[i]=v};
 const em={Rpc(){},checkRefineOpenById:id=>items[id].quality>=10,getLvBySlot:i=>Math.floor(slots[i].refineMap.a/2)};
 const g={actorModel:{actorID:1},OpenBoxModel:ob,EquipModel:em,Config:{KnightsItemConfig:items,KnightsRefineConfig:tiers}};
 const noop=()=>{},yes=()=>true;
 const deps={window:{GameGlobalYDXZ:g},EQUIP_SUPREME_QUALITY:10,EQUIP_REFINE_BASE_GAP_MS:120,equipRefineState:{running:false},dailyConversion:null,
  ensureRunning:noop,parallelChestEnabled:yes,dailyTaskStillAlive:yes,addParallelStat:noop,addParallelLog:noop,sleep:async()=>{},addLog:noop,
  setDailyStopReason:noop,updateDailyRowBadge:noop,errorText:e=>e.message,
  keepEquipRunning:false,refreshComparePower:noop,previousOf:(m,i)=>m.getEquipByPart(i),equipmentTokenAlive:yes,lockedEquipParts:locks,
  equipKeptItem:async(m,v,i)=>{worn.push(v.id);slots[i]=v;return true},
  gameRpc:async(m,tag,{type:i})=>{
   assert.equal(tag,10009);sent.push(i);
   if(mode==='timeout')throw Error('timeout');
   if(mode==='drop')items[12].quality=9;
   if(mode==='limit'&&sent.length===1){items[12].quality=9;return {error:'action_rate_limited'}}
   stones--;return {result:0,slot:{...slots[i],refineMap:{a:slots[i].refineMap.a+(mode==='stale'?0:1)}}};
  }};
 const api=Function(...Object.keys(deps),code+';return {runEquipAutoRefine,refineLowestStarBatch,keepHighPowerEquipment}')(...Object.values(deps));
 return {sent,slots,items,ob,worn,tiers,main:()=>api.refineLowestStarBatch(1),daily:()=>api.runEquipAutoRefine(g,1),wear:()=>api.keepHighPowerEquipment(1)};
}
(async()=>{
 for(const n of [0,1,3,11]){
   const a=setup(n,12);await a.main();await a.daily();assert.deepEqual(a.sent,[]);
 }
 const b=setup(12,24);await b.main();assert.deepEqual(b.sent,[1,2,3,4,5,6,7,8,9,10]);
 await b.daily();assert.deepEqual(b.sent,Array.from({length:24},(_,i)=>i%12+1));
 const c=setup(12,12);c.slots[1].refineMap.a=16;c.slots[2].refineMap.a=1;
 await Promise.all([c.daily(),c.main()]);assert.deepEqual(c.sent.slice(0,10),[3,4,5,6,7,8,9,10,11,12]);assert(!c.sent.includes(1));
 for(const mode of ['drop','timeout','stale','limit']){
   const a=setup(12,20,mode);await a.daily();assert.deepEqual(a.sent,[1],mode);
 }
 const d=setup(12,1);d.tiers[0].cost[0].count=2;d.slots[2].refineMap.a=2;await d.daily();assert.deepEqual(d.sent,[]);
 const e=setup(1,0);e.items[13]={subtype:2,quality:10};e.items[14]={subtype:1,quality:9};
 e.ob.getOpenList=()=>[{id:14,uid:14,comparePower:200},{id:2,uid:15,comparePower:100},{id:13,uid:13,comparePower:-1}];
 await e.wear();assert.deepEqual(e.worn,[13]);
 console.log('PASS supreme gating, rotation, catch-up, locking, reply guards, wear priority');
})().catch(e=>{console.error(e);process.exitCode=1});
